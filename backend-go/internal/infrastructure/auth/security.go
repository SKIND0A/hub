package auth

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"strings"
	"time"

	"github.com/SKIND0A/content_hub/backend-go/internal/domain"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

type BcryptHasher struct {
	cost int
}

func NewBcryptHasher(cost int) *BcryptHasher {
	if cost < bcrypt.MinCost || cost > bcrypt.MaxCost {
		cost = bcrypt.DefaultCost
	}
	return &BcryptHasher{cost: cost}
}

func (h *BcryptHasher) Hash(plain string) (string, error) {
	bytes, err := bcrypt.GenerateFromPassword([]byte(plain), h.cost)
	return string(bytes), err
}

func (h *BcryptHasher) Compare(plain, hash string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(plain)) == nil
}

type JWTService struct {
	secret []byte
	ttl    time.Duration
}

type jwtClaims struct {
	Username string `json:"username"`
	jwt.RegisteredClaims
}

func NewJWTService(secretFromEnv string, ttl time.Duration) *JWTService {
	clean := strings.TrimSpace(secretFromEnv)
	if len(clean) < 16 {
		buf := make([]byte, 32)
		_, _ = rand.Read(buf)
		clean = hex.EncodeToString(buf)
	}
	if ttl <= 0 {
		ttl = 30 * 24 * time.Hour
	}
	return &JWTService{
		secret: []byte(clean),
		ttl:    ttl,
	}
}

func (s *JWTService) Sign(payload domain.AuthTokenPayload) (string, error) {
	now := time.Now()
	claims := jwtClaims{
		Username: payload.Username,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   payload.UserID,
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(s.ttl)),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(s.secret)
}

func (s *JWTService) Verify(raw string) (*domain.AuthTokenPayload, error) {
	parsed, err := jwt.ParseWithClaims(raw, &jwtClaims{}, func(t *jwt.Token) (any, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, errors.New("unexpected signing method")
		}
		return s.secret, nil
	})
	if err != nil || !parsed.Valid {
		return nil, errors.New("invalid token")
	}
	claims, ok := parsed.Claims.(*jwtClaims)
	if !ok || claims.Subject == "" || claims.Username == "" {
		return nil, errors.New("invalid claims")
	}
	return &domain.AuthTokenPayload{
		UserID:   claims.Subject,
		Username: claims.Username,
	}, nil
}
