package usecase

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/SKIND0A/content_hub/backend-go/internal/domain"
)

type AppError struct {
	Status  int
	Message string
}

func (e *AppError) Error() string { return e.Message }

var (
	usernameRe = regexp.MustCompile(`^[a-z0-9_-]{2,24}$`)
	hexColorRe = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)
	userIDRe   = regexp.MustCompile(`^[a-zA-Z0-9_-]{2,64}$`)
)

const maxAvatarBytes = 2 * 1024 * 1024

func detectAllowedImageMime(data []byte) string {
	if len(data) >= 8 &&
		data[0] == 0x89 && data[1] == 0x50 && data[2] == 0x4e && data[3] == 0x47 &&
		data[4] == 0x0d && data[5] == 0x0a && data[6] == 0x1a && data[7] == 0x0a {
		return "image/png"
	}
	if len(data) >= 3 && data[0] == 0xff && data[1] == 0xd8 && data[2] == 0xff {
		return "image/jpeg"
	}
	return ""
}

func randomID(prefix string) string {
	buf := make([]byte, 6)
	_, _ = rand.Read(buf)
	return prefix + "_" + hex.EncodeToString(buf)
}

const AdminUsername = "serega"

type AuthUseCase struct {
	users  domain.UserRepository
	hasher domain.PasswordHasher
	tokens domain.TokenService
}

func NewAuthUseCase(u domain.UserRepository, h domain.PasswordHasher, t domain.TokenService, _ string) *AuthUseCase {
	return &AuthUseCase{users: u, hasher: h, tokens: t}
}

func (a *AuthUseCase) assertAdmin(actor *domain.PublicUser) error {
	if actor == nil || strings.ToLower(actor.Username) != AdminUsername {
		return &AppError{Status: http.StatusForbidden, Message: "Доступно только администратору клуба (@serega)"}
	}
	return nil
}

func (a *AuthUseCase) ListPublicUsers(ctx context.Context) ([]domain.PublicUser, error) {
	all, err := a.users.FindAll(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]domain.PublicUser, 0, len(all))
	for _, u := range all {
		out = append(out, u.ToPublic())
	}
	return out, nil
}

func (a *AuthUseCase) Login(ctx context.Context, username, password string) (*domain.PublicUser, string, error) {
	clean := strings.ToLower(strings.TrimLeft(strings.TrimSpace(username), "@"))
	u, err := a.users.FindByUsername(ctx, clean)
	if err != nil {
		return nil, "", err
	}
	if u == nil || !a.hasher.Compare(password, u.PasswordHash) {
		return nil, "", &AppError{Status: http.StatusUnauthorized, Message: "Неверный ник или пароль"}
	}
	tok, err := a.tokens.Sign(domain.AuthTokenPayload{UserID: u.ID, Username: u.Username})
	if err != nil {
		return nil, "", err
	}
	pub := u.ToPublic()
	return &pub, tok, nil
}

type AdminCreateUserInput struct {
	Username    string  `json:"username"`
	DisplayName string  `json:"displayName"`
	Password    string  `json:"password"`
	IconType    string  `json:"iconType"`
	AccentColor string  `json:"accentColor"`
	NameColor   *string `json:"nameColor"`
}

type UpdateProfileInput struct {
	DisplayName  *string `json:"displayName"`
	IconType     *string `json:"iconType"`
	AccentColor  *string `json:"accentColor"`
	NameColor    *string `json:"nameColor"`
	HasNameColor bool    `json:"-"`
	AvatarBase64 *string `json:"avatarBase64"`
	RemoveAvatar bool    `json:"removeAvatar"`
}

