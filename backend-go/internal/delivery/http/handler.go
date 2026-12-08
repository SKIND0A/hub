package httpdelivery

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/SKIND0A/content_hub/backend-go/internal/domain"
	"github.com/SKIND0A/content_hub/backend-go/internal/usecase"
)

const sessionCookieName = "kinohub_session"

type ctxKey string

const currentUserKey ctxKey = "currentUser"

const maxMediaBodyBytes = 128 << 10 // 128 KB max for adding a single title or saga

type rateLimiter struct {
	mu          sync.Mutex
	hits        map[string][]time.Time
	maxRequests int
	window      time.Duration
	lastCleanup time.Time
}

func newRateLimiter(maxRequests int, window time.Duration) *rateLimiter {
	return &rateLimiter{
		hits:        make(map[string][]time.Time),
		maxRequests: maxRequests,
		window:      window,
		lastCleanup: time.Now(),
	}
}

func (rl *rateLimiter) allow(key string) (bool, int) {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	now := time.Now()
	cutoff := now.Add(-rl.window)

	if now.Sub(rl.lastCleanup) > rl.window && len(rl.hits) > 200 {
		for k, times := range rl.hits {
			filtered := times[:0]
			for _, t := range times {
				if t.After(cutoff) {
					filtered = append(filtered, t)
				}
			}
			if len(filtered) == 0 {
				delete(rl.hits, k)
			} else {
				rl.hits[k] = filtered
			}
		}
		rl.lastCleanup = now
	}

	existing := rl.hits[key]
	recent := make([]time.Time, 0, len(existing)+1)
	for _, t := range existing {
		if t.After(cutoff) {
			recent = append(recent, t)
		}
	}

	if len(recent) >= rl.maxRequests {
		retryAfter := int(time.Until(recent[0].Add(rl.window)).Seconds()) + 1
		if retryAfter < 1 {
			retryAfter = 1
		}
		rl.hits[key] = recent
		return false, retryAfter
	}

	recent = append(recent, now)
	rl.hits[key] = recent
	return true, 0
}

func clientRateKey(r *http.Request) string {
	if actor, ok := r.Context().Value(currentUserKey).(*domain.PublicUser); ok && actor != nil && actor.ID != "" {
		return "u:" + actor.ID
	}
	if xff := strings.TrimSpace(r.Header.Get("X-Forwarded-For")); xff != "" {
		if first := strings.TrimSpace(strings.Split(xff, ",")[0]); first != "" {
			return "ip:" + first
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err == nil && host != "" {
		return "ip:" + host
	}
	return "ip:" + r.RemoteAddr
}

func withRateLimit(rl *rateLimiter, msg string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ok, retryAfter := rl.allow(clientRateKey(r))
		if !ok {
			w.Header().Set("Retry-After", strconv.Itoa(retryAfter))
			writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": msg})
			return
		}
		next.ServeHTTP(w, r)
	})
}

type DatabaseBackupService interface {
	CreateSnapshot(ctx context.Context) (string, error)
	ListBackups() ([]domain.DatabaseBackupInfo, error)
	CreateBackup(ctx context.Context, tag string) (*domain.DatabaseBackupInfo, error)
	ResolveBackupPath(name string) (string, bool)
	DeleteBackup(name string) (bool, error)
}

type Handler struct {
	auth      *usecase.AuthUseCase
	media     *usecase.MediaUseCase
	staticDir string
	backups   DatabaseBackupService
}

