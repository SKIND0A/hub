package kinopoisk

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/SKIND0A/content_hub/backend-go/internal/domain"
)

const (
	kinopoiskAPIBase = "https://kinopoiskapiunofficial.tech"
	wikidataAPIBase  = "https://www.wikidata.org/w/api.php"
	userAgent        = "Kinohub/1.0 (https://github.com/SKIND0A/content_hub)"

	searchTTLKPMS     int64 = 24 * 60 * 60 * 1000
	searchTTLWikiMS   int64 = 6 * 60 * 60 * 1000
	detailTTLKPMS     int64 = 7 * 24 * 60 * 60 * 1000
	detailTTLWikiMS   int64 = 12 * 60 * 60 * 1000
	sequelsTTLHitMS   int64 = 7 * 24 * 60 * 60 * 1000
	sequelsTTLEmptyMS int64 = 24 * 60 * 60 * 1000
)

var (
	kpURLRegex       = regexp.MustCompile(`(?i)(?:https?://)?(?:www\.|hd\.)?kinopoisk\.ru/(film|series)/(\d+)`)
	digitsOnly       = regexp.MustCompile(`^\d{1,12}$`)
	digitsLookup     = regexp.MustCompile(`^\d{3,9}$`)
	qidRegex         = regexp.MustCompile(`^Q\d+$`)
	yearRegex        = regexp.MustCompile(`^[+-]?(\d{4})-`)
	kpRatingXMLRegex = regexp.MustCompile(`(?i)<kp_rating[^>]*>([\d.]+)</kp_rating>`)
	cirrusBadChars   = regexp.MustCompile(`["'\\:*?()\[\]{}<>|]`)
	latinRegex       = regexp.MustCompile(`[a-zA-Z]`)
	sagaSuffixRegex  = regexp.MustCompile(`(?i)\s*\((серия фильмов|франшиза|киносерия|трилогия|серия)\)\s*`)

	seriesQIDs = map[string]bool{
		"Q5398426":  true,
		"Q1259759":  true,
		"Q581714":   true,
		"Q63952888": true,
		"Q526877":   true,
		"Q15416":    true,
		"Q21191270": true,
	}

	animeQIDs = map[string]bool{
		"Q63952888": true,
		"Q1107":     true,
		"Q20650540": true,
		"Q220898":   true,
		"Q1047299":  true,
	}

	genreRules = []struct {
		pattern *regexp.Regexp
		label   string
	}{
		{regexp.MustCompile(`(?i)аниме|anime`), "аниме"},
		{regexp.MustCompile(`(?i)мульт|анимац`), "мультфильм"},
		{regexp.MustCompile(`(?i)научн.*фантаст|фантаст|sci-fi|science fiction`), "фантастика"},
		{regexp.MustCompile(`(?i)фэнтези|fantasy`), "фэнтези"},
		{regexp.MustCompile(`(?i)боевик|экшен|экшн|action`), "боевик"},
		{regexp.MustCompile(`(?i)триллер|thriller`), "триллер"},
		{regexp.MustCompile(`(?i)приключ|adventure`), "приключения"},
		{regexp.MustCompile(`(?i)комед|comedy`), "комедия"},
		{regexp.MustCompile(`(?i)ужас|хоррор|horror`), "ужасы"},
		{regexp.MustCompile(`(?i)детектив|mystery|detective`), "детектив"},
		{regexp.MustCompile(`(?i)криминал|гангстер|crime`), "криминал"},
		{regexp.MustCompile(`(?i)мелодрам|романт|romance`), "мелодрама"},
		{regexp.MustCompile(`(?i)драм|drama`), "драма"},
		{regexp.MustCompile(`(?i)биограф|biograph`), "биография"},
		{regexp.MustCompile(`(?i)истор|histor`), "история"},
		{regexp.MustCompile(`(?i)военн|war`), "военный"},
		{regexp.MustCompile(`(?i)семейн|детск|family`), "семейный"},
		{regexp.MustCompile(`(?i)документал|documentary`), "документальный"},
		{regexp.MustCompile(`(?i)мистик|сверхъестеств|supernatural`), "мистика"},
		{regexp.MustCompile(`(?i)вестерн|western`), "вестерн"},
		{regexp.MustCompile(`(?i)спорт|sport`), "спорт"},
		{regexp.MustCompile(`(?i)мюзикл|музык|music`), "музыка"},
	}
)

type cachedRating struct {
	value     *float64
	expiresAt time.Time
}

type wdClaim struct {
	Mainsnak struct {
		Datavalue *struct {
			Value json.RawMessage `json:"value"`
		} `json:"datavalue"`
	} `json:"mainsnak"`
}

type wdEntity struct {
	ID     string `json:"id"`
	Labels map[string]struct {
		Value string `json:"value"`
	} `json:"labels"`
	Claims map[string][]wdClaim `json:"claims"`
}

type Client struct {
	apiKey          string
	cache           domain.MetadataCache
	httpClient      *http.Client
	mu              sync.RWMutex
	kpCooldownUntil time.Time
	labelCache      map[string]string
	ratingCache     map[string]cachedRating
}

func NewClient(apiKey string, cache domain.MetadataCache) *Client {
	return &Client{
		apiKey: strings.TrimSpace(apiKey),
		cache:  cache,
		httpClient: &http.Client{
			Timeout: 6 * time.Second,
		},
		labelCache:  make(map[string]string),
		ratingCache: make(map[string]cachedRating),
	}
}