func (a *AuthUseCase) CreateUserByAdmin(ctx context.Context, actor *domain.PublicUser, in AdminCreateUserInput) (*domain.PublicUser, error) {
	if err := a.assertAdmin(actor); err != nil {
		return nil, err
	}
	username := strings.ToLower(strings.TrimLeft(strings.TrimSpace(in.Username), "@"))
	if !usernameRe.MatchString(username) {
		return nil, &AppError{Status: http.StatusBadRequest, Message: "Ник должен содержать 2–24 символа"}
	}
	displayName := strings.TrimSpace(in.DisplayName)
	if len([]rune(displayName)) < 2 || len([]rune(displayName)) > 32 {
		return nil, &AppError{Status: http.StatusBadRequest, Message: "Имя должно содержать от 2 до 32 символов"}
	}
	if len(in.Password) < 4 || len(in.Password) > 72 {
		return nil, &AppError{Status: http.StatusBadRequest, Message: "Пароль должен содержать от 4 до 72 символов"}
	}
	if !domain.ValidIconTypes[in.IconType] {
		return nil, &AppError{Status: http.StatusBadRequest, Message: "Некорректный тип иконки"}
	}
	if !hexColorRe.MatchString(in.AccentColor) {
		return nil, &AppError{Status: http.StatusBadRequest, Message: "Некорректный формат HEX-цвета"}
	}
	var nameColor *string
	if in.NameColor != nil && strings.TrimSpace(*in.NameColor) != "" {
		clean := strings.ToLower(strings.TrimSpace(*in.NameColor))
		if !hexColorRe.MatchString(clean) {
			return nil, &AppError{Status: http.StatusBadRequest, Message: "Некорректный формат цвета имени"}
		}
		nameColor = &clean
	}
	existing, err := a.users.FindByUsername(ctx, username)
	if err != nil {
		return nil, err
	}
	if existing != nil {
		return nil, &AppError{Status: http.StatusConflict, Message: "Участник с таким ником уже существует"}
	}

	hash, err := a.hasher.Hash(in.Password)
	if err != nil {
		return nil, err
	}
	created, err := a.users.Create(ctx, domain.User{
		ID:           randomID("usr"),
		Username:     username,
		DisplayName:  displayName,
		PasswordHash: hash,
		IconType:     in.IconType,
		AccentColor:  strings.ToLower(in.AccentColor),
		NameColor:    nameColor,
	})
	if err != nil {
		return nil, err
	}
	pub := created.ToPublic()
	return &pub, nil
}

func (a *AuthUseCase) UpdateMyProfile(ctx context.Context, actor *domain.PublicUser, in UpdateProfileInput) (*domain.PublicUser, error) {
	if actor == nil {
		return nil, &AppError{Status: http.StatusUnauthorized, Message: "Требуется авторизация"}
	}
	var patch domain.UserProfilePatch

	if in.DisplayName != nil {
		dn := strings.TrimSpace(*in.DisplayName)
		if len([]rune(dn)) < 2 || len([]rune(dn)) > 32 {
			return nil, &AppError{Status: http.StatusBadRequest, Message: "Имя должно содержать от 2 до 32 символов"}
		}
		patch.DisplayName = &dn
	}
	if in.IconType != nil {
		if !domain.ValidIconTypes[*in.IconType] {
			return nil, &AppError{Status: http.StatusBadRequest, Message: "Некорректный тип иконки"}
		}
		patch.IconType = in.IconType
	}
	if in.AccentColor != nil {
		ac := strings.ToLower(strings.TrimSpace(*in.AccentColor))
		if !hexColorRe.MatchString(ac) {
			return nil, &AppError{Status: http.StatusBadRequest, Message: "Некорректный формат HEX-цвета значка"}
		}
		patch.AccentColor = &ac
	}
	if in.HasNameColor {
		patch.SetNameColor = true
		if in.NameColor != nil && strings.TrimSpace(*in.NameColor) != "" {
			nc := strings.ToLower(strings.TrimSpace(*in.NameColor))
			if !hexColorRe.MatchString(nc) {
				return nil, &AppError{Status: http.StatusBadRequest, Message: "Некорректный формат HEX-цвета имени"}
			}
			patch.NameColor = &nc
		}
	}

	if in.RemoveAvatar {
		patch.SetAvatar = true
	} else if in.AvatarBase64 != nil && strings.TrimSpace(*in.AvatarBase64) != "" {
		raw := strings.TrimSpace(*in.AvatarBase64)
		if idx := strings.IndexByte(raw, ','); idx >= 0 {
			raw = raw[idx+1:]
		}
		if len(raw) > 3_000_000 {
			return nil, &AppError{Status: http.StatusBadRequest, Message: "Файл аватарки слишком большой (максимум 2 МБ)"}
		}
		decoded, err := base64.StdEncoding.DecodeString(raw)
		if err != nil || len(decoded) == 0 || len(decoded) > maxAvatarBytes {
			return nil, &AppError{Status: http.StatusBadRequest, Message: "Файл аватарки должен быть не больше 2 МБ"}
		}
		mime := detectAllowedImageMime(decoded)
		if mime == "" {
			return nil, &AppError{Status: http.StatusBadRequest, Message: "Поддерживаются только изображения в формате PNG или JPG"}
		}
		avatarURL := fmt.Sprintf("/api/users/%s/avatar?v=%d", url.PathEscape(actor.ID), time.Now().UnixMilli())
		patch.SetAvatar = true
		patch.AvatarURL = &avatarURL
		patch.AvatarData = decoded
		patch.AvatarMime = &mime
	}

	updated, err := a.users.UpdateProfile(ctx, actor.ID, patch)
	if err != nil {
		return nil, err
	}
	if updated == nil {
		return nil, &AppError{Status: http.StatusNotFound, Message: "Пользователь не найден"}
	}
	pub := updated.ToPublic()
	return &pub, nil
}

