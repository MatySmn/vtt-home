package auth

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"vtt-home/internal/db"
	"vtt-home/internal/db/dbtest"
)

const (
	username = "admin"
	password = "correct horse battery"
)

// server is the login with one protected page.
type server struct {
	t    *testing.T
	db   *pgxpool.Pool
	mux  *http.ServeMux
	auth *Auth
}

func newServer(t *testing.T) *server {
	pool := dbtest.Pool(t)
	if err := db.Migrate(t.Context(), pool); err != nil {
		t.Fatal(err)
	}
	s := &server{t: t, db: pool, mux: http.NewServeMux(), auth: New(pool)}
	s.auth.Register(s.mux)
	s.mux.Handle("GET /protected", s.auth.RequireGM(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {})))
	return s
}

func (s *server) setAdmin(password string) {
	s.t.Helper()
	if err := SetAdmin(context.Background(), s.db, username, password); err != nil {
		s.t.Fatal(err)
	}
}

func (s *server) send(method, path, body string, change ...func(*http.Request)) *http.Response {
	request := httptest.NewRequest(method, path, strings.NewReader(body))
	for _, apply := range change {
		apply(request)
	}
	recorder := httptest.NewRecorder()
	s.mux.ServeHTTP(recorder, request)
	return recorder.Result()
}

func (s *server) login(username, password string, change ...func(*http.Request)) *http.Response {
	return s.send("POST", "/api/auth/login", fmt.Sprintf(`{"username":%q,"password":%q}`, username, password), change...)
}

// session signs in and returns the cookie.
func (s *server) session(change ...func(*http.Request)) *http.Cookie {
	s.t.Helper()
	response := s.login(username, password, change...)
	if response.StatusCode != http.StatusNoContent || len(response.Cookies()) != 1 {
		s.t.Fatalf("login: got status %d and cookies %v", response.StatusCode, response.Cookies())
	}
	return response.Cookies()[0]
}

func (s *server) expectAccess(want bool, change ...func(*http.Request)) {
	s.t.Helper()
	status := http.StatusUnauthorized
	if want {
		status = http.StatusOK
	}
	if got := s.send("GET", "/protected", "", change...).StatusCode; got != status {
		s.t.Errorf("protected page: got status %d, want %d", got, status)
	}
}

func with(cookie *http.Cookie) func(*http.Request) {
	return func(r *http.Request) { r.AddCookie(&http.Cookie{Name: cookie.Name, Value: cookie.Value}) }
}

func header(name, value string) func(*http.Request) {
	return func(r *http.Request) { r.Header.Set(name, value) }
}

// from sets the address of the connection.
func from(address string) func(*http.Request) {
	return func(r *http.Request) { r.RemoteAddr = address + ":1234" }
}

func bodyOf(t *testing.T, response *http.Response) string {
	t.Helper()
	var body strings.Builder
	if err := response.Write(&body); err != nil {
		t.Fatal(err)
	}
	_, content, _ := strings.Cut(body.String(), "\r\n\r\n")
	return strings.TrimSpace(content)
}

func TestOnlyTheAdminGetsIn(t *testing.T) {
	s := newServer(t)
	s.expectAccess(false)
	if got := s.login("", "").StatusCode; got != http.StatusUnauthorized {
		t.Errorf("login without an account: got status %d", got)
	}
	if got, want := bodyOf(t, s.send("GET", "/api/auth", "")), `{"authenticated":false,"hasAdmin":false}`; got != want {
		t.Errorf("status without an account: got %s, want %s", got, want)
	}

	s.setAdmin(password)
	for _, wrong := range [][2]string{{username, "wrong horse battery"}, {"someone", password}, {"someone", "wrong horse battery"}, {username, ""}, {"", password}} {
		response := s.login(wrong[0], wrong[1])
		if response.StatusCode != http.StatusUnauthorized || len(response.Cookies()) != 0 {
			t.Errorf("login as %q: got status %d and cookies %v", wrong, response.StatusCode, response.Cookies())
		}
		if got, want := bodyOf(t, response), `{"error":"wrong_login"}`; got != want {
			t.Errorf("login as %q: got %s, want %s", wrong, got, want)
		}
	}
	s.expectAccess(false)

	cookie := s.session()
	s.expectAccess(true, with(cookie))
	s.expectAccess(false, with(&http.Cookie{Name: cookie.Name, Value: cookie.Value + "x"}))
	if got, want := bodyOf(t, s.send("GET", "/api/auth", "", with(cookie))), `{"authenticated":true,"hasAdmin":true}`; got != want {
		t.Errorf("status after the login: got %s, want %s", got, want)
	}
}

func TestSessionsEndOnTheServer(t *testing.T) {
	s := newServer(t)
	s.setAdmin(password)

	first := s.session()
	second := s.session(with(first))
	if first.Value == second.Value {
		t.Error("a login keeps the old session token")
	}
	s.expectAccess(false, with(first))
	s.expectAccess(true, with(second))

	other := s.session()
	if got := s.send("POST", "/api/auth/logout", "", with(second)).StatusCode; got != http.StatusNoContent {
		t.Errorf("logout: got status %d", got)
	}
	s.expectAccess(false, with(second))
	s.expectAccess(true, with(other))

	s.setAdmin("another long password")
	s.expectAccess(false, with(other))
	if got := s.login(username, password).StatusCode; got != http.StatusUnauthorized {
		t.Errorf("login with the old password: got status %d", got)
	}

	s.setAdmin(password)
	expired := s.session()
	if _, err := s.db.Exec(t.Context(), `UPDATE sessions SET expiry = now() - interval '1 second'`); err != nil {
		t.Fatal(err)
	}
	s.expectAccess(false, with(expired))
}

