// Package httpx holds the HTTP helpers shared by all handlers: JSON bodies,
// error codes and security headers.
package httpx

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
)

// Error is sent to the client as a code, which the frontend translates
// (see ADR-004).
type Error struct {
	Status int
	Code   string
}

func (e *Error) Error() string { return e.Code }

// Codes lists every error code, so a test can check that each one is translated.
var Codes []string

func newError(status int, code string) *Error {
	Codes = append(Codes, code)
	return &Error{Status: status, Code: code}
}

var (
	ErrBadRequest       = newError(http.StatusBadRequest, "bad_request")
	ErrUnauthorized     = newError(http.StatusUnauthorized, "unauthorized")
	ErrWrongLogin       = newError(http.StatusUnauthorized, "wrong_login")
	ErrTooManyAttempts  = newError(http.StatusTooManyRequests, "too_many_attempts")
	ErrNotFound         = newError(http.StatusNotFound, "not_found")
	ErrInvalidName      = newError(http.StatusUnprocessableEntity, "invalid_name")
	ErrInvalidValue     = newError(http.StatusUnprocessableEntity, "invalid_value")
	ErrNumberTaken      = newError(http.StatusConflict, "number_taken")
	ErrFileTooLarge     = newError(http.StatusRequestEntityTooLarge, "file_too_large")
	ErrUnsupportedImage = newError(http.StatusUnsupportedMediaType, "unsupported_image")
	ErrImageTooLarge    = newError(http.StatusUnprocessableEntity, "image_too_large")
	ErrImageUnreadable  = newError(http.StatusUnprocessableEntity, "image_unreadable")
	ErrInvalidURL       = newError(http.StatusUnprocessableEntity, "invalid_url")
	ErrPrivateURL       = newError(http.StatusUnprocessableEntity, "private_url")
	ErrURLIsPage        = newError(http.StatusUnprocessableEntity, "url_is_page")
	ErrDownloadFailed   = newError(http.StatusUnprocessableEntity, "download_failed")
	ErrInternal         = newError(http.StatusInternalServerError, "internal")
)

// HandlerFunc is a handler that returns its error instead of writing it.
type HandlerFunc func(w http.ResponseWriter, r *http.Request) error

func (fn HandlerFunc) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	err := fn(w, r)
	if err == nil {
		return
	}
	var apiErr *Error
	if !errors.As(err, &apiErr) {
		slog.Error("request failed", "route", r.Pattern, "err", err)
		apiErr = ErrInternal
	}
	WriteJSON(w, apiErr.Status, map[string]string{"error": apiErr.Code})
}

func WriteJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		slog.Warn("writing response failed", "err", err)
	}
}

const maxJSONBytes = 64 << 10

func DecodeJSON(w http.ResponseWriter, r *http.Request, target any) error {
	r.Body = http.MaxBytesReader(w, r.Body, maxJSONBytes)
	if err := json.NewDecoder(r.Body).Decode(target); err != nil {
		return ErrBadRequest
	}
	return nil
}

func SecurityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		header := w.Header()
		header.Set("X-Content-Type-Options", "nosniff")
		header.Set("X-Frame-Options", "DENY")
		header.Set("Referrer-Policy", "no-referrer")
		next.ServeHTTP(w, r)
	})
}