func (a *AuthUseCase) GetUserAvatar(ctx context.Context, userID string) ([]byte, string, error) {
	if !userIDRe.MatchString(userID) {
		return nil, "", nil
	}
	data, _, err := a.users.FindAvatarByID(ctx, userID)
	if err != nil || len(data) == 0 {
		return nil, "", err
	}
	mime := detectAllowedImageMime(data)
	if mime == "" {
		return nil, "", nil
	}
	return data, mime, nil
}

func (a *AuthUseCase) SetPasswordByAdmin(ctx context.Context, actor *domain.PublicUser, targetUserID, newPassword string) error {
	if err := a.assertAdmin(actor); err != nil {
		return err
	}
	if len(newPassword) < 4 || len(newPassword) > 72 {
		return &AppError{Status: http.StatusBadRequest, Message: "Пароль должен содержать от 4 до 72 символов"}
	}
	target, err := a.users.FindByID(ctx, targetUserID)
	if err != nil {
		return err
	}
	if target == nil {
		return &AppError{Status: http.StatusNotFound, Message: "Участник не найден"}
	}
	hash, err := a.hasher.Hash(newPassword)
	if err != nil {
		return err
	}
	_, err = a.users.UpdatePassword(ctx, targetUserID, hash)
	return err
}

func (a *AuthUseCase) DeleteUserByAdmin(ctx context.Context, actor *domain.PublicUser, targetUserID string) error {
	if err := a.assertAdmin(actor); err != nil {
		return err
	}
	target, err := a.users.FindByID(ctx, targetUserID)
	if err != nil {
		return err
	}
	if target == nil {
		return &AppError{Status: http.StatusNotFound, Message: "Участник не найден"}
	}
	if strings.ToLower(target.Username) == AdminUsername {
		return &AppError{Status: http.StatusBadRequest, Message: "Нельзя удалить аккаунт администратора"}
	}
	_, err = a.users.DeleteByID(ctx, targetUserID)
	return err
}

func (a *AuthUseCase) GetSessionUser(ctx context.Context, token string) (*domain.PublicUser, error) {
	payload, err := a.tokens.Verify(token)
	if err != nil || payload == nil {
		return nil, nil
	}
	u, err := a.users.FindByID(ctx, payload.UserID)
	if err != nil || u == nil {
		return nil, err
	}
	pub := u.ToPublic()
	return &pub, nil
}

// --- Media UseCase ---

type MediaUseCase struct {
	media    domain.MediaRepository
	users    domain.UserRepository
	metadata domain.MetadataProvider
}

func NewMediaUseCase(m domain.MediaRepository, u domain.UserRepository, md domain.MetadataProvider) *MediaUseCase {
	return &MediaUseCase{media: m, users: u, metadata: md}
}

type CategoryViewResponse struct {
	Users          []domain.PublicUser           `json:"users"`
	Items          []domain.MediaItemWithDetails `json:"items"`
	Stats          domain.CategoryStats          `json:"stats"`
	CategoryCounts map[domain.MediaCategory]int  `json:"categoryCounts"`
}

