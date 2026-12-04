package sqlite

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/SKIND0A/content_hub/backend-go/internal/domain"
	"golang.org/x/crypto/bcrypt"
	_ "modernc.org/sqlite"
)

func timeNowMs() int64 {
	return time.Now().UnixMilli()
}

type Store struct {
	db *sql.DB
}

func Open(databaseURL string, defaultSeedPassword string) (*Store, error) {
	path := strings.TrimSpace(databaseURL)
	if path == "" {
		path = "./data/sqlite.db"
	}
	path = strings.TrimPrefix(path, "file:")
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, err
	}

	db, err := sql.Open("sqlite", path+"?_pragma=foreign_keys(1)&_pragma=journal_mode(WAL)")
	if err != nil {
		return nil, err
	}

	store := &Store{db: db}
	if err := store.migrate(); err != nil {
		_ = db.Close()
		return nil, err
	}
	if err := store.seedIfEmpty(defaultSeedPassword); err != nil {
		_ = db.Close()
		return nil, err
	}
	return store, nil
}

func (s *Store) Close() error {
	return s.db.Close()
}

func (s *Store) CreateSnapshot(ctx context.Context) (string, error) {
	buf := make([]byte, 4)
	_, _ = rand.Read(buf)
	tempPath := filepath.Join(os.TempDir(), "kinohub-sqlite-"+hex.EncodeToString(buf)+".db")
	escaped := strings.ReplaceAll(tempPath, "'", "''")
	if _, err := s.db.ExecContext(ctx, "VACUUM INTO '"+escaped+"'"); err != nil {
		_ = os.Remove(tempPath)
		return "", err
	}
	return tempPath, nil
}

func (s *Store) migrate() error {
	schema := `
	CREATE TABLE IF NOT EXISTS users (
		id TEXT PRIMARY KEY,
		username TEXT NOT NULL UNIQUE,
		display_name TEXT NOT NULL,
		password_hash TEXT NOT NULL,
		icon_type TEXT NOT NULL,
		accent_color TEXT NOT NULL,
		name_color TEXT,
		avatar_url TEXT,
		avatar_data BLOB,
		avatar_mime TEXT,
		created_at TEXT NOT NULL DEFAULT (datetime('now'))
	);

	CREATE TABLE IF NOT EXISTS media_items (
		id TEXT PRIMARY KEY,
		category TEXT NOT NULL,
		title TEXT NOT NULL,
		original_title TEXT,
		is_group INTEGER NOT NULL DEFAULT 0,
		parent_id TEXT REFERENCES media_items(id) ON DELETE CASCADE,
		part_order INTEGER,
		external_id TEXT,
		external_url TEXT,
		poster_url TEXT,
		poster_theme TEXT NOT NULL DEFAULT 'space',
		release_year INTEGER,
		genres TEXT NOT NULL DEFAULT '',
		created_at TEXT NOT NULL DEFAULT (datetime('now'))
	);

	CREATE INDEX IF NOT EXISTS idx_media_items_category ON media_items(category);
	CREATE INDEX IF NOT EXISTS idx_media_items_parent ON media_items(parent_id);

	CREATE TABLE IF NOT EXISTS user_statuses (
		id TEXT PRIMARY KEY,
		user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
		media_item_id TEXT NOT NULL REFERENCES media_items(id) ON DELETE CASCADE,
		score INTEGER,
		watched INTEGER NOT NULL DEFAULT 0,
		comment TEXT,
		updated_at TEXT NOT NULL DEFAULT (datetime('now')),
		UNIQUE(user_id, media_item_id)
	);

	CREATE TABLE IF NOT EXISTS metadata_cache (
		cache_key TEXT PRIMARY KEY,
		payload_json TEXT NOT NULL,
		source TEXT NOT NULL,
		expires_at INTEGER NOT NULL,
		created_at TEXT NOT NULL DEFAULT (datetime('now'))
	);

	CREATE INDEX IF NOT EXISTS idx_metadata_cache_expires ON metadata_cache(expires_at);`
	if _, err := s.db.Exec(schema); err != nil {
		return err
	}
	if userRows, err := s.db.Query(`PRAGMA table_info(users)`); err == nil {
		cols := map[string]bool{}
		for userRows.Next() {
			var cid int
			var name, colType string
			var notNull, pk int
			var dflt sql.NullString
			if scanErr := userRows.Scan(&cid, &name, &colType, &notNull, &dflt, &pk); scanErr == nil {
				cols[name] = true
			}
		}
		_ = userRows.Close()
		if !cols["name_color"] {
			_, _ = s.db.Exec(`ALTER TABLE users ADD COLUMN name_color TEXT`)
		}
		if !cols["avatar_url"] {
			_, _ = s.db.Exec(`ALTER TABLE users ADD COLUMN avatar_url TEXT`)
		}
		if !cols["avatar_data"] {
			_, _ = s.db.Exec(`ALTER TABLE users ADD COLUMN avatar_data BLOB`)
		}
		if !cols["avatar_mime"] {
			_, _ = s.db.Exec(`ALTER TABLE users ADD COLUMN avatar_mime TEXT`)
		}
	}
	rows, err := s.db.Query(`PRAGMA table_info(user_statuses)`)
	if err == nil {
		hasComment := false
		for rows.Next() {
			var cid int
			var name, colType string
			var notNull, pk int
			var dflt sql.NullString
			if scanErr := rows.Scan(&cid, &name, &colType, &notNull, &dflt, &pk); scanErr == nil && name == "comment" {
				hasComment = true
			}
		}
		_ = rows.Close()
		if !hasComment {
			_, _ = s.db.Exec(`ALTER TABLE user_statuses ADD COLUMN comment TEXT`)
		}
	}
	return nil
}

