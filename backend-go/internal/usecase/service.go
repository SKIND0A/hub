package usecase

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"net/http"
	"regexp"
	"sort"
	"strings"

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
)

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
	Username    string `json:"username"`
	DisplayName string `json:"displayName"`
	Password    string `json:"password"`
	IconType    string `json:"iconType"`
	AccentColor string `json:"accentColor"`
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
	if !hexColorRe.MatchString(in.AccentColor) {
		return nil, &AppError{Status: http.StatusBadRequest, Message: "Некорректный формат HEX-цвета"}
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
		AccentColor:  in.AccentColor,
	})
	if err != nil {
		return nil, err
	}
	pub := created.ToPublic()
	return &pub, nil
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
				leaves = append(leaves, it.Parts...)
			} else {
				leaves = append(leaves, it)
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
			return *rated[i].AverageScore > *rated[j].AverageScore
		})
		if len(rated) > 4 {
			rated = rated[:4]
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

	return &HubOverviewResponse{
		Users:         users,
		Categories:    cards,
		UnwatchedPool: unwatched,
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

func (m *MediaUseCase) CreateMedia(ctx context.Context, in CreateMediaInput, actorUserID string) (string, bool, error) {
	title := strings.TrimSpace(in.Title)
	if title == "" {
		return "", false, &AppError{Status: http.StatusBadRequest, Message: "Введите название тайтла"}
	}
	cat := domain.ParseCategory(string(in.Category))
	genres := strings.Join(domain.ParseGenres(in.Genres), ", ")
	theme := in.PosterTheme
	if theme == "" {
		theme = "space"
	}

	if in.AddAsSaga && len(in.SagaParts) > 1 {
		sagaID := randomID("saga")
		sagaTitle := title
		if in.SagaName != nil && strings.TrimSpace(*in.SagaName) != "" {
			sagaTitle = strings.TrimSpace(*in.SagaName)
		}
		extID := "saga-" + sagaID
		first := in.SagaParts[0]
		firstURL := domain.SanitizeExternalURL(&first.ExternalURL)
		if firstURL == nil {
			firstURL = domain.SanitizeExternalURL(in.ExternalURL)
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
			ReleaseYear:   first.ReleaseYear,
			Genres:        genres,
		})
		if err != nil {
			return "", false, err
		}

		for _, p := range in.SagaParts {
			pID := randomID("med")
			order := p.PartOrder
			var pExtID *string
			if strings.TrimSpace(p.ExternalID) != "" {
				v := strings.TrimSpace(p.ExternalID)
				pExtID = &v
			}
			pGenres := genres
			if len(p.Genres) > 0 {
				pGenres = strings.Join(p.Genres, ", ")
			}
			_, err := m.media.Create(ctx, domain.MediaItem{
				ID:            pID,
				Category:      cat,
				Title:         strings.TrimSpace(p.Title),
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

	id := randomID("med")
	_, err := m.media.Create(ctx, domain.MediaItem{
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