func (m *MediaUseCase) buildCategoryTree(ctx context.Context, cat domain.MediaCategory, users []domain.PublicUser) ([]domain.MediaItemWithDetails, domain.CategoryStats, error) {
	rawItems, err := m.media.FindByCategory(ctx, cat)
	if err != nil {
		return nil, domain.CategoryStats{}, err
	}
	statuses, err := m.media.FindAllStatuses(ctx)
	if err != nil {
		return nil, domain.CategoryStats{}, err
	}

	childrenByParent := make(map[string][]domain.MediaItem)
	var topLevel []domain.MediaItem
	for _, it := range rawItems {
		if it.ParentID != nil {
			childrenByParent[*it.ParentID] = append(childrenByParent[*it.ParentID], it)
		} else {
			topLevel = append(topLevel, it)
		}
	}

	items := make([]domain.MediaItemWithDetails, 0, len(topLevel))
	var scorable []domain.MediaItemWithDetails
	sagaCount := 0
	for _, it := range topLevel {
		detailed := domain.ComputeItemDetails(it, statuses, users, childrenByParent[it.ID])
		items = append(items, detailed)
		if detailed.IsGroup {
			sagaCount++
			scorable = append(scorable, detailed.Parts...)
		} else {
			scorable = append(scorable, detailed)
		}
	}

	var avgSum float64
	ratedCount, masterpieces, unwatched := 0, 0, 0
	for _, u := range scorable {
		if u.AverageScore != nil {
			avgSum += *u.AverageScore
			ratedCount++
		}
		if u.HasEleven {
			masterpieces++
		}
		if u.IsUnwatchedByAll {
			unwatched++
		}
	}
	var clubAvg *float64
	if ratedCount > 0 {
		v := domain.RoundOneDecimal(avgSum / float64(ratedCount))
		clubAvg = &v
	}

	return items, domain.CategoryStats{
		Category:           cat,
		TopLevelCount:      len(items),
		TotalEntitiesCount: len(scorable),
		SagaCount:          sagaCount,
		ClubAverage:        clubAvg,
		MasterpieceCount:   masterpieces,
		UnwatchedCount:     unwatched,
	}, nil
}

func (m *MediaUseCase) GetCategoryView(ctx context.Context, cat domain.MediaCategory) (*CategoryViewResponse, error) {
	rawUsers, err := m.users.FindAll(ctx)
	if err != nil {
		return nil, err
	}
	users := make([]domain.PublicUser, 0, len(rawUsers))
	for _, u := range rawUsers {
		users = append(users, u.ToPublic())
	}

	items, stats, err := m.buildCategoryTree(ctx, cat, users)
	if err != nil {
		return nil, err
	}

	allItems, err := m.media.FindAll(ctx)
	if err != nil {
		return nil, err
	}
	counts := make(map[domain.MediaCategory]int, len(domain.AllCategories))
	for _, c := range domain.AllCategories {
		counts[c] = 0
	}
	for _, it := range allItems {
		if it.ParentID == nil {
			counts[it.Category]++
		}
	}

	return &CategoryViewResponse{
		Users:          users,
		Items:          items,
		Stats:          stats,
		CategoryCounts: counts,
	}, nil
}

type HubOverviewResponse struct {
	Users         []domain.PublicUser           `json:"users"`
	Categories    []domain.HubCategoryCard      `json:"categories"`
	UnwatchedPool []domain.MediaItemWithDetails `json:"unwatchedPool"`
	UserStats     []domain.HubUserStats         `json:"userStats"`
}