func (c *Client) canUseKinopoiskAPI() bool {
	if c.apiKey == "" {
		return false
	}
	c.mu.RLock()
	until := c.kpCooldownUntil
	c.mu.RUnlock()
	return time.Now().After(until)
}

func (c *Client) setCooldown(d time.Duration) {
	c.mu.Lock()
	c.kpCooldownUntil = time.Now().Add(d)
	c.mu.Unlock()
}

func (c *Client) kpGetJSON(ctx context.Context, path string, out any) (ok bool, limitReached bool) {
	if !c.canUseKinopoiskAPI() {
		return false, c.apiKey != ""
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, kinopoiskAPIBase+path, nil)
	if err != nil {
		return false, false
	}
	req.Header.Set("X-API-KEY", c.apiKey)
	req.Header.Set("Accept", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return false, false
	}
	defer resp.Body.Close()

	switch resp.StatusCode {
	case http.StatusPaymentRequired:
		c.setCooldown(15 * time.Minute)
		return false, true
	case http.StatusTooManyRequests:
		c.setCooldown(2 * time.Minute)
		return false, true
	case http.StatusUnauthorized, http.StatusForbidden:
		c.setCooldown(10 * time.Minute)
		return false, true
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return false, false
	}
	if err := json.NewDecoder(resp.Body).Decode(out); err != nil {
		return false, false
	}
	return true, false
}

func isSeriesType(mediaType, urlKind string) bool {
	return mediaType == "TV_SERIES" || mediaType == "MINI_SERIES" || urlKind == "series"
}

func buildKPURL(id string, isSeries bool) string {
	if !digitsOnly.MatchString(id) {
		return ""
	}
	if isSeries {
		return fmt.Sprintf("https://www.kinopoisk.ru/series/%s/", id)
	}
	return fmt.Sprintf("https://www.kinopoisk.ru/film/%s/", id)
}

func buildDirectPosterURL(id string) *string {
	if !digitsOnly.MatchString(id) {
		return nil
	}
	u := fmt.Sprintf("https://st.kp.yandex.net/images/film_iphone/iphone360_%s.jpg", id)
	return &u
}

func normalizeGenreLabel(raw string) string {
	lower := strings.ToLower(strings.TrimSpace(raw))
	if lower == "" {
		return ""
	}
	for _, r := range genreRules {
		if r.pattern.MatchString(lower) {
			return r.label
		}
	}
	return lower
}

func pickThemeFromGenres(genres []string) string {
	joined := strings.ToLower(strings.Join(genres, " "))
	switch {
	case strings.Contains(joined, "фантаст"):
		return "space"
	case strings.Contains(joined, "фэнтези"), strings.Contains(joined, "аниме"):
		return "violet"
	case strings.Contains(joined, "боевик"), strings.Contains(joined, "криминал"):
		return "crimson"
	case strings.Contains(joined, "триллер"), strings.Contains(joined, "детектив"):
		return "noir"
	case strings.Contains(joined, "приключ"):
		return "amber"
	case strings.Contains(joined, "драма"):
		return "ocean"
	default:
		return "emerald"
	}
}

func inferSagaName(titles []string) string {
	if len(titles) == 0 {
		return "Франшиза"
	}
	cleaned := make([]string, len(titles))
	for i, t := range titles {
		parts := regexp.MustCompile(`[:—-]`).Split(t, 2)
		cleaned[i] = strings.TrimSpace(parts[0])
	}
	words := strings.Fields(cleaned[0])
	for l := len(words); l >= 1; l-- {
		cand := strings.Join(words[:l], " ")
		allMatch := true
		for _, t := range cleaned {
			if !strings.HasPrefix(strings.ToLower(t), strings.ToLower(cand)) {
				allMatch = false
				break
			}
		}
		if allMatch {
			return cand
		}
	}
	return cleaned[0]
}

func resolveCategory(activeCategory domain.MediaCategory, genres, p31 []string, isSeries bool) domain.MediaCategory {
	if activeCategory == domain.CategoryAnime || activeCategory == domain.CategoryCartoon || activeCategory == domain.CategoryGame || activeCategory == domain.CategoryBook {
		return activeCategory
	}
	for _, id := range p31 {
		if animeQIDs[id] {
			return domain.CategoryAnime
		}
	}
	for _, g := range genres {
		if strings.Contains(g, "аниме") || strings.Contains(g, "anime") {
			return domain.CategoryAnime
		}
	}
	if isSeries {
		return domain.CategorySeries
	}
	return domain.CategoryMovie
}

func extractStringClaims(ent wdEntity, prop string) []string {
	var out []string
	for _, c := range ent.Claims[prop] {
		if c.Mainsnak.Datavalue == nil {
			continue
		}
		var s string
		if err := json.Unmarshal(c.Mainsnak.Datavalue.Value, &s); err == nil && strings.TrimSpace(s) != "" {
			out = append(out, strings.TrimSpace(s))
		}
	}
	return out
}

