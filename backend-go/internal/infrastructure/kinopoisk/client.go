package kinopoisk

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/SKIND0A/content_hub/backend-go/internal/domain"
)

const apiBaseURL = "https://kinopoiskapiunofficial.tech"

var (
	kpURLRegex = regexp.MustCompile(`(?i)(?:https?://)?(?:www\.|hd\.)?kinopoisk\.ru/(film|series)/(\d+)`)
	digitsOnly = regexp.MustCompile(`^\d{3,9}$`)
)

type Client struct {
	apiKey     string
	httpClient *http.Client
}

func NewClient(apiKey string) *Client {
	return &Client{
		apiKey: strings.TrimSpace(apiKey),
		httpClient: &http.Client{
			Timeout: 5 * time.Second,
		},
	}
}

func (c *Client) kpGet(ctx context.Context, path string, out any) error {
	if c.apiKey == "" {
		return fmt.Errorf("api key not configured")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, apiBaseURL+path, nil)
	if err != nil {
		return err
	}
	req.Header.Set("X-API-KEY", c.apiKey)
	req.Header.Set("Accept", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("kinopoisk api status %d", resp.StatusCode)
	}
	return json.NewDecoder(resp.Body).Decode(out)
}

func isSeriesType(kpType, kind string) bool {
	return kpType == "TV_SERIES" || kpType == "MINI_SERIES" || kind == "series"
}