func (m *MediaUseCase) GetHubOverview(ctx context.Context) (*HubOverviewResponse, error) {
	rawUsers, err := m.users.FindAll(ctx)
	if err != nil {
		return nil, err
	}
	users := make([]domain.PublicUser, 0, len(rawUsers))
	for _, u := range rawUsers {
		users = append(users, u.ToPublic())
	}

	type userAcc struct {
		stats      domain.HubUserStats
		genres     map[string]bool
		scoreSum   int
		scoreCount int
	}
	accMap := make(map[string]*userAcc, len(users))
	for _, u := range users {
		accMap[u.ID] = &userAcc{
			stats:  domain.HubUserStats{UserID: u.ID},
			genres: map[string]bool{},
		}
	}

	cards := make([]domain.HubCategoryCard, 0, len(domain.AllCategories))
	unwatched := []domain.MediaItemWithDetails{}

	for _, cat := range domain.AllCategories {
		items, stats, err := m.buildCategoryTree(ctx, cat, users)
		if err != nil {
			return nil, err
		}
		var leaves []domain.MediaItemWithDetails
		for _, it := range items {
			if it.IsGroup {
				if len(it.Parts) > 0 {
					for _, u := range users {
						if agg, ok := it.SagaUserAggregates[u.ID]; ok && agg.RatedCount >= len(it.Parts) {
							accMap[u.ID].stats.SagasCompleted++
						}
					}
				}
				leaves = append(leaves, it.Parts...)
			} else {
				leaves = append(leaves, it)
			}
		}

		for _, lf := range leaves {
			for _, u := range users {
				st := lf.Statuses[u.ID]
				acc := accMap[u.ID]
				if st.Comment != nil && strings.TrimSpace(*st.Comment) != "" {
					acc.stats.CommentsCount++
				}
				if !st.Watched && st.Score == nil {
					continue
				}
				switch cat {
				case domain.CategoryMovie:
					acc.stats.MoviesWatched++
					acc.stats.TotalWatched++
				case domain.CategorySeries:
					acc.stats.SeriesWatched++
					acc.stats.TotalWatched++
				case domain.CategoryAnime:
					acc.stats.AnimeWatched++
					acc.stats.TotalWatched++
				case domain.CategoryCartoon:
					acc.stats.CartoonsWatched++
					acc.stats.TotalWatched++
				}
				for _, g := range lf.GenreList {
					if g != "" {
						acc.genres[g] = true
					}
				}
				if st.Score != nil {
					acc.scoreSum += *st.Score
					acc.scoreCount++
					if *st.Score == 11 {
						acc.stats.MasterpiecesCount++
					}
					if *st.Score <= 4 {
						acc.stats.LowScoresCount++
					}
				}
			}
		}

		var rated []domain.MediaItemWithDetails
		for _, lf := range leaves {
			if lf.AverageScore != nil {
				rated = append(rated, lf)
			} else if cat == domain.CategoryMovie {
				unwatched = append(unwatched, lf)
			}
		}
		sort.SliceStable(rated, func(i, j int) bool {
			if *rated[i].AverageScore != *rated[j].AverageScore {
				return *rated[i].AverageScore > *rated[j].AverageScore
			}
			if rated[i].RatedCount != rated[j].RatedCount {
				return rated[i].RatedCount > rated[j].RatedCount
			}
			return rated[i].HasEleven && !rated[j].HasEleven
		})
		if len(rated) > 5 {
			rated = rated[:5]
		}
		previews := make([]domain.RecentRatedPreview, 0, len(rated))
		for _, r := range rated {
			previews = append(previews, domain.RecentRatedPreview{
				ID:           r.ID,
				Title:        r.Title,
				ReleaseYear:  r.ReleaseYear,
				PosterURL:    r.PosterURL,
				PosterTheme:  r.PosterTheme,
				AverageScore: r.AverageScore,
				RatedCount:   r.RatedCount,
				HasEleven:    r.HasEleven,
			})
		}
		cards = append(cards, domain.HubCategoryCard{
			Category:       cat,
			Count:          stats.TopLevelCount,
			SagaCount:      stats.SagaCount,
			UnwatchedCount: stats.UnwatchedCount,
			RecentRated:    previews,
		})
	}

	userStats := make([]domain.HubUserStats, 0, len(users))
	for _, u := range users {
		acc := accMap[u.ID]
		acc.stats.UniqueGenresCount = len(acc.genres)
		if acc.scoreCount > 0 {
			avg := domain.RoundOneDecimal(float64(acc.scoreSum) / float64(acc.scoreCount))
			acc.stats.AverageScore = &avg
		}
		userStats = append(userStats, acc.stats)
	}

	return &HubOverviewResponse{
		Users:         users,
		Categories:    cards,
		UnwatchedPool: unwatched,
		UserStats:     userStats,
	}, nil
}

type CreateMediaInput struct {
	Category      domain.MediaCategory            `json:"category"`
	Title         string                          `json:"title"`
	OriginalTitle *string                         `json:"originalTitle"`
	ReleaseYear   *int                            `json:"releaseYear"`
	Genres        string                          `json:"genres"`
	ExternalID    *string                         `json:"externalId"`
	ExternalURL   *string                         `json:"externalUrl"`
	PosterURL     *string                         `json:"posterUrl"`
	PosterTheme    string                          `json:"posterTheme"`
	InitialScore   *int                            `json:"initialScore"`
	InitialComment *string                         `json:"initialComment"`
	AddAsSaga      bool                            `json:"addAsSaga"`
	SagaName       *string                         `json:"sagaName"`
	SagaParts      []domain.MetadataPartSuggestion `json:"sagaParts"`
}

const (
	maxSagaParts        = 30
	maxItemsPerCategory = 5000
	maxTitleRunes       = 200
	maxCommentRunes     = 500
	minReleaseYear      = 1880
	maxReleaseYear      = 2100
)

func cleanWhitespace(raw string) string {
	return strings.Join(strings.Fields(strings.TrimSpace(raw)), " ")
}

func normalizeMediaTitle(raw string) string {
	s := strings.ToLower(cleanWhitespace(raw))
	return strings.ReplaceAll(s, "ё", "е")
}

