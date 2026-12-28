package campaign

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"

	"vtt-home/internal/auth"
	"vtt-home/internal/db"
	"vtt-home/internal/db/dbtest"
	"vtt-home/internal/realtime"
)

func TestOnlyTheSharedDisplayWorksWithoutLogin(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 10*time.Second)
	defer cancel()
	pool := dbtest.Pool(t)
	if err := db.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	const campaign = "00000000-0000-4000-8000-000000000001"
	if _, err := pool.Exec(ctx, `INSERT INTO campaigns (id, name, display_key) VALUES ($1, 'Test', 'key')`, campaign); err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	New(pool, realtime.NewHub(), nil, auth.New(pool), 1<<20).Register(mux)
	server := httptest.NewServer(mux)
	defer server.Close()

	response, err := http.Get(server.URL + "/api/campaigns")
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != http.StatusUnauthorized {
		t.Errorf("campaigns: got status %d", response.StatusCode)
	}

	// firstMessage returns the close code if the server ends the connection instead.
	firstMessage := func(path string) (string, websocket.StatusCode) {
		conn, _, err := websocket.Dial(ctx, strings.Replace(server.URL, "http", "ws", 1)+path, nil)
		if err != nil {
			t.Fatal(err)
		}
		defer conn.CloseNow()
		_, data, err := conn.Read(ctx)
		return string(data), websocket.CloseStatus(err)
	}
	if message, code := firstMessage("/api/campaigns/" + campaign + "/live"); message != "" || code != realtime.CloseUnauthorized {
		t.Errorf("game master view: got %q and close code %d", message, code)
	}
	if message, code := firstMessage("/api/display/key/live"); !strings.HasPrefix(message, `{"type":"snapshot"`) {
		t.Errorf("shared display: got %q and close code %d", message, code)
	}
}