func extractEntityIDClaims(ent wdEntity, prop string) []string {
	var out []string
	for _, c := range ent.Claims[prop] {
		if c.Mainsnak.Datavalue == nil {
			continue
		}
		var obj struct {
			ID string `json:"id"`
		}
		if err := json.Unmarshal(c.Mainsnak.Datavalue.Value, &obj); err == nil && obj.ID != "" {
			out = append(out, obj.ID)
		}
	}
	return out
}

func extractReleaseYear(ent wdEntity) *int {
	for _, prop := range []string{"P577", "P580"} {
		best := 0
		for _, c := range ent.Claims[prop] {
			if c.Mainsnak.Datavalue == nil {
				continue
			}
			var obj struct {
				Time string `json:"time"`
			}
			if err := json.Unmarshal(c.Mainsnak.Datavalue.Value, &obj); err == nil {
				if m := yearRegex.FindStringSubmatch(obj.Time); len(m) == 2 {
					if y, err := strconv.Atoi(m[1]); err == nil && y >= 1880 && y <= 2100 {
						if best == 0 || y < best {
							best = y
						}
					}
				}
			}
		}
		if best > 0 {
			return &best
		}
	}
	return nil
}

func (c *Client) getJSON(ctx context.Context, rawURL string, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", userAgent)
	req.Header.Set("Accept", "application/json")
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("http status %d", resp.StatusCode)
	}
	return json.NewDecoder(resp.Body).Decode(out)
}

func (c *Client) fetchDirectKPRating(ctx context.Context, kpID string) *float64 {
	if !digitsOnly.MatchString(kpID) {
		return nil
	}
	c.mu.RLock()
	if entry, ok := c.ratingCache[kpID]; ok && time.Now().Before(entry.expiresAt) {
		c.mu.RUnlock()
		return entry.value
	}
	c.mu.RUnlock()

	rCtx, cancel := context.WithTimeout(ctx, 3500*time.Millisecond)
	defer cancel()

	req, err := http.NewRequestWithContext(rCtx, http.MethodGet, fmt.Sprintf("https://rating.kinopoisk.ru/%s.xml", kpID), nil)
	if err != nil {
		return nil
	}
	req.Header.Set("User-Agent", userAgent)
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 4096))
	if err != nil {
		return nil
	}
	var result *float64
	if m := kpRatingXMLRegex.FindSubmatch(body); len(m) == 2 {
		if parsed, err := strconv.ParseFloat(string(m[1]), 64); err == nil && parsed > 0 {
			rounded := math.Round(parsed*10) / 10
			result = &rounded
		}
	}
	c.mu.Lock()
	c.ratingCache[kpID] = cachedRating{value: result, expiresAt: time.Now().Add(time.Hour)}
	c.mu.Unlock()
	return result
}

func (c *Client) cirrusSearchQIDs(ctx context.Context, srsearch string, limit int) []string {
	var resp struct {
		Query struct {
			Search []struct {
				Title string `json:"title"`
			} `json:"search"`
		} `json:"query"`
	}
	u := fmt.Sprintf("%s?action=query&list=search&srsearch=%s&srlimit=%d&format=json",
		wikidataAPIBase, url.QueryEscape(srsearch), limit)
	if err := c.getJSON(ctx, u, &resp); err != nil {
		return nil
	}
	out := make([]string, 0, len(resp.Query.Search))
	for _, h := range resp.Query.Search {
		if qidRegex.MatchString(h.Title) {
			out = append(out, h.Title)
		}
	}
	return out
}

func (c *Client) wbSearchQIDs(ctx context.Context, query, lang string, limit int) []string {
	var resp struct {
		Search []struct {
			ID string `json:"id"`
		} `json:"search"`
	}
	u := fmt.Sprintf("%s?action=wbsearchentities&search=%s&language=%s&uselang=ru&type=item&limit=%d&format=json",
		wikidataAPIBase, url.QueryEscape(query), lang, limit)
	if err := c.getJSON(ctx, u, &resp); err != nil {
		return nil
	}
	out := make([]string, 0, len(resp.Search))
	for _, s := range resp.Search {
		if qidRegex.MatchString(s.ID) {
			out = append(out, s.ID)
		}
	}
	return out
}

func (c *Client) fetchEntities(ctx context.Context, qids []string) map[string]wdEntity {
	seen := make(map[string]bool)
	unique := make([]string, 0, len(qids))
	for _, q := range qids {
		if qidRegex.MatchString(q) && !seen[q] && len(unique) < 40 {
			seen[q] = true
			unique = append(unique, q)
		}
	}
	if len(unique) == 0 {
		return map[string]wdEntity{}
	}
	var resp struct {
		Entities map[string]wdEntity `json:"entities"`
	}
	u := fmt.Sprintf("%s?action=wbgetentities&ids=%s&props=labels|claims&languages=ru|en&format=json",
		wikidataAPIBase, url.QueryEscape(strings.Join(unique, "|")))
	if err := c.getJSON(ctx, u, &resp); err != nil || resp.Entities == nil {
		return map[string]wdEntity{}
	}
	return resp.Entities
}

