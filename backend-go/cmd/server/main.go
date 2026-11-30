package main

import (
	"log"
	"net/http"
	"os"
	"time"

	httpdelivery "github.com/SKIND0A/content_hub/backend-go/internal/delivery/http"
	"github.com/SKIND0A/content_hub/backend-go/internal/infrastructure/auth"
	"github.com/SKIND0A/content_hub/backend-go/internal/infrastructure/kinopoisk"
	"github.com/SKIND0A/content_hub/backend-go/internal/repository/sqlite"
	"github.com/SKIND0A/content_hub/backend-go/internal/usecase"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "3000"
	}

	store, err := sqlite.Open(
		os.Getenv("DATABASE_URL"),
		os.Getenv("DEFAULT_SEED_PASSWORD"),
	)
	if err != nil {
		log.Fatalf("failed to open sqlite database: %v", err)
	}
	defer store.Close()

	hasher := auth.NewBcryptHasher(10)
	tokens := auth.NewJWTService(os.Getenv("JWT_SECRET"), 30*24*time.Hour)
	kpClient := kinopoisk.NewClient(os.Getenv("KINOPOISK_API_KEY"), store)

	authUC := usecase.NewAuthUseCase(store, hasher, tokens, os.Getenv("INVITE_CODE"))
	mediaUC := usecase.NewMediaUseCase(store.Media(), store, kpClient)

	staticDir := os.Getenv("STATIC_DIR")
	if staticDir == "" {
		staticDir = "./dist"
	}
	handler := httpdelivery.NewHandler(authUC, mediaUC, staticDir, store.CreateSnapshot)

	srv := &http.Server{
		Addr:              "0.0.0.0:" + port,
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
	}

	log.Printf("Кинохаб Go backend listening on http://0.0.0.0:%s", port)
	if err := srv.ListenAndServe(); err != nil {
		log.Fatalf("server stopped: %v", err)
	}
}
