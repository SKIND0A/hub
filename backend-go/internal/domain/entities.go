package domain

import (
	"math"
	"net/url"
	"sort"
	"strings"
)

type MediaCategory string

const (
	CategoryMovie   MediaCategory = "MOVIE"
	CategorySeries  MediaCategory = "SERIES"
	CategoryAnime   MediaCategory = "ANIME"
	CategoryCartoon MediaCategory = "CARTOON"
	CategoryGame    MediaCategory = "GAME"
	CategoryBook    MediaCategory = "BOOK"
)

var AllCategories = []MediaCategory{
	CategoryMovie,
	CategorySeries,
	CategoryAnime,
	CategoryCartoon,
	CategoryGame,
	CategoryBook,
}

func ParseCategory(raw string) MediaCategory {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "MOVIE", "MOVIES":
		return CategoryMovie
	case "SERIES":
		return CategorySeries
	case "ANIME":
		return CategoryAnime
	case "CARTOON", "CARTOONS", "MULT", "MULTS":
		return CategoryCartoon
	case "GAME", "GAMES":
		return CategoryGame
	case "BOOK", "BOOKS":
		return CategoryBook
	default:
		return CategoryMovie
	}
}

var ValidIconTypes = map[string]bool{
	"green_check_box": true,
	"blue_check_box":  true,
	"green_check":     true,
	"green_star":      true,
	"crown":           true,
	"flame":           true,
	"bolt":            true,
	"heart":           true,
	"diamond":         true,
	"shield":          true,
	"moon":            true,
	"sun":             true,
	"gamepad":         true,
	"film":            true,
	"music":           true,
	"rocket":          true,
}

type User struct {
	ID           string  `json:"id"`
	Username     string  `json:"username"`
	DisplayName  string  `json:"displayName"`
	PasswordHash string  `json:"-"`
	IconType     string  `json:"iconType"`
	AccentColor  string  `json:"accentColor"`
	NameColor    *string `json:"nameColor"`
	AvatarURL    *string `json:"avatarUrl"`
	CreatedAt    string  `json:"createdAt"`
}

type PublicUser struct {
	ID          string  `json:"id"`
	Username    string  `json:"username"`
	DisplayName string  `json:"displayName"`
	IconType    string  `json:"iconType"`
	AccentColor string  `json:"accentColor"`
	NameColor   *string `json:"nameColor"`
	AvatarURL   *string `json:"avatarUrl"`
	CreatedAt   string  `json:"createdAt"`
}

func (u User) ToPublic() PublicUser {
	return PublicUser{
		ID:          u.ID,
		Username:    u.Username,
		DisplayName: u.DisplayName,
		IconType:    u.IconType,
		AccentColor: u.AccentColor,
		NameColor:   u.NameColor,
		AvatarURL:   u.AvatarURL,
		CreatedAt:   u.CreatedAt,
	}
}

type UserStatus struct {
	ID          string  `json:"id"`
	UserID      string  `json:"userId"`
	MediaItemID string  `json:"mediaItemId"`
	Score       *int    `json:"score"`
	Watched     bool    `json:"watched"`
	Comment     *string `json:"comment"`
	UpdatedAt   string  `json:"updatedAt"`
}

type MediaItem struct {
	ID            string        `json:"id"`
	Category      MediaCategory `json:"category"`
	Title         string        `json:"title"`
	OriginalTitle *string       `json:"originalTitle"`
	IsGroup       bool          `json:"isGroup"`
	ParentID      *string       `json:"parentId"`
	PartOrder     *int          `json:"partOrder"`
	ExternalID    *string       `json:"externalId"`
	ExternalURL   *string       `json:"externalUrl"`
	PosterURL     *string       `json:"posterUrl"`
	PosterTheme   string        `json:"posterTheme"`
	ReleaseYear   *int          `json:"releaseYear"`
	Genres        string        `json:"genres"`
	CreatedAt     string        `json:"createdAt"`
}

type StatusBadge struct {
	Score   *int    `json:"score"`
	Watched bool    `json:"watched"`
	Comment *string `json:"comment"`
}

type SagaUserAggregate struct {
	UserID       string   `json:"userId"`
	AverageScore *float64 `json:"averageScore"`
	RatedCount   int      `json:"ratedCount"`
	TotalParts   int      `json:"totalParts"`
	HasEleven    bool     `json:"hasEleven"`
}