func (c *Client) resolveLabels(ctx context.Context, qids []string) map[string]string {
	c.mu.RLock()
	missing := make([]string, 0)
	seen := make(map[string]bool)
	for _, q := range qids {
		if !qidRegex.MatchString(q) || seen[q] {
			continue
		}
		seen[q] = true
		if _, ok := c.labelCache[q]; !ok {
			missing = append(missing, q)
		}
	}
	c.mu.RUnlock()

	if len(missing) > 0 {
		for i := 0; i < len(missing); i += 40 {
			end := i + 40
			if end > len(missing) {
				end = len(missing)
			}
			chunk := missing[i:end]
			var resp struct {
				Entities map[string]wdEntity `json:"entities"`
			}
			u := fmt.Sprintf("%s?action=wbgetentities&ids=%s&props=labels&languages=ru|en&format=json",
				wikidataAPIBase, url.QueryEscape(strings.Join(chunk, "|")))
			if err := c.getJSON(ctx, u, &resp); err == nil && resp.Entities != nil {
				c.mu.Lock()
				for _, q := range chunk {
					ent := resp.Entities[q]
					lbl := strings.TrimSpace(ent.Labels["ru"].Value)
					if lbl == "" {
						lbl = strings.TrimSpace(ent.Labels["en"].Value)
					}
					if lbl != "" {
						c.labelCache[q] = lbl
					}
				}
				c.mu.Unlock()
			}
		}
	}

	out := make(map[string]string, len(qids))
	c.mu.RLock()
	for _, q := range qids {
		if lbl, ok := c.labelCache[q]; ok {
			out[q] = lbl
		}
	}
	c.mu.RUnlock()
	return out
}

// --- Primary: Kinopoisk Unofficial API ---

func (c *Client) searchViaKinopoiskAPI(ctx context.Context, query string, activeCategory domain.MediaCategory) []domain.MetadataLookupResult {
	var resp struct {
		Films []struct {
			FilmID           int     `json:"filmId"`
			NameRu           *string `json:"nameRu"`
			NameEn           *string `json:"nameEn"`
			Type             string  `json:"type"`
			Year             *string `json:"year"`
			Rating           *string `json:"rating"`
			PosterURL        *string `json:"posterUrl"`
			PosterURLPreview *string `json:"posterUrlPreview"`
			Genres           []struct {
				Genre string `json:"genre"`
			} `json:"genres"`
		} `json:"films"`
	}
	ok, _ := c.kpGetJSON(ctx, "/api/v2.1/films/search-by-keyword?keyword="+url.QueryEscape(query)+"&page=1", &resp)
	if !ok || len(resp.Films) == 0 {
		return nil
	}
	limit := len(resp.Films)
	if limit > 6 {
		limit = 6
	}
	out := make([]domain.MetadataLookupResult, 0, limit)
	for i := 0; i < limit; i++ {
		f := resp.Films[i]
		kpID := strconv.Itoa(f.FilmID)
		genres := make([]string, 0, 4)
		for _, g := range f.Genres {
			if len(genres) < 4 {
				genres = append(genres, strings.ToLower(strings.TrimSpace(g.Genre)))
			}
		}
		var yr *int
		if f.Year != nil {
			if parsed, err := strconv.Atoi(strings.TrimSpace(*f.Year)); err == nil {
				yr = &parsed
			}
		}
		var rating *float64
		if f.Rating != nil {
			if parsed, err := strconv.ParseFloat(strings.TrimSpace(*f.Rating), 64); err == nil && parsed > 0 {
				rating = &parsed
			}
		}
		isSer := isSeriesType(f.Type, "")
		cat := resolveCategory(activeCategory, genres, nil, isSer)
		title := fmt.Sprintf("Фильм #%d", f.FilmID)
		if f.NameRu != nil && strings.TrimSpace(*f.NameRu) != "" {
			title = strings.TrimSpace(*f.NameRu)
		} else if f.NameEn != nil && strings.TrimSpace(*f.NameEn) != "" {
			title = strings.TrimSpace(*f.NameEn)
		}
		var orig *string
		if f.NameEn != nil && strings.TrimSpace(*f.NameEn) != "" && strings.TrimSpace(*f.NameEn) != title {
			v := strings.TrimSpace(*f.NameEn)
			orig = &v
		}
		poster := f.PosterURLPreview
		if poster == nil || *poster == "" {
			poster = f.PosterURL
		}
		if poster == nil || *poster == "" {
			poster = buildDirectPosterURL(kpID)
		}
		prob := 98 - i*7
		if prob < 60 {
			prob = 60
		}
		out = append(out, domain.MetadataLookupResult{
			ExternalID:       kpID,
			Title:            title,
			OriginalTitle:    orig,
			ReleaseYear:      yr,
			Genres:           genres,
			PosterURL:        poster,
			PosterTheme:      pickThemeFromGenres(genres),
			ExternalURL:      buildKPURL(kpID, isSer),
			KPRating:         rating,
			Category:         cat,
			MatchProbability: prob,
			Source:           "kinopoisk_api",
			SagaParts:        []domain.MetadataPartSuggestion{},
		})
	}
	return out
}