func isSameTitleAndYear(titleA string, yearA *int, titleB string, yearB *int) bool {
	if normalizeMediaTitle(titleA) != normalizeMediaTitle(titleB) {
		return false
	}
	if yearA != nil && yearB != nil {
		return *yearA == *yearB
	}
	return true
}

func (m *MediaUseCase) CreateMedia(ctx context.Context, in CreateMediaInput, actorUserID string) (string, bool, error) {
	title := cleanWhitespace(in.Title)
	if title == "" || utf8.RuneCountInString(title) > maxTitleRunes {
		return "", false, &AppError{Status: http.StatusBadRequest, Message: "Введите корректное название тайтла (от 1 до 200 символов)"}
	}
	if in.OriginalTitle != nil && utf8.RuneCountInString(strings.TrimSpace(*in.OriginalTitle)) > maxTitleRunes {
		return "", false, &AppError{Status: http.StatusBadRequest, Message: "Слишком длинное оригинальное название (макс. 200 символов)"}
	}
	if in.ReleaseYear != nil && (*in.ReleaseYear < minReleaseYear || *in.ReleaseYear > maxReleaseYear) {
		return "", false, &AppError{Status: http.StatusBadRequest, Message: "Год выхода должен быть от 1880 до 2100"}
	}
	if in.InitialScore != nil && (*in.InitialScore < 1 || *in.InitialScore > 11) {
		return "", false, &AppError{Status: http.StatusBadRequest, Message: "Оценка должна быть от 1 до 11"}
	}
	if in.InitialComment != nil && utf8.RuneCountInString(strings.TrimSpace(*in.InitialComment)) > maxCommentRunes {
		return "", false, &AppError{Status: http.StatusBadRequest, Message: "Комментарий не должен превышать 500 символов"}
	}

	cat := domain.ParseCategory(string(in.Category))
	existingInCategory, err := m.media.FindByCategory(ctx, cat)
	if err != nil {
		return "", false, err
	}
	if len(existingInCategory) >= maxItemsPerCategory {
		return "", false, &AppError{Status: http.StatusBadRequest, Message: "Достигнут лимит записей в этой категории"}
	}

	parsedGenres := domain.ParseGenres(in.Genres)
	if len(parsedGenres) > 12 {
		parsedGenres = parsedGenres[:12]
	}
	genres := strings.Join(parsedGenres, ", ")
	theme := in.PosterTheme
	if theme == "" {
		theme = "space"
	}

	if in.AddAsSaga {
		if len(in.SagaParts) < 2 {
			return "", false, &AppError{Status: http.StatusBadRequest, Message: "В саге должно быть минимум 2 части"}
		}
		if len(in.SagaParts) > maxSagaParts {
			return "", false, &AppError{Status: http.StatusBadRequest, Message: fmt.Sprintf("В одной саге может быть не более %d частей", maxSagaParts)}
		}
		if len(existingInCategory)+len(in.SagaParts)+1 > maxItemsPerCategory {
			return "", false, &AppError{Status: http.StatusBadRequest, Message: "Достигнут лимит записей в этой категории"}
		}

		sagaTitle := title
		if in.SagaName != nil && cleanWhitespace(*in.SagaName) != "" {
			sagaTitle = cleanWhitespace(*in.SagaName)
		}
		if utf8.RuneCountInString(sagaTitle) > maxTitleRunes {
			return "", false, &AppError{Status: http.StatusBadRequest, Message: "Введите корректное название саги (от 1 до 200 символов)"}
		}

		normSagaTitle := normalizeMediaTitle(sagaTitle)
		for _, ex := range existingInCategory {
			if ex.IsGroup && normalizeMediaTitle(ex.Title) == normSagaTitle {
				return "", false, &AppError{Status: http.StatusConflict, Message: fmt.Sprintf("Сага «%s» уже есть в этой категории", ex.Title)}
			}
		}

		sortedParts := append([]domain.MetadataPartSuggestion(nil), in.SagaParts...)
		sort.SliceStable(sortedParts, func(i, j int) bool {
			return sortedParts[i].PartOrder < sortedParts[j].PartOrder
		})

		type seenPart struct {
			title string
			year  *int
		}
		seenExtIDs := make(map[string]struct{}, len(sortedParts))
		seenParts := make([]seenPart, 0, len(sortedParts))

		for _, p := range sortedParts {
			cleanPartTitle := cleanWhitespace(p.Title)
			if cleanPartTitle == "" || utf8.RuneCountInString(cleanPartTitle) > maxTitleRunes {
				return "", false, &AppError{Status: http.StatusBadRequest, Message: "У каждой части саги должно быть корректное название (1–200 символов)"}
			}
			if p.ReleaseYear != nil && (*p.ReleaseYear < minReleaseYear || *p.ReleaseYear > maxReleaseYear) {
				return "", false, &AppError{Status: http.StatusBadRequest, Message: fmt.Sprintf("Некорректный год выхода у части «%s»", cleanPartTitle)}
			}
			partExtID := strings.TrimSpace(p.ExternalID)
			if partExtID != "" {
				if _, dup := seenExtIDs[partExtID]; dup {
					return "", false, &AppError{Status: http.StatusBadRequest, Message: fmt.Sprintf("В саге обнаружены повторяющиеся части: «%s»", cleanPartTitle)}
				}
				seenExtIDs[partExtID] = struct{}{}
				for _, ex := range existingInCategory {
					if ex.ExternalID != nil && *ex.ExternalID == partExtID {
						return "", false, &AppError{Status: http.StatusConflict, Message: fmt.Sprintf("«%s» уже есть в этой категории", ex.Title)}
					}
				}
			}
			for _, prev := range seenParts {
				if isSameTitleAndYear(prev.title, prev.year, cleanPartTitle, p.ReleaseYear) {
					return "", false, &AppError{Status: http.StatusBadRequest, Message: fmt.Sprintf("В саге обнаружены повторяющиеся части: «%s»", cleanPartTitle)}
				}
			}
			seenParts = append(seenParts, seenPart{title: cleanPartTitle, year: p.ReleaseYear})

			for _, ex := range existingInCategory {
				if !ex.IsGroup && isSameTitleAndYear(ex.Title, ex.ReleaseYear, cleanPartTitle, p.ReleaseYear) {
					return "", false, &AppError{Status: http.StatusConflict, Message: fmt.Sprintf("«%s» уже есть в этой категории", ex.Title)}
				}
			}
		}

		sagaID := randomID("saga")
		extID := "saga-" + sagaID
		first := sortedParts[0]
		firstURL := domain.SanitizeExternalURL(&first.ExternalURL)
		if firstURL == nil {
			firstURL = domain.SanitizeExternalURL(in.ExternalURL)
		}

		var sagaReleaseYear *int
		for _, p := range sortedParts {
			if p.ReleaseYear != nil && *p.ReleaseYear >= minReleaseYear && *p.ReleaseYear <= maxReleaseYear {
				if sagaReleaseYear == nil || *p.ReleaseYear < *sagaReleaseYear {
					v := *p.ReleaseYear
					sagaReleaseYear = &v
				}
			}
		}
		if sagaReleaseYear == nil && in.ReleaseYear != nil && *in.ReleaseYear >= minReleaseYear && *in.ReleaseYear <= maxReleaseYear {
			v := *in.ReleaseYear
			sagaReleaseYear = &v
		}

		_, err := m.media.Create(ctx, domain.MediaItem{
			ID:            sagaID,
			Category:      cat,
			Title:         sagaTitle,
			OriginalTitle: in.OriginalTitle,
			IsGroup:       true,
			ExternalID:    &extID,
			ExternalURL:   firstURL,
			PosterURL:     domain.SanitizeExternalURL(in.PosterURL),
			PosterTheme:   theme,
			ReleaseYear:   sagaReleaseYear,
			Genres:        genres,
		})
		if err != nil {
			return "", false, err
		}

		for i, p := range sortedParts {
			pID := randomID("med")
			order := i + 1
			var pExtID *string
			if strings.TrimSpace(p.ExternalID) != "" {
				v := strings.TrimSpace(p.ExternalID)
				pExtID = &v
			}
			pGenres := genres
			if len(p.Genres) > 0 {
				partGenreSlice := p.Genres
				if len(partGenreSlice) > 8 {
					partGenreSlice = partGenreSlice[:8]
				}
				pGenres = strings.Join(partGenreSlice, ", ")
			}
			_, err := m.media.Create(ctx, domain.MediaItem{
				ID:            pID,
				Category:      cat,
				Title:         cleanWhitespace(p.Title),
				OriginalTitle: p.OriginalTitle,
				ParentID:      &sagaID,
				PartOrder:     &order,
				ExternalID:    pExtID,
				ExternalURL:   domain.SanitizeExternalURL(&p.ExternalURL),
				PosterURL:     domain.SanitizeExternalURL(p.PosterURL),
				PosterTheme:   theme,
				ReleaseYear:   p.ReleaseYear,
				Genres:        pGenres,
			})
			if err != nil {
				return "", false, err
			}
			if ((in.InitialScore != nil && *in.InitialScore >= 1 && *in.InitialScore <= 11) || (in.InitialComment != nil && strings.TrimSpace(*in.InitialComment) != "")) && in.ExternalID != nil && pExtID != nil && *in.ExternalID == *pExtID {
				_ = m.media.UpsertStatus(ctx, actorUserID, pID, in.InitialScore, in.InitialComment, true)
			}
		}
		return sagaID, true, nil
	}

	if in.ExternalID != nil && strings.TrimSpace(*in.ExternalID) != "" {
		existing, err := m.media.FindByExternalID(ctx, strings.TrimSpace(*in.ExternalID), cat)
		if err != nil {
			return "", false, err
		}
		if existing != nil {
			return "", false, &AppError{Status: http.StatusConflict, Message: fmt.Sprintf("«%s» уже есть в этой категории", existing.Title)}
		}
	}

	for _, ex := range existingInCategory {
		if !ex.IsGroup && isSameTitleAndYear(ex.Title, ex.ReleaseYear, title, in.ReleaseYear) {
			return "", false, &AppError{Status: http.StatusConflict, Message: fmt.Sprintf("«%s» уже есть в этой категории", ex.Title)}
		}
	}

	id := randomID("med")
	_, err = m.media.Create(ctx, domain.MediaItem{
		ID:            id,
		Category:      cat,
		Title:         title,
		OriginalTitle: in.OriginalTitle,
		ExternalID:    in.ExternalID,
		ExternalURL:   domain.SanitizeExternalURL(in.ExternalURL),
		PosterURL:     domain.SanitizeExternalURL(in.PosterURL),
		PosterTheme:   theme,
		ReleaseYear:   in.ReleaseYear,
		Genres:        genres,
	})
	if err != nil {
		return "", false, err
	}
	if (in.InitialScore != nil && *in.InitialScore >= 1 && *in.InitialScore <= 11) || (in.InitialComment != nil && strings.TrimSpace(*in.InitialComment) != "") {
		_ = m.media.UpsertStatus(ctx, actorUserID, id, in.InitialScore, in.InitialComment, true)
	}
	return id, false, nil
}

