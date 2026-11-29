# Stage 1: Build Frontend SPA
FROM node:22-alpine AS frontend-builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci || npm install
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
RUN npm run build

# Stage 2: Build Go Clean Architecture Backend (pure Go SQLite, zero CGO)
FROM golang:1.23-alpine AS backend-builder
WORKDIR /src/backend-go
COPY backend-go/go.mod ./
RUN go mod tidy && go mod download
COPY backend-go ./
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/kinohub-server ./cmd/server

# Stage 3: Minimal Self-Hosted Runtime Image
FROM alpine:3.21
RUN apk add --no-cache ca-certificates tzdata
WORKDIR /app

COPY --from=backend-builder /out/kinohub-server /app/kinohub-server
COPY --from=frontend-builder /app/dist /app/dist

RUN mkdir -p /app/data /app/data/posters
ENV PORT=3000 \
    STATIC_DIR=/app/dist \
    DATABASE_URL=file:/app/data/sqlite.db

EXPOSE 3000
VOLUME ["/app/data"]

ENTRYPOINT ["/app/kinohub-server"]
