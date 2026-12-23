// Package auth protects the game master view with the optional instance
// password.
package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"net/http"
	"strconv"
	"strings"
	"time"

	"vtt-home/internal/httpx"
)

const (
	cookieName       = "vtt_session"
	sessionLength    = 30 * 24 * time.Hour
	failedLoginDelay = 500 * time.Millisecond
)

type Auth struct {
	password string
	// loginSlot lets only one password be checked at a time. Otherwise many
	// guesses sent in parallel would share one delay.
	loginSlot chan struct{}
}

// New creates the authentication. An empty password leaves the game master
// view open.
func New(password string) *Auth {
	return &Auth{password: password, loginSlot: make(chan struct{}, 1)}
}

func (a *Auth) Required() bool {
	return a.password != ""
}

func (a *Auth) Authenticated(r *http.Request) bool {
	if !a.Required() {
		return true
	}
	cookie, err := r.Cookie(cookieName)
	return err == nil && a.validSession(cookie.Value, time.Now())
}

// RequireGM rejects requests that are not authenticated.
func (a *Auth) RequireGM(next http.Handler) http.Handler {
	return httpx.HandlerFunc(func(w http.ResponseWriter, r *http.Request) error {
		if !a.Authenticated(r) {
			return httpx.ErrUnauthorized
		}
		next.ServeHTTP(w, r)
		return nil
	})
}

func (a *Auth) Register(mux *http.ServeMux) {
	mux.Handle("GET /api/auth", httpx.HandlerFunc(a.status))
	mux.Handle("POST /api/auth/login", httpx.HandlerFunc(a.login))
	mux.Handle("POST /api/auth/logout", httpx.HandlerFunc(a.logout))
}

func (a *Auth) status(w http.ResponseWriter, r *http.Request) error {
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{
		"required":      a.Required(),
		"authenticated": a.Authenticated(r),
	})
	return nil
}

func (a *Auth) login(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		Password string `json:"password"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	select {
	case a.loginSlot <- struct{}{}:
		defer func() { <-a.loginSlot }()
	case <-r.Context().Done():
		return nil // The client gave up waiting.
	}
	if !a.matches(body.Password) {
		time.Sleep(failedLoginDelay)
		return httpx.ErrWrongPassword
	}
	expires := time.Now().Add(sessionLength)
	http.SetCookie(w, newCookie(r, a.newSession(expires), int(sessionLength.Seconds())))
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (a *Auth) logout(w http.ResponseWriter, r *http.Request) error {
	http.SetCookie(w, newCookie(r, "", -1))
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (a *Auth) matches(password string) bool {
	given := sha256.Sum256([]byte(password))
	wanted := sha256.Sum256([]byte(a.password))
	return subtle.ConstantTimeCompare(given[:], wanted[:]) == 1
}

// A session is "<expiry in unix seconds>.<signature>". The signature is keyed
// with the password, so changing the password ends every session.
func (a *Auth) newSession(expires time.Time) string {
	expiry := strconv.FormatInt(expires.Unix(), 10)
	return expiry + "." + a.sign(expiry)
}

func (a *Auth) validSession(session string, now time.Time) bool {
	expiry, signature, ok := strings.Cut(session, ".")
	if !ok {
		return false
	}
	expiresAt, err := strconv.ParseInt(expiry, 10, 64)
	if err != nil || now.Unix() >= expiresAt {
		return false
	}
	return hmac.Equal([]byte(signature), []byte(a.sign(expiry)))
}

func (a *Auth) sign(expiry string) string {
	mac := hmac.New(sha256.New, []byte(a.password))
	mac.Write([]byte("vtt-home session " + expiry))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func newCookie(r *http.Request, value string, maxAge int) *http.Cookie {
	return &http.Cookie{
		Name:     cookieName,
		Value:    value,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https",
	}
}