func (c *Client) lookupIDViaKinopoiskAPI(ctx context.Context, filmID, kind string, activeCategory domain.MediaCategory) *domain.MetadataLookupResult {
	var d struct {
		KinopoiskID      int      `json:"kinopoiskId"`
		NameRu           *string  `json:"nameRu"`
		NameEn           *string  `json:"nameEn"`
		NameOriginal     *string  `json:"nameOriginal"`
		PosterURL        *string  `json:"posterUrl"`
		PosterURLPreview *string  `json:"posterUrlPreview"`
		RatingKinopoisk  *float64 `json:"ratingKinopoisk"`
		Year             *int     `json:"year"`
		Type             string   `json:"type"`
		Genres           []struct {
			Genre string `json:"genre"`
		} `json:"genres"`
	}
	ok, _ := c.kpGetJSON(ctx, "/api/v2.2/films/"+url.PathEscape(filmID), &d)
	if !ok || d.KinopoiskID == 0 {
		return nil
	}
	kpID := strconv.Itoa(d.KinopoiskID)
	genres := make([]string, 0, 4)
	for _, g := range d.Genres {
		if len(genres) < 4 {
			genres = append(genres, strings.ToLower(strings.TrimSpace(g.Genre)))
		}
	}
	isSer := isSeriesType(d.Type, kind)
	cat := resolveCategory(activeCategory, genres, nil, isSer)
	title := "Фильм #" + kpID
	if d.NameRu != nil && strings.TrimSpace(*d.NameRu) != "" {
		title = strings.TrimSpace(*d.NameRu)
	} else if d.NameOriginal != nil && strings.TrimSpace(*d.NameOriginal) != "" {
		title = strings.TrimSpace(*d.NameOriginal)
	} else if d.NameEn != nil && strings.TrimSpace(*d.NameEn) != "" {
		title = strings.TrimSpace(*d.NameEn)
	}
	var orig *string
	if d.NameOriginal != nil && strings.TrimSpace(*d.NameOriginal) != "" && strings.TrimSpace(*d.NameOriginal) != title {
		v := strings.TrimSpace(*d.NameOriginal)
		orig = &v
	} else if d.NameEn != nil && strings.TrimSpace(*d.NameEn) != "" && strings.TrimSpace(*d.NameEn) != title {
		v := strings.TrimSpace(*d.NameEn)
		orig = &v
	}
	poster := d.PosterURLPreview
	if poster == nil || *poster == "" {
		poster = d.PosterURL
	}
	if poster == nil || *poster == "" {
		poster = buildDirectPosterURL(kpID)
	}
	return &domain.MetadataLookupResult{
		ExternalID:       kpID,
		Title:            title,
		OriginalTitle:    orig,
		ReleaseYear:      d.Year,
		Genres:           genres,
		PosterURL:        poster,
		PosterTheme:      pickThemeFromGenres(genres),
		ExternalURL:      buildKPURL(kpID, isSer),
		KPRating:         d.RatingKinopoisk,
		Category:         cat,
		MatchProbability: 100,
		Source:           "kinopoisk_api",
		SagaParts:        []domain.MetadataPartSuggestion{},
	}
}

// --- Fallback: Wikidata Parser ---

func (c *Client) mapEntitiesToResults(
	ctx context.Context,
	orderedQIDs []string,
	entities map[string]wdEntity,
	activeCategory domain.MediaCategory,
	urlKind string,
	limit int,
) []domain.MetadataLookupResult {
	type validItem struct {
		ent       wdEntity
		kpID      string
		p31       []string
		genreQIDs []string
	}
	seenKP := make(map[string]bool)
	valid := make([]validItem, 0, limit)
	labelQIDs := make([]string, 0)

	for _, q := range orderedQIDs {
		if len(valid) >= limit {
			break
		}
		ent, ok := entities[q]
		if !ok {
			continue
		}
		var kpID string
		for _, v := range extractStringClaims(ent, "P2603") {
			if digitsOnly.MatchString(v) {
				kpID = v
				break
			}
		}
		if kpID == "" || seenKP[kpID] {
			continue
		}
		seenKP[kpID] = true
		gQIDs := extractEntityIDClaims(ent, "P136")
		if len(gQIDs) > 6 {
			gQIDs = gQIDs[:6]
		}
		labelQIDs = append(labelQIDs, gQIDs...)
		valid = append(valid, validItem{
			ent:       ent,
			kpID:      kpID,
			p31:       extractEntityIDClaims(ent, "P31"),
			genreQIDs: gQIDs,
		})
	}

	if len(valid) == 0 {
		return []domain.MetadataLookupResult{}
	}

	labels := c.resolveLabels(ctx, labelQIDs)
	out := make([]domain.MetadataLookupResult, len(valid))
	var wg sync.WaitGroup

	for idx, item := range valid {
		wg.Add(1)
		go func(i int, it validItem) {
			defer wg.Done()
			seenG := make(map[string]bool)
			genres := make([]string, 0, 4)
			for _, gq := range it.genreQIDs {
				norm := normalizeGenreLabel(labels[gq])
				if norm != "" && !seenG[norm] && len(genres) < 4 {
					seenG[norm] = true
					genres = append(genres, norm)
				}
			}
			isSeries := urlKind == "series"
			for _, id := range it.p31 {
				if seriesQIDs[id] {
					isSeries = true
					break
				}
			}
			cat := resolveCategory(activeCategory, genres, it.p31, isSeries)
			ru := strings.TrimSpace(it.ent.Labels["ru"].Value)
			en := strings.TrimSpace(it.ent.Labels["en"].Value)
			title := ru
			if title == "" {
				title = en
			}
			if title == "" {
				title = "Кинопоиск #" + it.kpID
			}
			var orig *string
			if en != "" && en != title {
				o := en
				orig = &o
			}
			rating := c.fetchDirectKPRating(ctx, it.kpID)
			prob := 98 - i*7
			if prob < 60 {
				prob = 60
			}
			out[i] = domain.MetadataLookupResult{
				ExternalID:       it.kpID,
				Title:            title,
				OriginalTitle:    orig,
				ReleaseYear:      extractReleaseYear(it.ent),
				Genres:           genres,
				PosterURL:        buildDirectPosterURL(it.kpID),
				PosterTheme:      pickThemeFromGenres(genres),
				ExternalURL:      buildKPURL(it.kpID, isSeries),
				KPRating:         rating,
				Category:         cat,
				MatchProbability: prob,
				Source:           "wikidata_parser",
				SagaParts:        []domain.MetadataPartSuggestion{},
			}
		}(idx, item)
	}
	wg.Wait()
	return out
}