func resolveCategory(activeCategory domain.MediaCategory, genres []string, kpType, kind string) domain.MediaCategory {
	if activeCategory == domain.CategoryAnime || activeCategory == domain.CategoryGame || activeCategory == domain.CategoryBook {
		return activeCategory
	}
	for _, g := range genres {
		if strings.Contains(g, "аниме") || strings.Contains(g, "anime") {
			return domain.CategoryAnime
		}
	}
	if isSeriesType(kpType, kind) {
		return domain.CategorySeries
	}
	return domain.CategoryMovie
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

func (c *Client) fetchSequels(
	ctx context.Context,
	filmID string,
	baseTitle string,
	origTitle *string,
	year *int,
	posterURL *string,
	genres []string,
	isSeries bool,
) (*string, []domain.MetadataPartSuggestion) {
	type sequelItem struct {
		FilmID           int    `json:"filmId"`
		NameRu           string `json:"nameRu"`
		NameEn           string `json:"nameEn"`
		NameOriginal     string `json:"nameOriginal"`
		PosterUrlPreview string `json:"posterUrlPreview"`
		RelationType     string `json:"relationType"`
	}
	var items []sequelItem
	if err := c.kpGet(ctx, "/api/v2.1/films/"+url.PathEscape(filmID)+"/sequels_and_prequels", &items); err != nil || len(items) == 0 {
		return nil, []domain.MetadataPartSuggestion{}
	}

	seen := map[string]bool{filmID: true}
	parts := []domain.MetadataPartSuggestion{
		{
			ExternalID:    filmID,
			Title:         baseTitle,
			OriginalTitle: origTitle,
			ReleaseYear:   year,
			PosterURL:     posterURL,
			ExternalURL:   buildKPURL(filmID, isSeries),
			Genres:        genres,
			PartOrder:     1,
		},
	}

	order := 2
	for _, it := range items {
		if it.RelationType != "" && it.RelationType != "SEQUEL" && it.RelationType != "PREQUEL" {
			continue
		}
		idStr := strconv.Itoa(it.FilmID)
		if seen[idStr] {
			continue
		}
		seen[idStr] = true
		title := it.NameRu
		if title == "" {
			title = it.NameOriginal
		}
		if title == "" {
			title = it.NameEn
		}
		var orig *string
		if it.NameOriginal != "" {
			o := it.NameOriginal
			orig = &o
		} else if it.NameEn != "" {
			o := it.NameEn
			orig = &o
		}
		var pURL *string
		if it.PosterUrlPreview != "" {
			p := it.PosterUrlPreview
			pURL = &p
		}
		parts = append(parts, domain.MetadataPartSuggestion{
			ExternalID:    idStr,
			Title:         title,
			OriginalTitle: orig,
			PosterURL:     pURL,
			ExternalURL:   buildKPURL(idStr, isSeries),
			Genres:        genres,
			PartOrder:     order,
		})
		order++
	}

	if len(parts) < 2 {
		return nil, []domain.MetadataPartSuggestion{}
	}
	sagaName := strings.TrimSpace(strings.Split(baseTitle, ":")[0])
	return &sagaName, parts
}

func (c *Client) lookupByID(ctx context.Context, filmID, kind string, cat domain.MediaCategory) *domain.MetadataLookupResult {
	if c.apiKey != "" {
		type filmDetail struct {
			KinopoiskID      int      `json:"kinopoiskId"`
			NameRu           string   `json:"nameRu"`
			NameEn           string   `json:"nameEn"`
			NameOriginal     string   `json:"nameOriginal"`
			PosterUrlPreview string   `json:"posterUrlPreview"`
			PosterUrl        string   `json:"posterUrl"`
			RatingKinopoisk  *float64 `json:"ratingKinopoisk"`
			Year             *int     `json:"year"`
			Type             string   `json:"type"`
			Genres           []struct {
				Genre string `json:"genre"`
			} `json:"genres"`
		}
		var detail filmDetail
		if err := c.kpGet(ctx, "/api/v2.2/films/"+url.PathEscape(filmID), &detail); err == nil && detail.KinopoiskID > 0 {
			genres := make([]string, 0, len(detail.Genres))
			for _, g := range detail.Genres {
				if len(genres) < 4 {
					genres = append(genres, strings.ToLower(g.Genre))
				}
			}
			isSeries := isSeriesType(detail.Type, kind)
			resolvedCat := resolveCategory(cat, genres, detail.Type, kind)
			title := detail.NameRu
			if title == "" {
				title = detail.NameOriginal
			}
			if title == "" {
				title = fmt.Sprintf("Фильм #%s", filmID)
			}
			var orig *string
			if detail.NameOriginal != "" {
				o := detail.NameOriginal
				orig = &o
			} else if detail.NameEn != "" {
				o := detail.NameEn
				orig = &o
			}
			var pURL *string
			if detail.PosterUrlPreview != "" {
				p := detail.PosterUrlPreview
				pURL = &p
			} else if detail.PosterUrl != "" {
				p := detail.PosterUrl
				pURL = &p
			}
			sagaName, sagaParts := c.fetchSequels(ctx, filmID, title, orig, detail.Year, pURL, genres, isSeries)
			return &domain.MetadataLookupResult{
				ExternalID:       strconv.Itoa(detail.KinopoiskID),
				Title:            title,
				OriginalTitle:    orig,
				ReleaseYear:      detail.Year,
				Genres:           genres,
				PosterURL:        pURL,
				PosterTheme:      "space",
				ExternalURL:      buildKPURL(strconv.Itoa(detail.KinopoiskID), isSeries),
				KPRating:         detail.RatingKinopoisk,
				Category:         resolvedCat,
				MatchProbability: 100,
				Source:           "kinopoisk_api",
				SagaName:         sagaName,
				SagaParts:        sagaParts,
			}
		}
	}

	isSeries := kind == "series"
	resolvedCat := resolveCategory(cat, nil, "", kind)
	return &domain.MetadataLookupResult{
		ExternalID:       filmID,
		Title:            fmt.Sprintf("Кинопоиск #%s", filmID),
		Genres:           []string{},
		PosterTheme:      "space",
		ExternalURL:      buildKPURL(filmID, isSeries),
		Category:         resolvedCat,
		MatchProbability: 100,
		Source:           "url_parser",
		SagaParts:        []domain.MetadataPartSuggestion{},
	}
}

func (c *Client) Lookup(ctx context.Context, rawQuery string, activeCategory domain.MediaCategory) ([]domain.MetadataLookupResult, bool, error) {
	q := strings.TrimSpace(rawQuery)
	apiConfigured := c.apiKey != ""

	if q == "" {
		return []domain.MetadataLookupResult{}, apiConfigured, nil
	}

	if m := kpURLRegex.FindStringSubmatch(q); len(m) == 3 {
		item := c.lookupByID(ctx, m[2], strings.ToLower(m[1]), activeCategory)
		if item != nil {
			return []domain.MetadataLookupResult{*item}, apiConfigured, nil
		}
		return []domain.MetadataLookupResult{}, apiConfigured, nil
	}

	if digitsOnly.MatchString(q) {
		item := c.lookupByID(ctx, q, "", activeCategory)
		if item != nil {
			return []domain.MetadataLookupResult{*item}, apiConfigured, nil
		}
	}

	if apiConfigured && len([]rune(q)) >= 2 {
		type searchResp struct {
			Films []struct {
				FilmID           int    `json:"filmId"`
				NameRu           string `json:"nameRu"`
				NameEn           string `json:"nameEn"`
				Type             string `json:"type"`
				Year             string `json:"year"`
				Rating           string `json:"rating"`
				PosterUrlPreview string `json:"posterUrlPreview"`
				Genres           []struct {
					Genre string `json:"genre"`
				} `json:"genres"`
			} `json:"films"`
		}
		var sr searchResp
		if err := c.kpGet(ctx, "/api/v2.1/films/search-by-keyword?page=1&keyword="+url.QueryEscape(q), &sr); err == nil && len(sr.Films) > 0 {
			limit := len(sr.Films)
			if limit > 5 {
				limit = 5
			}
			out := make([]domain.MetadataLookupResult, 0, limit)
			for i := 0; i < limit; i++ {
				f := sr.Films[i]
				genres := make([]string, 0, len(f.Genres))
				for _, g := range f.Genres {
					if len(genres) < 4 {
						genres = append(genres, strings.ToLower(g.Genre))
					}
				}
				var yearPtr *int
				if y, err := strconv.Atoi(f.Year); err == nil {
					yearPtr = &y
				}
				var ratPtr *float64
				if r, err := strconv.ParseFloat(f.Rating, 64); err == nil {
					ratPtr = &r
				}
				isSeries := isSeriesType(f.Type, "")
				cat := resolveCategory(activeCategory, genres, f.Type, "")
				title := f.NameRu
				if title == "" {
					title = f.NameEn
				}
				var orig *string
				if f.NameEn != "" {
					o := f.NameEn
					orig = &o
				}
				var pURL *string
				if f.PosterUrlPreview != "" {
					p := f.PosterUrlPreview
					pURL = &p
				}
				idStr := strconv.Itoa(f.FilmID)
				var sagaName *string
				sagaParts := []domain.MetadataPartSuggestion{}
				if i < 2 {
					sagaName, sagaParts = c.fetchSequels(ctx, idStr, title, orig, yearPtr, pURL, genres, isSeries)
				}
				out = append(out, domain.MetadataLookupResult{
					ExternalID:       idStr,
					Title:            title,
					OriginalTitle:    orig,
					ReleaseYear:      yearPtr,
					Genres:           genres,
					PosterURL:        pURL,
					PosterTheme:      "space",
					ExternalURL:      buildKPURL(idStr, isSeries),
					KPRating:         ratPtr,
					Category:         cat,
					MatchProbability: 98 - i*7,
					Source:           "kinopoisk_api",
					SagaName:         sagaName,
					SagaParts:        sagaParts,
				})
			}
			return out, apiConfigured, nil
		}
	}

	return []domain.MetadataLookupResult{}, apiConfigured, nil
}
