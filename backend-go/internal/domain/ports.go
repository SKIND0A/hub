package domain

import "context"

type AuthTokenPayload struct {
	UserID   string
	Username string
}

type UserProfilePatch struct {
	DisplayName   *string
	IconType      *string
	AccentColor   *string
	SetNameColor  bool
	NameColor     *string
	SetAvatar     bool
	AvatarURL     *string
	AvatarData    []byte
	AvatarMime    *string
}

type UserRepository interface {
	FindAll(ctx context.Context) ([]User, error)
	FindByID(ctx context.Context, id string) (*User, error)
	FindByUsername(ctx context.Context, username string) (*User, error)
	Create(ctx context.Context, u User) (*User, error)
	UpdateProfile(ctx context.Context, id string, patch UserProfilePatch) (*User, error)
	FindAvatarByID(ctx context.Context, id string) ([]byte, string, error)
	UpdatePassword(ctx context.Context, id, passwordHash string) (bool, error)
	DeleteByID(ctx context.Context, id string) (bool, error)
}

type MediaRepository interface {
	FindAll(ctx context.Context) ([]MediaItem, error)
	FindByCategory(ctx context.Context, category MediaCategory) ([]MediaItem, error)
	FindByID(ctx context.Context, id string) (*MediaItem, error)
	FindByExternalID(ctx context.Context, externalID string, category MediaCategory) (*MediaItem, error)
	Create(ctx context.Context, item MediaItem) (*MediaItem, error)
	DeleteByID(ctx context.Context, id string) (bool, error)
	FindAllStatuses(ctx context.Context) ([]UserStatus, error)
	UpsertStatus(ctx context.Context, userID, mediaItemID string, score *int, comment *string, updateComment bool) error
}

type PasswordHasher interface {
	Hash(plain string) (string, error)
	Compare(plain, hash string) bool
}

type TokenService interface {
	Sign(payload AuthTokenPayload) (string, error)
	Verify(token string) (*AuthTokenPayload, error)
}

type MetadataCache interface {
	GetMetadataCache(ctx context.Context, key string) ([]byte, string, bool)
	SetMetadataCache(ctx context.Context, key string, payload []byte, source string, ttlMs int64)
}

type SequelsLookupInput struct {
	ExternalID    string
	Title         string
	OriginalTitle *string
	ReleaseYear   *int
	PosterURL     *string
	Genres        []string
	IsSeries      bool
}

type SequelsLookupResult struct {
	SagaName  *string                  `json:"sagaName"`
	SagaParts []MetadataPartSuggestion `json:"sagaParts"`
}

type MetadataProvider interface {
	Lookup(ctx context.Context, query string, category MediaCategory) ([]MetadataLookupResult, bool, error)
	LookupSequels(ctx context.Context, input SequelsLookupInput) (SequelsLookupResult, error)
}