func NewHandler(
	auth *usecase.AuthUseCase,
	media *usecase.MediaUseCase,
	staticDir string,
	backups DatabaseBackupService,
) http.Handler {
	h := &Handler{auth: auth, media: media, staticDir: staticDir, backups: backups}
	mux := http.NewServeMux()

	loginRL := newRateLimiter(10, time.Minute)
	createMediaRL := newRateLimiter(15, time.Minute)
	mutationRL := newRateLimiter(60, time.Minute)

	loginLimitMsg := "Слишком много попыток входа. Подождите минуту и попробуйте снова."
	createLimitMsg := "Слишком много добавлений за минуту. Подождите немного и попробуйте снова."
	mutationLimitMsg := "Слишком много запросов. Подождите немного и попробуйте снова."

	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
	})
	mux.Handle("GET /api/users", h.requireAuth(http.HandlerFunc(h.handleUsers)))
	mux.HandleFunc("GET /api/users/{id}/avatar", h.handleUserAvatar)
	mux.Handle("PUT /api/profile", h.requireAuth(withRateLimit(mutationRL, mutationLimitMsg, http.HandlerFunc(h.handleUpdateProfile))))
	mux.HandleFunc("GET /api/auth/me", h.handleMe)
	mux.Handle("POST /api/auth/login", withRateLimit(loginRL, loginLimitMsg, http.HandlerFunc(h.handleLogin)))
	mux.HandleFunc("POST /api/auth/logout", h.handleLogout)

	mux.Handle("POST /api/admin/users", h.requireAuth(withRateLimit(mutationRL, mutationLimitMsg, http.HandlerFunc(h.handleAdminCreateUser))))
	mux.Handle("PUT /api/admin/users/{id}/password", h.requireAuth(withRateLimit(mutationRL, mutationLimitMsg, http.HandlerFunc(h.handleAdminSetPassword))))
	mux.Handle("DELETE /api/admin/users/{id}", h.requireAuth(withRateLimit(mutationRL, mutationLimitMsg, http.HandlerFunc(h.handleAdminDeleteUser))))
	mux.Handle("GET /api/admin/database/download", h.requireAuth(http.HandlerFunc(h.handleAdminDownloadDatabase)))
	mux.Handle("GET /api/admin/database/backups", h.requireAuth(http.HandlerFunc(h.handleAdminListBackups)))
	mux.Handle("POST /api/admin/database/backups", h.requireAuth(withRateLimit(mutationRL, mutationLimitMsg, http.HandlerFunc(h.handleAdminCreateBackup))))
	mux.Handle("GET /api/admin/database/backups/{name}", h.requireAuth(http.HandlerFunc(h.handleAdminDownloadBackup)))
	mux.Handle("DELETE /api/admin/database/backups/{name}", h.requireAuth(withRateLimit(mutationRL, mutationLimitMsg, http.HandlerFunc(h.handleAdminDeleteBackup))))

	mux.Handle("GET /api/hub", h.requireAuth(http.HandlerFunc(h.handleHub)))
	mux.Handle("GET /api/media", h.requireAuth(http.HandlerFunc(h.handleListMedia)))
	mux.Handle("POST /api/media", h.requireAuth(withRateLimit(createMediaRL, createLimitMsg, http.HandlerFunc(h.handleCreateMedia))))
	mux.Handle("PUT /api/media/{id}/score", h.requireAuth(withRateLimit(mutationRL, mutationLimitMsg, http.HandlerFunc(h.handleSetScore))))
	mux.Handle("DELETE /api/media/{id}", h.requireAuth(withRateLimit(mutationRL, mutationLimitMsg, http.HandlerFunc(h.handleDeleteMedia))))
	mux.Handle("GET /api/metadata/lookup", h.requireAuth(http.HandlerFunc(h.handleLookup)))
	mux.Handle("GET /api/metadata/sequels", h.requireAuth(http.HandlerFunc(h.handleSequels)))
	mux.Handle("GET /api/kinopoisk", h.requireAuth(http.HandlerFunc(h.handleLookup)))

	if staticDir != "" {
		mux.HandleFunc("/", h.serveSPA)
	}
	return mux
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, err error) {
	var appErr *usecase.AppError
	if errors.As(err, &appErr) {
		writeJSON(w, appErr.Status, map[string]string{"error": appErr.Message})
		return
	}
	writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Внутренняя ошибка сервера"})
}

func setSessionCookie(w http.ResponseWriter, token string) {
	w.Header().Add("Set-Cookie", sessionCookieName+"="+url.QueryEscape(token)+"; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=2592000")
}

func clearSessionCookie(w http.ResponseWriter) {
	w.Header().Add("Set-Cookie", sessionCookieName+"=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0")
}

func extractToken(r *http.Request) string {
	if auth := r.Header.Get("Authorization"); strings.HasPrefix(auth, "Bearer ") {
		if tok := strings.TrimSpace(strings.TrimPrefix(auth, "Bearer ")); tok != "" {
			return tok
		}
	}
	if cookie, err := r.Cookie(sessionCookieName); err == nil {
		if decoded, err := url.QueryUnescape(cookie.Value); err == nil && strings.TrimSpace(decoded) != "" {
			return strings.TrimSpace(decoded)
		}
	}
	return ""
}

