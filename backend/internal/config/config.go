// Package config reads the server settings from environment variables.
package config

import (
	"errors"
	"fmt"
	"log/slog"
	"os"
	"strconv"
)

type Config struct {
	Addr           string
	DatabaseURL    string
	DataDir        string
	MaxUploadBytes int64
}

func Load() (Config, error) {
	if os.Getenv("VTT_PASSWORD") != "" {
		slog.Warn("VTT_PASSWORD is no longer used, create the admin account with `just admin`")
	}
	maxUploadMB, err := positiveIntEnv("VTT_MAX_UPLOAD_MB", 50)
	if err != nil {
		return Config{}, err
	}
	cfg := Config{
		Addr:           stringEnv("VTT_ADDR", ":8080"),
		DatabaseURL:    os.Getenv("VTT_DATABASE_URL"),
		DataDir:        stringEnv("VTT_DATA_DIR", "/data"),
		MaxUploadBytes: int64(maxUploadMB) << 20,
	}
	if cfg.DatabaseURL == "" {
		return Config{}, errors.New("VTT_DATABASE_URL is required")
	}
	return cfg, nil
}

func stringEnv(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

func positiveIntEnv(name string, fallback int) (int, error) {
	value := os.Getenv(name)
	if value == "" {
		return fallback, nil
	}
	n, err := strconv.Atoi(value)
	if err != nil || n <= 0 {
		return 0, fmt.Errorf("%s must be a positive number", name)
	}
	return n, nil
}