func (m *MediaUseCase) SetScore(ctx context.Context, mediaID, targetUserID string, score *int, comment *string, updateComment bool) error {
	item, err := m.media.FindByID(ctx, mediaID)
	if err != nil {
		return err
	}
	if item == nil {
		return &AppError{Status: http.StatusNotFound, Message: "Тайтл не найден"}
	}
	if item.IsGroup {
		return &AppError{Status: http.StatusBadRequest, Message: "Оценка выставляется отдельным частям саги"}
	}
	u, err := m.users.FindByID(ctx, targetUserID)
	if err != nil {
		return err
	}
	if u == nil {
		return &AppError{Status: http.StatusNotFound, Message: "Участник не найден"}
	}
	if score != nil && (*score < 1 || *score > 11) {
		return &AppError{Status: http.StatusBadRequest, Message: "Оценка должна быть от 1 до 11"}
	}
	if updateComment && comment != nil && utf8.RuneCountInString(strings.TrimSpace(*comment)) > maxCommentRunes {
		return &AppError{Status: http.StatusBadRequest, Message: "Комментарий не должен превышать 500 символов"}
	}
	return m.media.UpsertStatus(ctx, targetUserID, mediaID, score, comment, updateComment)
}

func (m *MediaUseCase) DeleteMedia(ctx context.Context, mediaID string) error {
	ok, err := m.media.DeleteByID(ctx, mediaID)
	if err != nil {
		return err
	}
	if !ok {
		return &AppError{Status: http.StatusNotFound, Message: "Тайтл не найден"}
	}
	return nil
}

func (m *MediaUseCase) LookupMetadata(ctx context.Context, q string, cat domain.MediaCategory) ([]domain.MetadataLookupResult, bool, error) {
	return m.metadata.Lookup(ctx, q, cat)
}

func (m *MediaUseCase) LookupSequels(ctx context.Context, in domain.SequelsLookupInput) (domain.SequelsLookupResult, error) {
	return m.metadata.LookupSequels(ctx, in)
}