func (s *Store) GetMetadataCache(ctx context.Context, key string) ([]byte, string, bool) {
	var payload, source string
	var expiresAt int64
	err := s.db.QueryRowContext(
		ctx,
		`SELECT payload_json, source, expires_at FROM metadata_cache WHERE cache_key = ?`,
		key,
	).Scan(&payload, &source, &expiresAt)
	if err != nil {
		return nil, "", false
	}
	if expiresAt <= timeNowMs() {
		_, _ = s.db.ExecContext(ctx, `DELETE FROM metadata_cache WHERE cache_key = ?`, key)
		return nil, "", false
	}
	return []byte(payload), source, true
}

func (s *Store) SetMetadataCache(ctx context.Context, key string, payload []byte, source string, ttlMs int64) {
	expiresAt := timeNowMs() + ttlMs
	_, _ = s.db.ExecContext(
		ctx,
		`INSERT INTO metadata_cache (cache_key, payload_json, source, expires_at, created_at)
		 VALUES (?, ?, ?, ?, datetime('now'))
		 ON CONFLICT(cache_key) DO UPDATE SET
		   payload_json = excluded.payload_json,
		   source = excluded.source,
		   expires_at = excluded.expires_at,
		   created_at = datetime('now')`,
		key, string(payload), source, expiresAt,
	)
}

func (s *Store) seedIfEmpty(defaultPass string) error {
	var count int
	if err := s.db.QueryRow(`SELECT COUNT(*) FROM users`).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}
	if strings.TrimSpace(defaultPass) == "" {
		defaultPass = "1234"
	}
	hashBytes, err := bcrypt.GenerateFromPassword([]byte(defaultPass), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	hash := string(hashBytes)

	_, err = s.db.Exec(
		`INSERT INTO users (id, username, display_name, password_hash, icon_type, accent_color) VALUES (?, ?, ?, ?, ?, ?)`,
		"usr_serega", "serega", "Сережа", hash, "green_check_box", "#22C55E",
	)
	return err
}

// --- UserRepository ---

