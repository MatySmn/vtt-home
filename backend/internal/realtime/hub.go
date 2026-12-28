// Package realtime keeps the WebSocket connections of each room and delivers
// messages to them in order. It knows nothing about campaigns: callers decide
// which message goes to which role.
package realtime

import (
	"encoding/json"
	"errors"
	"slices"
	"sync"

	"github.com/coder/websocket"
)

type Role string

const (
	RoleGM      Role = "gm"
	RoleDisplay Role = "display"
)

// Close codes tell the browser why a connection ended, because a failed
// WebSocket handshake hides the HTTP status from it.
const (
	CloseUnauthorized websocket.StatusCode = 4401
	CloseNotFound     websocket.StatusCode = 4404
)

// ErrNotFound returned by Session.Snapshot closes the connection with CloseNotFound.
var ErrNotFound = errors.New("realtime: not found")

type Message struct {
	Type string `json:"type"`
	Data any    `json:"data,omitempty"`
}

type Incoming struct {
	Type string          `json:"type"`
	Data json.RawMessage `json:"data"`
}

// Viewport is the screen size a display reports.
type Viewport struct {
	Width  int `json:"width"`
	Height int `json:"height"`
}

// Session describes one connection.
type Session struct {
	Room string
	Role Role
	// Snapshot builds the first message. It runs while the room is locked, so
	// no change is lost between the snapshot and the following messages.
	Snapshot  func() (Message, error)
	OnMessage func(client *Client, msg Incoming)
	// Allowed is asked again and again while the connection is open. It ends with
	// CloseUnauthorized as soon as the answer is no.
	Allowed func() bool
	// OnChange runs after the client joined or left the room.
	OnChange func()
}

type Hub struct {
	mu    sync.Mutex
	locks map[string]*sync.Mutex
	rooms map[string][]*Client
}

func NewHub() *Hub {
	return &Hub{locks: map[string]*sync.Mutex{}, rooms: map[string][]*Client{}}
}

// Lock serializes the changes of a room. Hold it from the start of a database
// transaction until its messages are published, so every client receives the
// changes in the order they were committed.
func (h *Hub) Lock(room string) (unlock func()) {
	h.mu.Lock()
	lock, ok := h.locks[room]
	if !ok {
		lock = &sync.Mutex{}
		h.locks[room] = lock
	}
	h.mu.Unlock()
	lock.Lock()
	return lock.Unlock
}

// Publish queues msg for every client in the room that has one of the roles.
func (h *Hub) Publish(room string, msg Message, roles ...Role) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for _, client := range h.rooms[room] {
		if slices.Contains(roles, client.role) {
			client.queue(msg)
		}
	}
}

// Disconnect closes the connections of all clients in the room with the role.
func (h *Hub) Disconnect(room string, role Role, code websocket.StatusCode) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for _, client := range h.rooms[room] {
		if client.role == role {
			client.close(code)
		}
	}
}

// Viewports returns the screen sizes the displays of a room reported, in the
// order the displays connected.
func (h *Hub) Viewports(room string) []Viewport {
	h.mu.Lock()
	defer h.mu.Unlock()
	viewports := []Viewport{}
	for _, client := range h.rooms[room] {
		if client.role == RoleDisplay && client.viewport.Width > 0 {
			viewports = append(viewports, client.viewport)
		}
	}
	return viewports
}

func (h *Hub) SetViewport(client *Client, viewport Viewport) {
	h.mu.Lock()
	client.viewport = viewport
	h.mu.Unlock()
}

func (h *Hub) join(room string, client *Client) {
	h.mu.Lock()
	h.rooms[room] = append(h.rooms[room], client)
	h.mu.Unlock()
}

func (h *Hub) leave(room string, client *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.rooms[room] = slices.DeleteFunc(h.rooms[room], func(c *Client) bool { return c == client })
	if len(h.rooms[room]) == 0 {
		delete(h.rooms, room)
	}
}