func (c *Client) searchViaWikidata(ctx context.Context, q string, activeCategory domain.MediaCategory) []domain.MetadataLookupResult {
	safeQuery := strings.TrimSpace(cirrusBadChars.ReplaceAllString(q, " "))
	var qids []string
	if safeQuery != "" {
		qids = c.cirrusSearchQIDs(ctx, "haswbstatement:P2603 "+safeQuery, 10)
	}
	if len(qids) < 3 {
		ruHits := c.wbSearchQIDs(ctx, q, "ru", 8)
		qids = append(qids, ruHits...)
		if latinRegex.MatchString(q) {
			enHits := c.wbSearchQIDs(ctx, q, "en", 6)
			qids = append(qids, enHits...)
		}
	}
	if len(qids) == 0 {
		return []domain.MetadataLookupResult{}
	}
	entities := c.fetchEntities(ctx, qids)
	return c.mapEntitiesToResults(ctx, qids, entities, activeCategory, "", 6)
}

func (c *Client) lookupIDViaWikidata(ctx context.Context, filmID, kind string, cat domain.MediaCategory) domain.MetadataLookupResult {
	qids := c.cirrusSearchQIDs(ctx, "haswbstatement:P2603="+filmID, 2)
	if len(qids) > 0 {
		entities := c.fetchEntities(ctx, qids)
		mapped := c.mapEntitiesToResults(ctx, qids, entities, cat, kind, 1)
		if len(mapped) > 0 {
			mapped[0].MatchProbability = 100
			return mapped[0]
		}
	}

	isSeries := kind == "series"
	resolvedCat := resolveCategory(cat, nil, nil, isSeries)
	return domain.MetadataLookupResult{
		ExternalID:       filmID,
		Title:            fmt.Sprintf("Кинопоиск #%s", filmID),
		Genres:           []string{},
		PosterURL:        buildDirectPosterURL(filmID),
		PosterTheme:      "space",
		ExternalURL:      buildKPURL(filmID, isSeries),
		KPRating:         c.fetchDirectKPRating(ctx, filmID),
		Category:         resolvedCat,
		MatchProbability: 100,
		Source:           "url_parser",
		SagaParts:        []domain.MetadataPartSuggestion{},
	}
}

// --- Lazy Sequels Lookup (called only on item click) ---

func (c *Client) fetchSequelsViaKinopoiskAPI(ctx context.Context, in domain.SequelsLookupInput) (domain.SequelsLookupResult, bool) {
	var raw []struct {
		FilmID           int     `json:"filmId"`
		NameRu           *string `json:"nameRu"`
		NameEn           *string `json:"nameEn"`
		NameOriginal     *string `json:"nameOriginal"`
		PosterURLPreview *string `json:"posterUrlPreview"`
		PosterURL        *string `json:"posterUrl"`
		RelationType     string  `json:"relationType"`
	}
	ok, limitReached := c.kpGetJSON(ctx, "/api/v2.1/films/"+url.PathEscape(in.ExternalID)+"/sequels_and_prequels", &raw)
	if !ok || limitReached {
		return domain.SequelsLookupResult{SagaParts: []domain.MetadataPartSuggestion{}}, false
	}

	relevant := make([]domain.MetadataPartSuggestion, 0, len(raw)+1)
	basePoster := in.PosterURL
	if basePoster == nil || *basePoster == "" {
		basePoster = buildDirectPosterURL(in.ExternalID)
	}
	relevant = append(relevant, domain.MetadataPartSuggestion{
		ExternalID:    in.ExternalID,
		Title:         in.Title,
		OriginalTitle: in.OriginalTitle,
		ReleaseYear:   in.ReleaseYear,
		PosterURL:     basePoster,
		ExternalURL:   buildKPURL(in.ExternalID, in.IsSeries),
		Genres:        in.Genres,
		PartOrder:     1,
	})
	seen := map[string]bool{in.ExternalID: true}
	for _, r := range raw {
		if r.RelationType != "" && r.RelationType != "SEQUEL" && r.RelationType != "PREQUEL" {
			continue
		}
		idStr := strconv.Itoa(r.FilmID)
		if seen[idStr] {
			continue
		}
		seen[idStr] = true
		t := fmt.Sprintf("Часть %d", len(relevant)+1)
		if r.NameRu != nil && strings.TrimSpace(*r.NameRu) != "" {
			t = strings.TrimSpace(*r.NameRu)
		} else if r.NameOriginal != nil && strings.TrimSpace(*r.NameOriginal) != "" {
			t = strings.TrimSpace(*r.NameOriginal)
		} else if r.NameEn != nil && strings.TrimSpace(*r.NameEn) != "" {
			t = strings.TrimSpace(*r.NameEn)
		}
		var orig *string
		if r.NameOriginal != nil && strings.TrimSpace(*r.NameOriginal) != "" {
			v := strings.TrimSpace(*r.NameOriginal)
			orig = &v
		} else if r.NameEn != nil && strings.TrimSpace(*r.NameEn) != "" {
			v := strings.TrimSpace(*r.NameEn)
			orig = &v
		}
		p := r.PosterURLPreview
		if p == nil || *p == "" {
			p = r.PosterURL
		}
		if p == nil || *p == "" {
			p = buildDirectPosterURL(idStr)
		}
		relevant = append(relevant, domain.MetadataPartSuggestion{
			ExternalID:    idStr,
			Title:         t,
			OriginalTitle: orig,
			PosterURL:     p,
			ExternalURL:   buildKPURL(idStr, in.IsSeries),
			Genres:        in.Genres,
			PartOrder:     len(relevant) + 1,
		})
	}
	if len(relevant) < 2 {
		return domain.SequelsLookupResult{SagaParts: []domain.MetadataPartSuggestion{}}, true
	}
	titles := make([]string, len(relevant))
	for i, p := range relevant {
		titles[i] = p.Title
	}
	name := inferSagaName(titles)
	return domain.SequelsLookupResult{SagaName: &name, SagaParts: relevant}, true
}

