package realtime

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
)

const (
	sendBuffer   = 256
	readLimit    = 4096
	writeTimeout = 10 * time.Second
)

// tickInterval is only changed by tests.
var tickInterval = 15 * time.Second

// Client is one connected browser. Its viewport is guarded by Hub.mu.
type Client struct {
	role     Role
	viewport Viewport
	send     chan Message
	closing  chan websocket.StatusCode
}

// queue drops a client that cannot keep up. It reconnects and gets a fresh
// snapshot, which is simpler than catching up.
func (c *Client) queue(msg Message) {
	select {
	case c.send <- msg:
	default:
		c.close(websocket.StatusTryAgainLater)
	}
}

func (c *Client) close(code websocket.StatusCode) {
	select {
	case c.closing <- code:
	default:
	}
}

// Serve upgrades the request to a WebSocket and runs it until it ends.
func (h *Hub) Serve(w http.ResponseWriter, r *http.Request, session Session) {
	conn, err := websocket.Accept(w, r, nil)
	if err != nil {
		return
	}
	conn.SetReadLimit(readLimit)
	client := &Client{
		role:    session.Role,
		send:    make(chan Message, sendBuffer),
		closing: make(chan websocket.StatusCode, 1),
	}
	if err := h.start(session, client); err != nil {
		conn.Close(closeCode(err), "")
		return
	}
	defer func() {
		h.leave(session.Room, client)
		notify(session.OnChange)
	}()
	notify(session.OnChange)

	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()
	go client.readLoop(ctx, cancel, conn, session.OnMessage)
	client.writeLoop(ctx, conn, session.Allowed)
}

// Reject accepts a connection only to close it right away with code.
func Reject(w http.ResponseWriter, r *http.Request, code websocket.StatusCode) {
	conn, err := websocket.Accept(w, r, nil)
	if err != nil {
		return
	}
	conn.Close(code, "")
}

func (h *Hub) start(session Session, client *Client) error {
	unlock := h.Lock(session.Room)
	defer unlock()
	snapshot, err := session.Snapshot()
	if err != nil {
		return err
	}
	client.send <- snapshot
	h.join(session.Room, client)
	return nil
}

func closeCode(err error) websocket.StatusCode {
	if errors.Is(err, ErrNotFound) {
		return CloseNotFound
	}
	slog.Error("building snapshot failed", "err", err)
	return websocket.StatusInternalError
}

func notify(callback func()) {
	if callback != nil {
		callback()
	}
}

func (c *Client) readLoop(ctx context.Context, stop context.CancelFunc, conn *websocket.Conn, onMessage func(*Client, Incoming)) {
	defer stop()
	for {
		var msg Incoming
		if err := wsjson.Read(ctx, conn, &msg); err != nil {
			return
		}
		if onMessage != nil {
			onMessage(c, msg)
		}
	}
}

func (c *Client) writeLoop(ctx context.Context, conn *websocket.Conn, allowed func() bool) {
	ticker := time.NewTicker(tickInterval)
	defer ticker.Stop()
	for {
		var msg Message
		select {
		case <-ctx.Done():
			conn.CloseNow()
			return
		case code := <-c.closing:
			conn.Close(code, "")
			return
		case msg = <-c.send:
		case <-ticker.C:
			if allowed != nil && !allowed() {
				conn.Close(CloseUnauthorized, "")
				return
			}
			msg = Message{Type: "tick"}
		}
		if err := c.write(ctx, conn, msg); err != nil {
			conn.CloseNow()
			return
		}
	}
}

func (c *Client) write(ctx context.Context, conn *websocket.Conn, msg Message) error {
	ctx, cancel := context.WithTimeout(ctx, writeTimeout)
	defer cancel()
	return wsjson.Write(ctx, conn, msg)
}