// A login that is still being checked must not outlive a change of the password.
func TestChangingThePasswordCatchesRunningLogins(t *testing.T) {
	s := newServer(t)
	for attempt := range 8 {
		s.setAdmin(password)
		response := make(chan *http.Response)
		go func() { response <- s.login(username, password, from(fmt.Sprintf("203.0.113.%d", attempt))) }()
		time.Sleep(time.Duration(attempt) * 10 * time.Millisecond)
		s.setAdmin("another long password")
		for _, cookie := range (<-response).Cookies() {
			s.expectAccess(false, with(cookie))
		}
	}
}

func TestTheCookieFitsTheConnection(t *testing.T) {
	s := newServer(t)
	s.setAdmin(password)
	https := header("X-Forwarded-Proto", "https")

	plain := s.session()
	secure := s.session(https)
	for _, cookie := range []*http.Cookie{plain, secure} {
		if !cookie.HttpOnly || cookie.SameSite != http.SameSiteLaxMode || cookie.Path != "/" || cookie.Domain != "" {
			t.Errorf("got cookie %v", cookie)
		}
	}
	if plain.Secure || plain.Name != "vtt_session" {
		t.Errorf("without HTTPS: got cookie %v", plain)
	}
	if !secure.Secure || secure.Name != "__Host-vtt_session" {
		t.Errorf("with HTTPS: got cookie %v", secure)
	}
	s.expectAccess(true, https, with(secure))
	s.expectAccess(false, https, with(plain))

	var stored int
	if err := s.db.QueryRow(t.Context(), `SELECT count(*) FROM sessions WHERE token = ANY($1)`, []string{plain.Value, secure.Value}).Scan(&stored); err != nil {
		t.Fatal(err)
	}
	if stored != 0 {
		t.Error("the database holds session tokens that could be used to sign in")
	}
}

func TestGuessingIsLimitedPerAddress(t *testing.T) {
	const proxy, visitor = "172.18.0.2", "203.0.113.1"
	limited := func(s *server, change ...func(*http.Request)) bool {
		response := s.login(username, "guess", change...)
		if response.StatusCode == http.StatusTooManyRequests {
			if got, want := bodyOf(t, response), `{"error":"too_many_attempts"}`; got != want {
				t.Errorf("got %s, want %s", got, want)
			}
			return true
		}
		return false
	}
	for name, test := range map[string]struct {
		guess  func(i int) []func(*http.Request)
		others []func(*http.Request)
	}{
		"direct": {
			guess:  func(int) []func(*http.Request) { return []func(*http.Request){from(visitor)} },
			others: []func(*http.Request){from("203.0.113.2")},
		},
		"direct with a made-up header": {
			guess: func(i int) []func(*http.Request) {
				return []func(*http.Request){from(visitor), header("X-Forwarded-For", fmt.Sprintf("198.51.100.%d", i))}
			},
			others: []func(*http.Request){from("203.0.113.2"), header("X-Forwarded-For", visitor)},
		},
		"behind a proxy with a made-up header": {
			guess: func(i int) []func(*http.Request) {
				return []func(*http.Request){from(proxy), header("X-Forwarded-For", fmt.Sprintf("198.51.100.%d, %s", i, visitor))}
			},
			others: []func(*http.Request){from(proxy), header("X-Forwarded-For", visitor+", 203.0.113.2")},
		},
		"at home behind a proxy with a made-up header": {
			guess: func(i int) []func(*http.Request) {
				return []func(*http.Request){from(proxy), header("X-Forwarded-For", fmt.Sprintf("198.51.100.%d, 192.168.0.10", i))}
			},
			others: []func(*http.Request){from(proxy), header("X-Forwarded-For", "192.168.0.11")},
		},
		"at home": {
			guess:  func(int) []func(*http.Request) { return []func(*http.Request){from("192.168.0.10")} },
			others: []func(*http.Request){from("192.168.0.11")},
		},
	} {
		t.Run(name, func(t *testing.T) {
			s := newServer(t)
			for i := range loginsPerMinute {
				if limited(s, test.guess(i)...) {
					t.Fatalf("guess %d is already limited", i+1)
				}
			}
			if !limited(s, test.guess(loginsPerMinute)...) {
				t.Error("guessing goes on without a limit")
			}
			if limited(s, test.others...) {
				t.Error("the limit also stops other visitors")
			}
		})
	}
}

func TestSetAdminChecksItsInput(t *testing.T) {
	s := newServer(t)
	if err := SetAdmin(t.Context(), s.db, "", password); !errors.Is(err, ErrNoUsername) {
		t.Errorf("without a username: got %v", err)
	}
	if err := SetAdmin(t.Context(), s.db, username, strings.Repeat("ä", MinPasswordLength-1)); !errors.Is(err, ErrShortPassword) {
		t.Errorf("with a short password: got %v", err)
	}
	if name, err := AdminName(t.Context(), s.db); name != "" || err != nil {
		t.Errorf("got account %q and error %v", name, err)
	}
}
