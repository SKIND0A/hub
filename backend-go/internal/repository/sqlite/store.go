package sqlite

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/SKIND0A/content_hub/backend-go/internal/domain"
	"golang.org/x/crypto/bcrypt"
	_ "modernc.org/sqlite"
)

func timeNowMs() int64 {
	return time.Now().UnixMilli()
}

var backupFileRe = regexp.MustCompile(`^kinohub-backup-\d{8}-\d{6}(?:-[a-z0-9]+)?\.db$`)

const maxBackupsToKeep = 20

type Store struct {
	db        *sql.DB
	dbPath    string
	backupDir string
	backupMu  sync.Mutex
}

func Open(databaseURL string, defaultSeedPassword string) (*Store, error) {
	path := strings.TrimSpace(databaseURL)
	if path == "" {
		path = "./data/sqlite.db"
	}
	path = strings.TrimPrefix(path, "file:")
	absPath, err := filepath.Abs(path)
	if err != nil {
		absPath = path
	}
	if err := os.MkdirAll(filepath.Dir(absPath), 0o755); err != nil {
		return nil, err
	}

	backupDir := strings.TrimSpace(os.Getenv("BACKUP_DIR"))
	if backupDir == "" {
		backupDir = filepath.Join(filepath.Dir(absPath), "backups")
	} else if absBackup, err := filepath.Abs(backupDir); err == nil {
		backupDir = absBackup
	}

	dsn := absPath + "?_pragma=foreign_keys(1)&_pragma=busy_timeout(10000)&_pragma=journal_mode(WAL)&_pragma=synchronous(FULL)&_pragma=wal_autocheckpoint(100)"
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}

	// Single serialized SQLite connection prevents SQLITE_BUSY write lock failures under concurrent requests
	db.SetMaxOpenConns(1)
	db.SetMaxIdleConns(1)
	db.SetConnMaxLifetime(0)

	if err := db.Ping(); err != nil {
		_ = db.Close()
		return nil, err
	}

	pragmas := []string{
		`PRAGMA foreign_keys = ON`,
		`PRAGMA busy_timeout = 10000`,
		`PRAGMA journal_mode = WAL`,
		`PRAGMA synchronous = FULL`,
		`PRAGMA wal_autocheckpoint = 100`,
	}
	for _, p := range pragmas {
		if _, err := db.Exec(p); err != nil {
			_ = db.Close()
			return nil, err
		}
	}

	store := &Store{
		db:        db,
		dbPath:    absPath,
		backupDir: backupDir,
	}
	if err := store.migrate(); err != nil {
		_ = db.Close()
		return nil, err
	}
	if err := store.seedIfEmpty(defaultSeedPassword); err != nil {
		_ = db.Close()
		return nil, err
	}
	store.Checkpoint(context.Background(), true)
	return store, nil
}

func (s *Store) Checkpoint(ctx context.Context, truncate bool) {
	if s.db == nil {
		return
	}
	mode := "PASSIVE"
	if truncate {
		mode = "TRUNCATE"
	}
	_, _ = s.db.ExecContext(ctx, "PRAGMA wal_checkpoint("+mode+")")
}

func (s *Store) Close() error {
	s.Checkpoint(context.Background(), true)
	return s.db.Close()
}

