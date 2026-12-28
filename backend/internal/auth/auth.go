// Package auth protects the game master view with the admin account (see
// ADR-007). Hashing, sessions and the rate limit come from libraries.
package auth

import (
	"context"
	"crypto/subtle"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"net/netip"
	"time"

	"github.com/alexedwards/argon2id"
	"github.com/alexedwards/scs/pgxstore"
	"github.com/alexedwards/scs/v2"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/httprate"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"vtt-home/internal/httpx"
)

const (
	sessionLength   = 30 * 24 * time.Hour
	loginsPerMinute = 10
	// signedIn is the session value that is set after a login.
	signedIn = "signedIn"
)

type Auth struct {
	db *pgxpool.Pool
	// The cookie differs with and without HTTPS, see sessionsFor.
	httpSessions  *scs.SessionManager
	httpsSessions *scs.SessionManager
	// loginSlot lets only one password be checked at a time, because each check
	// takes 64 MiB of memory.
	loginSlot chan struct{}
}

func New(db *pgxpool.Pool) *Auth {
	store := pgxstore.New(db)
	return &Auth{
		db:            db,
		httpSessions:  newSessions(store, "vtt_session", false),
		httpsSessions: newSessions(store, "__Host-vtt_session", true),
		loginSlot:     make(chan struct{}, 1),
	}
}

// newSessions leaves IdleTimeout unset: the library would save the session after
// every request, and one that is still running could bring back an ended session.
func newSessions(store scs.Store, cookieName string, secure bool) *scs.SessionManager {
	sessions := scs.New()
	sessions.Store = store
	sessions.HashTokenInStore = true
	sessions.Lifetime = sessionLength
	sessions.Cookie.Name = cookieName
	sessions.Cookie.Secure = secure
	return sessions
}

// sessionsFor picks the cookie. Browsers accept the prefix __Host- only over
// HTTPS, and then nobody else can set or read that cookie. At home, without
// HTTPS, it has to be a plain one.
func (a *Auth) sessionsFor(r *http.Request) *scs.SessionManager {
	if r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https" {
		return a.httpsSessions
	}
	return a.httpSessions
}

// Authenticated tells whether the request belongs to a signed-in admin.
func (a *Auth) Authenticated(r *http.Request) (bool, error) {
	sessions := a.sessionsFor(r)
	cookie, err := r.Cookie(sessions.Cookie.Name)
	if err != nil {
		return false, nil
	}
	ctx, err := sessions.Load(r.Context(), cookie.Value)
	if err != nil {
		return false, err
	}
	return sessions.GetBool(ctx, signedIn), nil
}

// RequireGM rejects requests that are not authenticated.
func (a *Auth) RequireGM(next http.Handler) http.Handler {
	return httpx.HandlerFunc(func(w http.ResponseWriter, r *http.Request) error {
		authenticated, err := a.Authenticated(r)
		if err != nil {
			return err
		}
		if !authenticated {
			return httpx.ErrUnauthorized
		}
		next.ServeHTTP(w, r)
		return nil
	})
}

func (a *Auth) Register(mux *http.ServeMux) {
	tooManyAttempts := httpx.HandlerFunc(func(http.ResponseWriter, *http.Request) error { return httpx.ErrTooManyAttempts })
	limit := httprate.LimitBy(loginsPerMinute, time.Minute, limitKey, httprate.WithLimitHandler(tooManyAttempts.ServeHTTP))

	mux.Handle("GET /api/auth", httpx.HandlerFunc(a.status))
	mux.Handle("POST /api/auth/login", findAddress(limit(a.withSession(a.login))))
	mux.Handle("POST /api/auth/logout", a.withSession(a.logout))
}

func (a *Auth) withSession(next httpx.HandlerFunc) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		a.sessionsFor(r).LoadAndSave(next).ServeHTTP(w, r)
	})
}

// findAddress finds out who is asking. A reverse proxy in a private network adds
// the address it sees to the end of X-Forwarded-For. Visitors can make up
// everything before it, and from the internet also the whole header.
func findAddress(next http.Handler) http.Handler {
	behindProxy := middleware.ClientIPFromXFFTrustedProxies(1)(next)
	direct := middleware.ClientIPFromRemoteAddr(next)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		peer, err := netip.ParseAddrPort(r.RemoteAddr)
		if address := peer.Addr().Unmap(); err == nil && (address.IsPrivate() || address.IsLoopback()) {
			behindProxy.ServeHTTP(w, r)
			return
		}
		direct.ServeHTTP(w, r)
	})
}

func limitKey(r *http.Request) (string, error) {
	return httprate.CanonicalizeIP(visitorAddress(r)), nil
}

// visitorAddress returns what findAddress found, or the address of the
// connection if a private one comes without X-Forwarded-For.
func visitorAddress(r *http.Request) string {
	if address := middleware.GetClientIP(r.Context()); address != "" {
		return address
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

func (a *Auth) status(w http.ResponseWriter, r *http.Request) error {
	authenticated, err := a.Authenticated(r)
	if err != nil {
		return err
	}
	username, err := AdminName(r.Context(), a.db)
	if err != nil {
		return err
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{
		"hasAdmin":      username != "",
		"authenticated": authenticated,
	})
	return nil
}

func (a *Auth) login(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	ctx := r.Context()
	select {
	case a.loginSlot <- struct{}{}:
		defer func() { <-a.loginSlot }()
	case <-ctx.Done():
		return nil // The client gave up waiting.
	}

	// The lock makes SetAdmin wait until this session is saved. Otherwise a login
	// with the old password could slip through while the password is changed.
	tx, err := a.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(context.WithoutCancel(ctx))
	var username, hash string
	err = tx.QueryRow(ctx, `SELECT username, password_hash FROM admin FOR SHARE`).Scan(&username, &hash)
	if errors.Is(err, pgx.ErrNoRows) {
		return httpx.ErrWrongLogin
	}
	if err != nil {
		return err
	}
	// Both are always checked, so the time doesn't tell which one is wrong.
	rightPassword, err := argon2id.ComparePasswordAndHash(body.Password, hash)
	if err != nil {
		return err
	}
	rightUsername := subtle.ConstantTimeCompare([]byte(body.Username), []byte(username)) == 1
	if !rightPassword || !rightUsername {
		slog.Warn("login failed", "address", visitorAddress(r))
		return httpx.ErrWrongLogin
	}

	sessions := a.sessionsFor(r)
	if err := sessions.RenewToken(ctx); err != nil {
		return err
	}
	sessions.Put(ctx, signedIn, true)
	w.WriteHeader(http.StatusNoContent) // This also saves the session.
	return nil
}

func (a *Auth) logout(w http.ResponseWriter, r *http.Request) error {
	if err := a.sessionsFor(r).Destroy(r.Context()); err != nil {
		return err
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}