type MediaItemWithDetails struct {
	MediaItem
	GenreList          []string                     `json:"genreList"`
	Statuses           map[string]StatusBadge       `json:"statuses"`
	AverageScore       *float64                     `json:"averageScore"`
	RatedCount         int                          `json:"ratedCount"`
	HasEleven          bool                         `json:"hasEleven"`
	IsUnwatchedByAll   bool                         `json:"isUnwatchedByAll"`
	Parts              []MediaItemWithDetails       `json:"parts"`
	SagaUserAggregates map[string]SagaUserAggregate `json:"sagaUserAggregates,omitempty"`
}

type CategoryStats struct {
	Category           MediaCategory `json:"category"`
	TopLevelCount      int           `json:"topLevelCount"`
	TotalEntitiesCount int           `json:"totalEntitiesCount"`
	SagaCount          int           `json:"sagaCount"`
	ClubAverage        *float64      `json:"clubAverage"`
	MasterpieceCount   int           `json:"masterpieceCount"`
	UnwatchedCount     int           `json:"unwatchedCount"`
}

type RecentRatedPreview struct {
	ID           string   `json:"id"`
	Title        string   `json:"title"`
	ReleaseYear  *int     `json:"releaseYear"`
	PosterURL    *string  `json:"posterUrl"`
	PosterTheme  string   `json:"posterTheme"`
	AverageScore *float64 `json:"averageScore"`
	RatedCount   int      `json:"ratedCount"`
	HasEleven    bool     `json:"hasEleven"`
}

type HubCategoryCard struct {
	Category       MediaCategory        `json:"category"`
	Count          int                  `json:"count"`
	SagaCount      int                  `json:"sagaCount"`
	UnwatchedCount int                  `json:"unwatchedCount"`
	RecentRated    []RecentRatedPreview `json:"recentRated"`
}

type HubUserStats struct {
	UserID            string   `json:"userId"`
	MoviesWatched     int      `json:"moviesWatched"`
	SeriesWatched     int      `json:"seriesWatched"`
	AnimeWatched      int      `json:"animeWatched"`
	CartoonsWatched   int      `json:"cartoonsWatched"`
	TotalWatched      int      `json:"totalWatched"`
	MasterpiecesCount int      `json:"masterpiecesCount"`
	LowScoresCount    int      `json:"lowScoresCount"`
	CommentsCount     int      `json:"commentsCount"`
	UniqueGenresCount int      `json:"uniqueGenresCount"`
	SagasCompleted    int      `json:"sagasCompleted"`
	AverageScore      *float64 `json:"averageScore"`
}

type MetadataPartSuggestion struct {
	ExternalID    string   `json:"externalId"`
	Title         string   `json:"title"`
	OriginalTitle *string  `json:"originalTitle"`
	ReleaseYear   *int     `json:"releaseYear"`
	PosterURL     *string  `json:"posterUrl"`
	ExternalURL   string   `json:"externalUrl"`
	Genres        []string `json:"genres"`
	PartOrder     int      `json:"partOrder"`
}

type MetadataLookupResult struct {
	ExternalID       string                   `json:"externalId"`
	Title            string                   `json:"title"`
	OriginalTitle    *string                  `json:"originalTitle"`
	ReleaseYear      *int                     `json:"releaseYear"`
	Genres           []string                 `json:"genres"`
	PosterURL        *string                  `json:"posterUrl"`
	PosterTheme      string                   `json:"posterTheme"`
	ExternalURL      string                   `json:"externalUrl"`
	KPRating         *float64                 `json:"kpRating"`
	Category         MediaCategory            `json:"category"`
	MatchProbability int                      `json:"matchProbability"`
	Source           string                   `json:"source"`
	SagaName         *string                  `json:"sagaName"`
	SagaParts        []MetadataPartSuggestion `json:"sagaParts"`
}

type DatabaseBackupInfo struct {
	Name      string `json:"name"`
	SizeBytes int64  `json:"sizeBytes"`
	CreatedAt string `json:"createdAt"`
}

func RoundOneDecimal(v float64) float64 {
	return math.Round(v*10) / 10
}

func ParseGenres(raw string) []string {
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		clean := strings.ToLower(strings.TrimSpace(p))
		if clean != "" {
			out = append(out, clean)
		}
	}
	return out
}