func (c *Client) fetchSequelsViaWikidata(ctx context.Context, in domain.SequelsLookupInput) domain.SequelsLookupResult {
	empty := domain.SequelsLookupResult{SagaParts: []domain.MetadataPartSuggestion{}}
	qids := c.cirrusSearchQIDs(ctx, "haswbstatement:P2603="+in.ExternalID, 2)
	if len(qids) == 0 {
		return empty
	}
	entities := c.fetchEntities(ctx, qids)
	ent, ok := entities[qids[0]]
	if !ok {
		return empty
	}
	sagas := extractEntityIDClaims(ent, "P179")
	if len(sagas) == 0 {
		return empty
	}
	sagaQID := sagas[0]
	partQIDs := c.cirrusSearchQIDs(ctx, fmt.Sprintf("haswbstatement:P179=%s haswbstatement:P2603", sagaQID), 12)
	if len(partQIDs) < 2 {
		return empty
	}
	partEntities := c.fetchEntities(ctx, partQIDs)
	labels := c.resolveLabels(ctx, []string{sagaQID})

	type rawPart struct {
		kpID     string
		title    string
		orig     *string
		year     *int
		isSeries bool
	}
	seenKP := make(map[string]bool)
	parts := make([]rawPart, 0, len(partQIDs))
	for _, q := range partQIDs {
		pEnt, ok := partEntities[q]
		if !ok {
			continue
		}
		var kpID string
		for _, v := range extractStringClaims(pEnt, "P2603") {
			if digitsOnly.MatchString(v) {
				kpID = v
				break
			}
		}
		if kpID == "" || seenKP[kpID] {
			continue
		}
		seenKP[kpID] = true
		isSer := in.IsSeries
		for _, id := range extractEntityIDClaims(pEnt, "P31") {
			if seriesQIDs[id] {
				isSer = true
				break
			}
		}
		ru := strings.TrimSpace(pEnt.Labels["ru"].Value)
		en := strings.TrimSpace(pEnt.Labels["en"].Value)
		title := ru
		if title == "" {
			title = en
		}
		if title == "" {
			title = "Часть #" + kpID
		}
		var orig *string
		if en != "" && en != title {
			o := en
			orig = &o
		}
		parts = append(parts, rawPart{kpID: kpID, title: title, orig: orig, year: extractReleaseYear(pEnt), isSeries: isSer})
	}
	if len(parts) < 2 {
		return empty
	}
	sort.SliceStable(parts, func(i, j int) bool {
		yi, yj := 9999, 9999
		if parts[i].year != nil {
			yi = *parts[i].year
		}
		if parts[j].year != nil {
			yj = *parts[j].year
		}
		return yi < yj
	})
	suggestions := make([]domain.MetadataPartSuggestion, 0, len(parts))
	for idx, p := range parts {
		suggestions = append(suggestions, domain.MetadataPartSuggestion{
			ExternalID:    p.kpID,
			Title:         p.title,
			OriginalTitle: p.orig,
			ReleaseYear:   p.year,
			PosterURL:     buildDirectPosterURL(p.kpID),
			ExternalURL:   buildKPURL(p.kpID, p.isSeries),
			Genres:        in.Genres,
			PartOrder:     idx + 1,
		})
	}
	sagaLabel := labels[sagaQID]
	if sagaLabel == "" {
		sagaLabel = in.Title
	}
	cleanName := strings.TrimSpace(sagaSuffixRegex.ReplaceAllString(sagaLabel, ""))
	if cleanName == "" {
		cleanName = inferSagaName([]string{parts[0].title})
	}
	return domain.SequelsLookupResult{SagaName: &cleanName, SagaParts: suggestions}
}