func (s *Store) FindAll(ctx context.Context) ([]domain.User, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id, username, display_name, password_hash, icon_type, accent_color, name_color, avatar_url, created_at FROM users ORDER BY rowid ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []domain.User
	for rows.Next() {
		var u domain.User
		var nameColor, avatarURL sql.NullString
		if err := rows.Scan(&u.ID, &u.Username, &u.DisplayName, &u.PasswordHash, &u.IconType, &u.AccentColor, &nameColor, &avatarURL, &u.CreatedAt); err != nil {
			return nil, err
		}
		if nameColor.Valid {
			v := nameColor.String
			u.NameColor = &v
		}
		if avatarURL.Valid {
			v := avatarURL.String
			u.AvatarURL = &v
		}
		out = append(out, u)
	}
	return out, rows.Err()
}

func (s *Store) FindByID(ctx context.Context, id string) (*domain.User, error) {
	var u domain.User
	var nameColor, avatarURL sql.NullString
	err := s.db.QueryRowContext(ctx, `SELECT id, username, display_name, password_hash, icon_type, accent_color, name_color, avatar_url, created_at FROM users WHERE id = ?`, id).
		Scan(&u.ID, &u.Username, &u.DisplayName, &u.PasswordHash, &u.IconType, &u.AccentColor, &nameColor, &avatarURL, &u.CreatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if nameColor.Valid {
		v := nameColor.String
		u.NameColor = &v
	}
	if avatarURL.Valid {
		v := avatarURL.String
		u.AvatarURL = &v
	}
	return &u, nil
}

func (s *Store) FindByUsername(ctx context.Context, username string) (*domain.User, error) {
	var u domain.User
	var nameColor, avatarURL sql.NullString
	err := s.db.QueryRowContext(ctx, `SELECT id, username, display_name, password_hash, icon_type, accent_color, name_color, avatar_url, created_at FROM users WHERE lower(username) = lower(?)`, username).
		Scan(&u.ID, &u.Username, &u.DisplayName, &u.PasswordHash, &u.IconType, &u.AccentColor, &nameColor, &avatarURL, &u.CreatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if nameColor.Valid {
		v := nameColor.String
		u.NameColor = &v
	}
	if avatarURL.Valid {
		v := avatarURL.String
		u.AvatarURL = &v
	}
	return &u, nil
}

func (s *Store) Create(ctx context.Context, u domain.User) (*domain.User, error) {
	_, err := s.db.ExecContext(ctx,
		`INSERT INTO users (id, username, display_name, password_hash, icon_type, accent_color, name_color) VALUES (?, ?, ?, ?, ?, ?, ?)`,
		u.ID, u.Username, u.DisplayName, u.PasswordHash, u.IconType, u.AccentColor, u.NameColor,
	)
	if err != nil {
		return nil, err
	}
	return s.FindByID(ctx, u.ID)
}

func (s *Store) UpdateProfile(ctx context.Context, id string, patch domain.UserProfilePatch) (*domain.User, error) {
	var clauses []string
	var args []any

	if patch.DisplayName != nil {
		clauses = append(clauses, "display_name = ?")
		args = append(args, *patch.DisplayName)
	}
	if patch.IconType != nil {
		clauses = append(clauses, "icon_type = ?")
		args = append(args, *patch.IconType)
	}
	if patch.AccentColor != nil {
		clauses = append(clauses, "accent_color = ?")
		args = append(args, *patch.AccentColor)
	}
	if patch.SetNameColor {
		clauses = append(clauses, "name_color = ?")
		args = append(args, patch.NameColor)
	}
	if patch.SetAvatar {
		clauses = append(clauses, "avatar_url = ?", "avatar_data = ?", "avatar_mime = ?")
		args = append(args, patch.AvatarURL, patch.AvatarData, patch.AvatarMime)
	}
	if len(clauses) > 0 {
		args = append(args, id)
		query := "UPDATE users SET " + strings.Join(clauses, ", ") + " WHERE id = ?"
		if _, err := s.db.ExecContext(ctx, query, args...); err != nil {
			return nil, err
		}
	}
	return s.FindByID(ctx, id)
}

func (s *Store) FindAvatarByID(ctx context.Context, id string) ([]byte, string, error) {
	var data []byte
	var mime sql.NullString
	err := s.db.QueryRowContext(ctx, `SELECT avatar_data, avatar_mime FROM users WHERE id = ?`, id).Scan(&data, &mime)
	if err == sql.ErrNoRows {
		return nil, "", nil
	}
	if err != nil {
		return nil, "", err
	}
	if len(data) == 0 || !mime.Valid {
		return nil, "", nil
	}
	return data, mime.String, nil
}

func (s *Store) UpdatePassword(ctx context.Context, id, passwordHash string) (bool, error) {
	res, err := s.db.ExecContext(ctx, `UPDATE users SET password_hash = ? WHERE id = ?`, passwordHash, id)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n > 0, nil
}

func (s *Store) DeleteByID(ctx context.Context, id string) (bool, error) {
	res, err := s.db.ExecContext(ctx, `DELETE FROM users WHERE id = ?`, id)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n > 0, nil
}

// --- MediaRepository wrapper ---

type MediaStore struct {
	db *sql.DB
}

func (s *Store) Media() *MediaStore {
	return &MediaStore{db: s.db}
}

func scanMediaRow(scanner interface{ Scan(...any) error }) (domain.MediaItem, error) {
	var (
		m                                            domain.MediaItem
		cat                                          string
		orig, parentID, extID, extURL, posterURL     sql.NullString
		partOrder, releaseYear                       sql.NullInt64
		isGroup                                      int
	)
	err := scanner.Scan(
		&m.ID, &cat, &m.Title, &orig, &isGroup, &parentID, &partOrder,
		&extID, &extURL, &posterURL, &m.PosterTheme, &releaseYear, &m.Genres, &m.CreatedAt,
	)
	if err != nil {
		return m, err
	}
	m.Category = domain.MediaCategory(cat)
	m.IsGroup = isGroup == 1
	if orig.Valid {
		m.OriginalTitle = &orig.String
	}
	if parentID.Valid {
		m.ParentID = &parentID.String
	}
	if partOrder.Valid {
		v := int(partOrder.Int64)
		m.PartOrder = &v
	}
	if extID.Valid {
		m.ExternalID = &extID.String
	}
	if extURL.Valid {
		m.ExternalURL = &extURL.String
	}
	if posterURL.Valid {
		m.PosterURL = &posterURL.String
	}
	if releaseYear.Valid {
		v := int(releaseYear.Int64)
		m.ReleaseYear = &v
	}
	return m, nil
}

const mediaSelectCols = `id, category, title, original_title, is_group, parent_id, part_order, external_id, external_url, poster_url, poster_theme, release_year, genres, created_at`

func (m *MediaStore) FindAll(ctx context.Context) ([]domain.MediaItem, error) {
	rows, err := m.db.QueryContext(ctx, `SELECT `+mediaSelectCols+` FROM media_items ORDER BY rowid ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.MediaItem
	for rows.Next() {
		item, err := scanMediaRow(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, item)
	}
	return out, rows.Err()
}

func (m *MediaStore) FindByCategory(ctx context.Context, cat domain.MediaCategory) ([]domain.MediaItem, error) {
	rows, err := m.db.QueryContext(ctx, `SELECT `+mediaSelectCols+` FROM media_items WHERE category = ? ORDER BY rowid ASC`, string(cat))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.MediaItem
	for rows.Next() {
		item, err := scanMediaRow(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, item)
	}
	return out, rows.Err()
}

func (m *MediaStore) FindByID(ctx context.Context, id string) (*domain.MediaItem, error) {
	item, err := scanMediaRow(m.db.QueryRowContext(ctx, `SELECT `+mediaSelectCols+` FROM media_items WHERE id = ?`, id))
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &item, nil
}

func (m *MediaStore) FindByExternalID(ctx context.Context, extID string, cat domain.MediaCategory) (*domain.MediaItem, error) {
	item, err := scanMediaRow(m.db.QueryRowContext(ctx, `SELECT `+mediaSelectCols+` FROM media_items WHERE external_id = ? AND category = ?`, extID, string(cat)))
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &item, nil
}

func (m *MediaStore) Create(ctx context.Context, item domain.MediaItem) (*domain.MediaItem, error) {
	isGroup := 0
	if item.IsGroup {
		isGroup = 1
	}
	theme := item.PosterTheme
	if theme == "" {
		theme = "space"
	}
	_, err := m.db.ExecContext(ctx,
		`INSERT INTO media_items (id, category, title, original_title, is_group, parent_id, part_order, external_id, external_url, poster_url, poster_theme, release_year, genres)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		item.ID, string(item.Category), item.Title, item.OriginalTitle, isGroup, item.ParentID, item.PartOrder,
		item.ExternalID, item.ExternalURL, item.PosterURL, theme, item.ReleaseYear, item.Genres,
	)
	if err != nil {
		return nil, err
	}
	return m.FindByID(ctx, item.ID)
}

func (m *MediaStore) DeleteByID(ctx context.Context, id string) (bool, error) {
	res, err := m.db.ExecContext(ctx, `DELETE FROM media_items WHERE id = ?`, id)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n > 0, nil
}

func (m *MediaStore) FindAllStatuses(ctx context.Context) ([]domain.UserStatus, error) {
	rows, err := m.db.QueryContext(ctx, `SELECT id, user_id, media_item_id, score, watched, comment, updated_at FROM user_statuses`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.UserStatus
	for rows.Next() {
		var st domain.UserStatus
		var score sql.NullInt64
		var watched int
		var comment sql.NullString
		if err := rows.Scan(&st.ID, &st.UserID, &st.MediaItemID, &score, &watched, &comment, &st.UpdatedAt); err != nil {
			return nil, err
		}
		if score.Valid {
			v := int(score.Int64)
			st.Score = &v
		}
		if comment.Valid && strings.TrimSpace(comment.String) != "" {
			v := comment.String
			st.Comment = &v
		}
		st.Watched = watched == 1
		out = append(out, st)
	}
	return out, rows.Err()
}

func (m *MediaStore) UpsertStatus(ctx context.Context, userID, mediaItemID string, score *int, comment *string, updateComment bool) error {
	watched := 0
	if score != nil {
		watched = 1
	}
	buf := make([]byte, 8)
	_, _ = rand.Read(buf)
	id := "st_" + hex.EncodeToString(buf)

	if !updateComment {
		_, err := m.db.ExecContext(ctx, `
			INSERT INTO user_statuses (id, user_id, media_item_id, score, watched, updated_at)
			VALUES (?, ?, ?, ?, ?, datetime('now'))
			ON CONFLICT(user_id, media_item_id) DO UPDATE SET
				score = excluded.score,
				watched = excluded.watched,
				updated_at = datetime('now')
		`, id, userID, mediaItemID, score, watched)
		return err
	}

	var cleanComment any = nil
	if comment != nil && strings.TrimSpace(*comment) != "" {
		cleanComment = strings.TrimSpace(*comment)
	}
	_, err := m.db.ExecContext(ctx, `
		INSERT INTO user_statuses (id, user_id, media_item_id, score, watched, comment, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
		ON CONFLICT(user_id, media_item_id) DO UPDATE SET
			score = excluded.score,
			watched = excluded.watched,
			comment = excluded.comment,
			updated_at = datetime('now')
	`, id, userID, mediaItemID, score, watched, cleanComment)
	return err
}