func SanitizeExternalURL(raw *string) *string {
	if raw == nil {
		return nil
	}
	trimmed := strings.TrimSpace(*raw)
	if trimmed == "" {
		return nil
	}
	lower := strings.ToLower(trimmed)
	if strings.HasPrefix(lower, "kinopoisk.ru/") || strings.HasPrefix(lower, "www.kinopoisk.ru/") {
		trimmed = "https://" + trimmed
	}
	parsed, err := url.Parse(trimmed)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		return nil
	}
	clean := parsed.String()
	return &clean
}

func ComputeItemDetails(
	item MediaItem,
	allStatuses []UserStatus,
	users []PublicUser,
	children []MediaItem,
) MediaItemWithDetails {
	statusMap := make(map[string]StatusBadge, len(users))
	byUser := make(map[string]UserStatus)
	for _, st := range allStatuses {
		if st.MediaItemID == item.ID {
			byUser[st.UserID] = st
		}
	}
	for _, u := range users {
		if st, ok := byUser[u.ID]; ok {
			statusMap[u.ID] = StatusBadge{
				Score:   st.Score,
				Watched: st.Watched || st.Score != nil,
				Comment: st.Comment,
			}
		} else {
			statusMap[u.ID] = StatusBadge{Score: nil, Watched: false, Comment: nil}
		}
	}

	if item.IsGroup {
		sorted := make([]MediaItem, len(children))
		copy(sorted, children)
		sort.SliceStable(sorted, func(i, j int) bool {
			oi, oj := 999, 999
			if sorted[i].PartOrder != nil {
				oi = *sorted[i].PartOrder
			}
			if sorted[j].PartOrder != nil {
				oj = *sorted[j].PartOrder
			}
			return oi < oj
		})

		parts := make([]MediaItemWithDetails, 0, len(sorted))
		for _, child := range sorted {
			parts = append(parts, ComputeItemDetails(child, allStatuses, users, nil))
		}

		agg := make(map[string]SagaUserAggregate, len(users))
		var allScores []int
		anyEleven := false

		for _, u := range users {
			var uScores []int
			uHasEleven := false
			for _, p := range parts {
				if st := p.Statuses[u.ID]; st.Score != nil {
					uScores = append(uScores, *st.Score)
					if *st.Score == 11 {
						uHasEleven = true
						anyEleven = true
					}
				}
			}
			var uAvg *float64
			if len(uScores) > 0 {
				sum := 0
				for _, s := range uScores {
					sum += s
				}
				v := RoundOneDecimal(float64(sum) / float64(len(uScores)))
				uAvg = &v
			}
			agg[u.ID] = SagaUserAggregate{
				UserID:       u.ID,
				AverageScore: uAvg,
				RatedCount:   len(uScores),
				TotalParts:   len(parts),
				HasEleven:    uHasEleven,
			}
			allScores = append(allScores, uScores...)
		}

		var overallAvg *float64
		if len(allScores) > 0 {
			sum := 0
			for _, s := range allScores {
				sum += s
			}
			v := RoundOneDecimal(float64(sum) / float64(len(allScores)))
			overallAvg = &v
		}

		return MediaItemWithDetails{
			MediaItem:          item,
			GenreList:          ParseGenres(item.Genres),
			Statuses:           statusMap,
			AverageScore:       overallAvg,
			RatedCount:         len(allScores),
			HasEleven:          anyEleven,
			IsUnwatchedByAll:   len(allScores) == 0,
			Parts:              parts,
			SagaUserAggregates: agg,
		}
	}

	var scores []int
	hasEleven := false
	for _, st := range statusMap {
		if st.Score != nil {
			scores = append(scores, *st.Score)
			if *st.Score == 11 {
				hasEleven = true
			}
		}
	}
	var avg *float64
	if len(scores) > 0 {
		sum := 0
		for _, s := range scores {
			sum += s
		}
		v := RoundOneDecimal(float64(sum) / float64(len(scores)))
		avg = &v
	}

	return MediaItemWithDetails{
		MediaItem:        item,
		GenreList:        ParseGenres(item.Genres),
		Statuses:         statusMap,
		AverageScore:     avg,
		RatedCount:       len(scores),
		HasEleven:        hasEleven,
		IsUnwatchedByAll: len(scores) == 0,
		Parts:            []MediaItemWithDetails{},
	}
}