func verifyCSRF(r *http.Request) bool {
	if strings.HasPrefix(r.Header.Get("Authorization"), "Bearer ") {
		return true
	}
	if r.Header.Get("X-Requested-With") == "XMLHttpRequest" {
		return true
	}
	origin := r.Header.Get("Origin")
	host := r.Header.Get("X-Forwarded-Host")
	if host == "" {
		host = r.Host
	}
	if origin != "" && host != "" {
		if u, err := url.Parse(origin); err == nil {
			return u.Host == host
		}
	}
	return false
}

func (h *Handler) requireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost || r.Method == http.MethodPut || r.Method == http.MethodPatch || r.Method == http.MethodDelete {
			if !verifyCSRF(r) {
				writeJSON(w, http.StatusForbidden, map[string]string{"error": "Запрос отклонён проверкой безопасности"})
				return
			}
		}
		tok := extractToken(r)
		if tok == "" {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Требуется авторизация"})
			return
		}
		user, err := h.auth.GetSessionUser(r.Context(), tok)
		if err != nil || user == nil {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Сессия истекла, войдите снова"})
			return
		}
		ctx := context.WithValue(r.Context(), currentUserKey, user)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func (h *Handler) handleUsers(w http.ResponseWriter, r *http.Request) {
	users, err := h.auth.ListPublicUsers(r.Context())
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"users": users})
}

func (h *Handler) handleMe(w http.ResponseWriter, r *http.Request) {
	tok := extractToken(r)
	if tok == "" {
		writeJSON(w, http.StatusOK, map[string]any{"user": nil})
		return
	}
	user, err := h.auth.GetSessionUser(r.Context(), tok)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"user": user})
}

func (h *Handler) handleLogin(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректный JSON"})
		return
	}
	user, token, err := h.auth.Login(r.Context(), body.Username, body.Password)
	if err != nil {
		writeError(w, err)
		return
	}
	setSessionCookie(w, token)
	writeJSON(w, http.StatusOK, map[string]any{"user": user, "token": token})
}

func (h *Handler) handleLogout(w http.ResponseWriter, _ *http.Request) {
	clearSessionCookie(w)
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) handleUpdateProfile(w http.ResponseWriter, r *http.Request) {
	actor := r.Context().Value(currentUserKey).(*domain.PublicUser)
	var raw map[string]json.RawMessage
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<20)).Decode(&raw); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректный JSON"})
		return
	}
	var in usecase.UpdateProfileInput
	if v, ok := raw["displayName"]; ok && string(v) != "null" {
		var s string
		if err := json.Unmarshal(v, &s); err == nil {
			in.DisplayName = &s
		}
	}
	if v, ok := raw["iconType"]; ok && string(v) != "null" {
		var s string
		if err := json.Unmarshal(v, &s); err == nil {
			in.IconType = &s
		}
	}
	if v, ok := raw["accentColor"]; ok && string(v) != "null" {
		var s string
		if err := json.Unmarshal(v, &s); err == nil {
			in.AccentColor = &s
		}
	}
	if v, ok := raw["nameColor"]; ok {
		in.HasNameColor = true
		if string(v) != "null" {
			var s string
			if err := json.Unmarshal(v, &s); err == nil {
				in.NameColor = &s
			}
		}
	}
	if v, ok := raw["avatarBase64"]; ok && string(v) != "null" {
		var s string
		if err := json.Unmarshal(v, &s); err == nil {
			in.AvatarBase64 = &s
		}
	}
	if v, ok := raw["removeAvatar"]; ok {
		var b bool
		if err := json.Unmarshal(v, &b); err == nil {
			in.RemoveAvatar = b
		}
	}

	updated, err := h.auth.UpdateMyProfile(r.Context(), actor, in)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"user": updated})
}

func (h *Handler) handleUserAvatar(w http.ResponseWriter, r *http.Request) {
	data, mime, err := h.auth.GetUserAvatar(r.Context(), r.PathValue("id"))
	if err != nil || len(data) == 0 || mime == "" {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", mime)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(data)
}

func (h *Handler) handleAdminCreateUser(w http.ResponseWriter, r *http.Request) {
	actor := r.Context().Value(currentUserKey).(*domain.PublicUser)
	var body usecase.AdminCreateUserInput
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректный JSON"})
		return
	}
	created, err := h.auth.CreateUserByAdmin(r.Context(), actor, body)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"user": created})
}