func (c *Client) LookupSequels(ctx context.Context, in domain.SequelsLookupInput) (domain.SequelsLookupResult, error) {
	id := strings.TrimSpace(in.ExternalID)
	if !digitsOnly.MatchString(id) {
		return domain.SequelsLookupResult{SagaParts: []domain.MetadataPartSuggestion{}}, nil
	}
	in.ExternalID = id
	cacheKey := "sequels:v2:" + id

	if c.cache != nil {
		if raw, _, hit := c.cache.GetMetadataCache(ctx, cacheKey); hit {
			var cached domain.SequelsLookupResult
			if err := json.Unmarshal(raw, &cached); err == nil {
				if cached.SagaParts == nil {
					cached.SagaParts = []domain.MetadataPartSuggestion{}
				}
				return cached, nil
			}
		}
	}

	if c.canUseKinopoiskAPI() {
		if res, ok := c.fetchSequelsViaKinopoiskAPI(ctx, in); ok {
			ttl := sequelsTTLEmptyMS
			if len(res.SagaParts) > 1 {
				ttl = sequelsTTLHitMS
			}
			if c.cache != nil {
				if payload, err := json.Marshal(res); err == nil {
					c.cache.SetMetadataCache(ctx, cacheKey, payload, "kinopoisk_api", ttl)
				}
			}
			return res, nil
		}
	}

	wikiRes := c.fetchSequelsViaWikidata(ctx, in)
	ttl := sequelsTTLEmptyMS
	if len(wikiRes.SagaParts) > 1 {
		ttl = sequelsTTLHitMS
	}
	if c.cache != nil {
		if payload, err := json.Marshal(wikiRes); err == nil {
			c.cache.SetMetadataCache(ctx, cacheKey, payload, "wikidata_parser", ttl)
		}
	}
	return wikiRes, nil
}

func (c *Client) lookupByID(ctx context.Context, filmID, kind string, cat domain.MediaCategory) domain.MetadataLookupResult {
	kindKey := kind
	if kindKey == "" {
		kindKey = "any"
	}
	cacheKey := fmt.Sprintf("id:v2:%s:%s:%s", cat, kindKey, filmID)
	if c.cache != nil {
		if raw, _, hit := c.cache.GetMetadataCache(ctx, cacheKey); hit {
			var cached domain.MetadataLookupResult
			if err := json.Unmarshal(raw, &cached); err == nil {
				return cached
			}
		}
	}

	if c.canUseKinopoiskAPI() {
		if res := c.lookupIDViaKinopoiskAPI(ctx, filmID, kind, cat); res != nil {
			if c.cache != nil {
				if payload, err := json.Marshal(*res); err == nil {
					c.cache.SetMetadataCache(ctx, cacheKey, payload, "kinopoisk_api", detailTTLKPMS)
				}
			}
			return *res
		}
	}

	wikiRes := c.lookupIDViaWikidata(ctx, filmID, kind, cat)
	if wikiRes.Source == "wikidata_parser" && c.cache != nil {
		if payload, err := json.Marshal(wikiRes); err == nil {
			c.cache.SetMetadataCache(ctx, cacheKey, payload, "wikidata_parser", detailTTLWikiMS)
		}
	}
	return wikiRes
}

func (c *Client) Lookup(ctx context.Context, rawQuery string, activeCategory domain.MediaCategory) ([]domain.MetadataLookupResult, bool, error) {
	q := strings.TrimSpace(rawQuery)
	apiConfigured := c.apiKey != ""
	if q == "" {
		return []domain.MetadataLookupResult{}, apiConfigured, nil
	}

	if m := kpURLRegex.FindStringSubmatch(q); len(m) == 3 {
		item := c.lookupByID(ctx, m[2], strings.ToLower(m[1]), activeCategory)
		return []domain.MetadataLookupResult{item}, apiConfigured, nil
	}

	if digitsLookup.MatchString(q) {
		item := c.lookupByID(ctx, q, "", activeCategory)
		return []domain.MetadataLookupResult{item}, apiConfigured, nil
	}

	if len([]rune(q)) < 2 {
		return []domain.MetadataLookupResult{}, apiConfigured, nil
	}

	cacheKey := fmt.Sprintf("search:v2:%s:%s", activeCategory, strings.ToLower(q))
	if c.cache != nil {
		if raw, _, hit := c.cache.GetMetadataCache(ctx, cacheKey); hit {
			var cached []domain.MetadataLookupResult
			if err := json.Unmarshal(raw, &cached); err == nil {
				return cached, apiConfigured, nil
			}
		}
	}

	// 1. Primary: Kinopoisk Unofficial API
	if c.canUseKinopoiskAPI() {
		if kpRes := c.searchViaKinopoiskAPI(ctx, q, activeCategory); len(kpRes) > 0 {
			if c.cache != nil {
				if payload, err := json.Marshal(kpRes); err == nil {
					c.cache.SetMetadataCache(ctx, cacheKey, payload, "kinopoisk_api", searchTTLKPMS)
				}
			}
			return kpRes, apiConfigured, nil
		}
	}

	// 2. Fallback: Wikidata parser when API quota/limits reached or key missing
	wikiRes := c.searchViaWikidata(ctx, q, activeCategory)
	if len(wikiRes) > 0 && c.cache != nil {
		if payload, err := json.Marshal(wikiRes); err == nil {
			c.cache.SetMetadataCache(ctx, cacheKey, payload, "wikidata_parser", searchTTLWikiMS)
		}
	}
	return wikiRes, apiConfigured, nil
}
