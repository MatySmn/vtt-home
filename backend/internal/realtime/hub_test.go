package realtime

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
)

func TestPublishReachesOnlyTheAddressedRoles(t *testing.T) {
	hub := NewHub()
	joined := make(chan struct{}, 2)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hub.Serve(w, r, Session{
			Room:     "room",
			Role:     Role(r.URL.Query().Get("role")),
			Snapshot: func() (Message, error) { return Message{Type: "snapshot"}, nil },
			OnChange: func() { joined <- struct{}{} },
		})
	}))
	defer server.Close()

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	gm := dial(ctx, t, server.URL+"?role=gm")
	display := dial(ctx, t, server.URL+"?role=display")
	<-joined
	<-joined

	hub.Publish("room", Message{Type: "secret"}, RoleGM)
	hub.Publish("room", Message{Type: "public"}, RoleGM, RoleDisplay)

	expectTypes(ctx, t, gm, "snapshot", "secret", "public")
	expectTypes(ctx, t, display, "snapshot", "public")
}

func TestConnectionEndsOnceItIsNoLongerAllowed(t *testing.T) {
	defer func(interval time.Duration) { tickInterval = interval }(tickInterval)
	tickInterval = 10 * time.Millisecond

	hub := NewHub()
	var allowed atomic.Bool
	allowed.Store(true)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hub.Serve(w, r, Session{
			Room:     "room",
			Role:     RoleGM,
			Snapshot: func() (Message, error) { return Message{Type: "snapshot"}, nil },
			Allowed:  allowed.Load,
		})
	}))
	defer server.Close()

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	gm := dial(ctx, t, server.URL)
	expectTypes(ctx, t, gm, "snapshot", "tick", "tick")
	allowed.Store(false)
	for {
		if _, _, err := gm.Read(ctx); err != nil {
			if got := websocket.CloseStatus(err); got != CloseUnauthorized {
				t.Errorf("got %v, want close code %d", err, CloseUnauthorized)
			}
			return
		}
	}
}

func dial(ctx context.Context, t *testing.T, url string) *websocket.Conn {
	conn, _, err := websocket.Dial(ctx, strings.Replace(url, "http", "ws", 1), nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { conn.CloseNow() })
	return conn
}

func expectTypes(ctx context.Context, t *testing.T, conn *websocket.Conn, types ...string) {
	t.Helper()
	for _, want := range types {
		var msg Message
		if err := wsjson.Read(ctx, conn, &msg); err != nil {
			t.Fatal(err)
		}
		if msg.Type != want {
			t.Fatalf("got %q, want %q", msg.Type, want)
		}
	}
}