func (s *Store) CreateSnapshot(ctx context.Context) (string, error) {
	s.Checkpoint(ctx, false)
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

func (s *Store) ResolveBackupPath(name string) (string, bool) {
	if !backupFileRe.MatchString(name) {
		return "", false
	}
	baseAbs, err := filepath.Abs(s.backupDir)
	if err != nil {
		return "", false
	}
	resolved := filepath.Join(baseAbs, name)
	if !strings.HasPrefix(resolved, baseAbs+string(os.PathSeparator)) {
		return "", false
	}
	return resolved, true
}

func (s *Store) ListBackups() ([]domain.DatabaseBackupInfo, error) {
	baseAbs, err := filepath.Abs(s.backupDir)
	if err != nil {
		return nil, err
	}
	entries, err := os.ReadDir(baseAbs)
	if err != nil {
		if os.IsNotExist(err) {
			return []domain.DatabaseBackupInfo{}, nil
		}
		return nil, err
	}
	out := make([]domain.DatabaseBackupInfo, 0, len(entries))
	for _, entry := range entries {
		if entry.IsDir() || !backupFileRe.MatchString(entry.Name()) {
			continue
		}
		info, err := entry.Info()
		if err != nil {
			continue
		}
		out = append(out, domain.DatabaseBackupInfo{
			Name:      entry.Name(),
			SizeBytes: info.Size(),
			CreatedAt: info.ModTime().UTC().Format(time.RFC3339),
		})
	}
	sort.Slice(out, func(i, j int) bool {
		return out[i].CreatedAt > out[j].CreatedAt
	})
	return out, nil
}

func (s *Store) pruneOldBackups(maxKeep int) {
	backups, err := s.ListBackups()
	if err != nil || len(backups) <= maxKeep {
		return
	}
	for _, old := range backups[maxKeep:] {
		if target, ok := s.ResolveBackupPath(old.Name); ok {
			_ = os.Remove(target)
		}
	}
}

func (s *Store) CreateBackup(ctx context.Context, tag string) (*domain.DatabaseBackupInfo, error) {
	s.backupMu.Lock()
	defer s.backupMu.Unlock()

	baseAbs, err := filepath.Abs(s.backupDir)
	if err != nil {
		return nil, err
	}
	if err := os.MkdirAll(baseAbs, 0o755); err != nil {
		return nil, err
	}

	s.Checkpoint(ctx, false)

	suffix := "manual"
	if tag == "auto" {
		suffix = "auto"
	}
	stamp := time.Now().Format("20060102-150405")
	filename := fmt.Sprintf("kinohub-backup-%s-%s.db", stamp, suffix)
	finalPath := filepath.Join(baseAbs, filename)
	if _, err := os.Stat(finalPath); err == nil {
		buf := make([]byte, 2)
		_, _ = rand.Read(buf)
		filename = fmt.Sprintf("kinohub-backup-%s-%s%s.db", stamp, suffix, hex.EncodeToString(buf))
		finalPath = filepath.Join(baseAbs, filename)
	}

	tmpBuf := make([]byte, 3)
	_, _ = rand.Read(tmpBuf)
	tmpPath := finalPath + ".tmp-" + hex.EncodeToString(tmpBuf)
	escaped := strings.ReplaceAll(tmpPath, "'", "''")
	if _, err := s.db.ExecContext(ctx, "VACUUM INTO '"+escaped+"'"); err != nil {
		_ = os.Remove(tmpPath)
		return nil, err
	}
	if err := os.Rename(tmpPath, finalPath); err != nil {
		_ = os.Remove(tmpPath)
		return nil, err
	}

	s.pruneOldBackups(maxBackupsToKeep)
	info, err := os.Stat(finalPath)
	if err != nil {
		return nil, err
	}
	return &domain.DatabaseBackupInfo{
		Name:      filename,
		SizeBytes: info.Size(),
		CreatedAt: info.ModTime().UTC().Format(time.RFC3339),
	}, nil
}

func (s *Store) DeleteBackup(name string) (bool, error) {
	target, ok := s.ResolveBackupPath(name)
	if !ok {
		return false, nil
	}
	if err := os.Remove(target); err != nil {
		if os.IsNotExist(err) {
			return false, nil
		}
		return false, err
	}
	return true, nil
}

func (s *Store) StartAutoBackup(ctx context.Context, interval time.Duration) {
	if interval < time.Minute {
		interval = 6 * time.Hour
	}
	go func() {
		select {
		case <-time.After(5 * time.Second):
			backups, err := s.ListBackups()
			needInitial := err == nil && len(backups) == 0
			if err == nil && len(backups) > 0 {
				if latest, parseErr := time.Parse(time.RFC3339, backups[0].CreatedAt); parseErr == nil {
					if time.Since(latest) >= interval {
						needInitial = true
					}
				}
			}
			if needInitial {
				if created, bErr := s.CreateBackup(ctx, "auto"); bErr != nil {
					log.Printf("[Backup] initial auto-backup failed: %v", bErr)
				} else {
					log.Printf("[Backup] created auto-backup %s (%d bytes)", created.Name, created.SizeBytes)
				}
			}
		case <-ctx.Done():
			return
		}

		ticker := time.NewTicker(interval)
		defer ticker.Stop()
		for {
			select {
			case <-ticker.C:
				if created, err := s.CreateBackup(ctx, "auto"); err != nil {
					log.Printf("[Backup] scheduled auto-backup failed: %v", err)
				} else {
					log.Printf("[Backup] created scheduled backup %s (%d bytes)", created.Name, created.SizeBytes)
				}
			case <-ctx.Done():
				return
			}
		}
	}()
}

func (s *Store) migrate() error {
	schema := `
	CREATE TABLE IF NOT EXISTS app_meta (
		key TEXT PRIMARY KEY,
		value TEXT NOT NULL
	);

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
	s.Checkpoint(ctx, false)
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
		s.Checkpoint(ctx, false)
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
	if n > 0 {
		s.Checkpoint(ctx, false)
	}
	return n > 0, nil
}

func (s *Store) DeleteByID(ctx context.Context, id string) (bool, error) {
	res, err := s.db.ExecContext(ctx, `DELETE FROM users WHERE id = ?`, id)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	if n > 0 {
		s.Checkpoint(ctx, false)
	}
	return n > 0, nil
}

// --- MediaRepository wrapper ---

type MediaStore struct {
	store *Store
	db    *sql.DB
}

func (s *Store) Media() *MediaStore {
	return &MediaStore{store: s, db: s.db}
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
	m.store.Checkpoint(ctx, false)
	return m.FindByID(ctx, item.ID)
}

func (m *MediaStore) DeleteByID(ctx context.Context, id string) (bool, error) {
	res, err := m.db.ExecContext(ctx, `DELETE FROM media_items WHERE id = ?`, id)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	if n > 0 {
		m.store.Checkpoint(ctx, false)
	}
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
		if err == nil {
			m.store.Checkpoint(ctx, false)
		}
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
	if err == nil {
		m.store.Checkpoint(ctx, false)
	}
	return err
}
