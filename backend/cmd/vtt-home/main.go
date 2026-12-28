// Command vtt-home runs the vtt-home server. "vtt-home admin" sets the admin
// account instead.
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"vtt-home/internal/auth"
	"vtt-home/internal/campaign"
	"vtt-home/internal/config"
	"vtt-home/internal/db"
	"vtt-home/internal/httpx"
	"vtt-home/internal/images"
	"vtt-home/internal/realtime"
	"vtt-home/internal/web"
)

func main() {
	if err := run(); err != nil {
		slog.Error("vtt-home stopped", "err", err)
		os.Exit(1)
	}
}

func run() error {
	command := strings.Join(os.Args[1:], " ")
	if command != "" && command != "admin" {
		return fmt.Errorf("unknown command %q", command)
	}
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	pool, err := db.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()
	if err := db.Migrate(ctx, pool); err != nil {
		return err
	}
	if command == "admin" {
		stop() // Ctrl+C ends the prompt right away.
		return setAdmin(context.WithoutCancel(ctx), pool)
	}
	files, err := images.OpenStore(filepath.Join(cfg.DataDir, "files"))
	if err != nil {
		return err
	}

	authentication := auth.New(pool)
	mux := http.NewServeMux()
	authentication.Register(mux)
	campaign.New(pool, realtime.NewHub(), files, authentication, cfg.MaxUploadBytes).Register(mux)
	mux.Handle("GET /files/{campaignId}/{name}", files)
	mux.Handle("GET /", web.Handler())

	server := &http.Server{
		Addr:              cfg.Addr,
		Handler:           httpx.SecurityHeaders(http.NewCrossOriginProtection().Handler(mux)),
		ReadHeaderTimeout: 10 * time.Second,
	}
	return serve(ctx, server)
}

// serve runs the server until ctx is cancelled, then shuts it down gracefully.
func serve(ctx context.Context, server *http.Server) error {
	failed := make(chan error, 1)
	go func() {
		slog.Info("vtt-home is listening", "addr", server.Addr)
		failed <- server.ListenAndServe()
	}()
	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	shutdownCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
	defer cancel()
	if err := server.Shutdown(shutdownCtx); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}