func (h *Handler) handleAdminSetPassword(w http.ResponseWriter, r *http.Request) {
	actor := r.Context().Value(currentUserKey).(*domain.PublicUser)
	var body struct {
		Password string `json:"password"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректный JSON"})
		return
	}
	if err := h.auth.SetPasswordByAdmin(r.Context(), actor, r.PathValue("id"), body.Password); err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) handleAdminDeleteUser(w http.ResponseWriter, r *http.Request) {
	actor := r.Context().Value(currentUserKey).(*domain.PublicUser)
	if err := h.auth.DeleteUserByAdmin(r.Context(), actor, r.PathValue("id")); err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) handleHub(w http.ResponseWriter, r *http.Request) {
	res, err := h.media.GetHubOverview(r.Context())
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (h *Handler) handleListMedia(w http.ResponseWriter, r *http.Request) {
	cat := domain.ParseCategory(r.URL.Query().Get("category"))
	res, err := h.media.GetCategoryView(r.Context(), cat)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (h *Handler) handleCreateMedia(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(currentUserKey).(*domain.PublicUser)
	rawBody, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxMediaBodyBytes))
	if err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			writeJSON(w, http.StatusRequestEntityTooLarge, map[string]string{"error": "Слишком большой запрос на добавление тайтла"})
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректные данные тайтла"})
		return
	}
	trimmed := bytes.TrimSpace(rawBody)
	if len(trimmed) == 0 || trimmed[0] != '{' {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "За один запрос можно добавить только один тайтл или одну сагу"})
		return
	}
	var body usecase.CreateMediaInput
	if err := json.Unmarshal(trimmed, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректные данные тайтла"})
		return
	}
	id, isSaga, err := h.media.CreateMedia(r.Context(), body, user.ID)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"createdId": id, "isSaga": isSaga})
}

func (h *Handler) handleSetScore(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(currentUserKey).(*domain.PublicUser)
	var rawMap map[string]json.RawMessage
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&rawMap); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Некорректный JSON"})
		return
	}
	var targetUserID string
	if raw, ok := rawMap["userId"]; ok {
		_ = json.Unmarshal(raw, &targetUserID)
	}
	if strings.TrimSpace(targetUserID) == "" {
		targetUserID = user.ID
	}
	var score *int
	if raw, ok := rawMap["score"]; ok {
		_ = json.Unmarshal(raw, &score)
	}
	var comment *string
	_, hasComment := rawMap["comment"]
	if hasComment {
		_ = json.Unmarshal(rawMap["comment"], &comment)
	}
	if err := h.media.SetScore(r.Context(), r.PathValue("id"), targetUserID, score, comment, hasComment); err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) handleDeleteMedia(w http.ResponseWriter, r *http.Request) {
	if err := h.media.DeleteMedia(r.Context(), r.PathValue("id")); err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) handleLookup(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	cat := domain.ParseCategory(r.URL.Query().Get("category"))
	results, apiConfigured, err := h.media.LookupMetadata(r.Context(), q, cat)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"results":       results,
		"apiConfigured": apiConfigured,
	})
}

func (h *Handler) handleSequels(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	externalID := strings.TrimSpace(q.Get("externalId"))
	if externalID == "" {
		writeJSON(w, http.StatusOK, domain.SequelsLookupResult{SagaParts: []domain.MetadataPartSuggestion{}})
		return
	}
	title := strings.TrimSpace(q.Get("title"))
	if title == "" {
		title = "Кинопоиск #" + externalID
	}
	var origTitle *string
	if v := strings.TrimSpace(q.Get("originalTitle")); v != "" {
		origTitle = &v
	}
	var releaseYear *int
	if y, err := strconv.Atoi(strings.TrimSpace(q.Get("releaseYear"))); err == nil && y >= 1880 && y <= 2100 {
		releaseYear = &y
	}
	var posterURL *string
	if v := strings.TrimSpace(q.Get("posterUrl")); v != "" {
		posterURL = &v
	}
	var genres []string
	if rawG := q.Get("genres"); rawG != "" {
		for _, g := range strings.Split(rawG, ",") {
			if clean := strings.TrimSpace(g); clean != "" && len(genres) < 6 {
				genres = append(genres, clean)
			}
		}
	}
	isSeries := q.Get("isSeries") == "1" || q.Get("isSeries") == "true"

	res, err := h.media.LookupSequels(r.Context(), domain.SequelsLookupInput{
		ExternalID:    externalID,
		Title:         title,
		OriginalTitle: origTitle,
		ReleaseYear:   releaseYear,
		PosterURL:     posterURL,
		Genres:        genres,
		IsSeries:      isSeries,
	})
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func isAdminActor(r *http.Request) bool {
	actor, ok := r.Context().Value(currentUserKey).(*domain.PublicUser)
	return ok && actor != nil && strings.ToLower(actor.Username) == "serega"
}

func (h *Handler) handleAdminDownloadDatabase(w http.ResponseWriter, r *http.Request) {
	if !isAdminActor(r) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Доступно только администратору клуба (@serega)"})
		return
	}
	if h.backups == nil {
		writeJSON(w, http.StatusNotImplemented, map[string]string{"error": "Экспорт базы данных не настроен"})
		return
	}
	snapshotPath, err := h.backups.CreateSnapshot(r.Context())
	if err != nil {
		writeError(w, err)
		return
	}
	defer os.Remove(snapshotPath)

	w.Header().Set("Content-Type", "application/x-sqlite3")
	w.Header().Set("Content-Disposition", `attachment; filename="sqlite.db"`)
	http.ServeFile(w, r, snapshotPath)
}

func (h *Handler) handleAdminListBackups(w http.ResponseWriter, r *http.Request) {
	if !isAdminActor(r) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Доступно только администратору клуба (@serega)"})
		return
	}
	if h.backups == nil {
		writeJSON(w, http.StatusOK, map[string]any{"backups": []domain.DatabaseBackupInfo{}})
		return
	}
	backups, err := h.backups.ListBackups()
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"backups": backups})
}

func (h *Handler) handleAdminCreateBackup(w http.ResponseWriter, r *http.Request) {
	if !isAdminActor(r) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Доступно только администратору клуба (@serega)"})
		return
	}
	if h.backups == nil {
		writeJSON(w, http.StatusNotImplemented, map[string]string{"error": "Резервное копирование не настроено"})
		return
	}
	created, err := h.backups.CreateBackup(r.Context(), "manual")
	if err != nil {
		writeError(w, err)
		return
	}
	backups, _ := h.backups.ListBackups()
	writeJSON(w, http.StatusCreated, map[string]any{"backup": created, "backups": backups})
}

func (h *Handler) handleAdminDownloadBackup(w http.ResponseWriter, r *http.Request) {
	if !isAdminActor(r) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Доступно только администратору клуба (@serega)"})
		return
	}
	if h.backups == nil {
		writeJSON(w, http.StatusNotImplemented, map[string]string{"error": "Резервное копирование не настроено"})
		return
	}
	name := r.PathValue("name")
	filePath, ok := h.backups.ResolveBackupPath(name)
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Бэкап не найден"})
		return
	}
	if _, err := os.Stat(filePath); err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Бэкап не найден"})
		return
	}
	w.Header().Set("Content-Type", "application/x-sqlite3")
	w.Header().Set("Content-Disposition", `attachment; filename="`+name+`"`)
	http.ServeFile(w, r, filePath)
}

func (h *Handler) handleAdminDeleteBackup(w http.ResponseWriter, r *http.Request) {
	if !isAdminActor(r) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Доступно только администратору клуба (@serega)"})
		return
	}
	if h.backups == nil {
		writeJSON(w, http.StatusNotImplemented, map[string]string{"error": "Резервное копирование не настроено"})
		return
	}
	deleted, err := h.backups.DeleteBackup(r.PathValue("name"))
	if err != nil {
		writeError(w, err)
		return
	}
	if !deleted {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Бэкап не найден"})
		return
	}
	backups, _ := h.backups.ListBackups()
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "backups": backups})
}

func (h *Handler) serveSPA(w http.ResponseWriter, r *http.Request) {
	baseAbs, err := filepath.Abs(h.staticDir)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	reqPath := filepath.Clean("/" + r.URL.Path)
	candidate := filepath.Join(baseAbs, strings.TrimPrefix(reqPath, "/"))
	if strings.HasPrefix(candidate, baseAbs+string(os.PathSeparator)) {
		if info, err := os.Stat(candidate); err == nil && !info.IsDir() {
			http.ServeFile(w, r, candidate)
			return
		}
	}
	http.ServeFile(w, r, filepath.Join(baseAbs, "index.html"))
}
