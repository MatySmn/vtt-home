package campaign

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"github.com/jackc/pgx/v5"

	"vtt-home/internal/realtime"
)

// snapshot is the complete state a client starts from.
type snapshot struct {
	Campaign    Campaign     `json:"campaign"`
	Folders     []Folder     `json:"folders"`
	Scenes      []Scene      `json:"scenes"`
	TokenImages []TokenImage `json:"tokenImages"`
	Tokens      []Token      `json:"tokens"`
	PluginData  []PluginData `json:"pluginData"`
}

func (a *API) serveGM(w http.ResponseWriter, r *http.Request) {
	authenticated, err := a.auth.Authenticated(r)
	if err != nil {
		slog.Error("looking up session failed", "err", err)
		http.Error(w, "database unavailable", http.StatusServiceUnavailable)
		return
	}
	if !authenticated {
		realtime.Reject(w, r, realtime.CloseUnauthorized)
		return
	}
	campaignID := r.PathValue("campaignId")
	if !isUUID(campaignID) {
		realtime.Reject(w, r, realtime.CloseNotFound)
		return
	}
	a.markOpened(r.Context(), campaignID)
	a.hub.Serve(w, r, realtime.Session{
		Room: campaignID,
		Role: realtime.RoleGM,
		Snapshot: func() (realtime.Message, error) {
			return snapshotMessage(loadGMSnapshot(r.Context(), a.db, campaignID))
		},
		OnMessage: func(_ *realtime.Client, msg realtime.Incoming) {
			if msg.Type == "ping" {
				a.ping(r.Context(), campaignID, msg.Data)
			}
		},
		Allowed: func() bool {
			authenticated, err := a.auth.Authenticated(r)
			return authenticated || err != nil // Only an ended session counts, not a database failure.
		},
		OnChange: func() { a.publishPresence(campaignID) },
	})
}

func (a *API) serveDisplay(w http.ResponseWriter, r *http.Request) {
	key := r.PathValue("key")
	var campaignID string
	err := a.db.QueryRow(r.Context(), `SELECT id FROM campaigns WHERE display_key = $1`, key).Scan(&campaignID)
	if errors.Is(err, pgx.ErrNoRows) {
		realtime.Reject(w, r, realtime.CloseNotFound)
		return
	}
	if err != nil {
		// Not CloseNotFound: the display gives up on that, but retries after any other failure.
		slog.Error("looking up display key failed", "err", err)
		http.Error(w, "database unavailable", http.StatusServiceUnavailable)
		return
	}
	a.hub.Serve(w, r, realtime.Session{
		Room: campaignID,
		Role: realtime.RoleDisplay,
		Snapshot: func() (realtime.Message, error) {
			// The key may have been reset since it was looked up.
			snap, err := loadDisplaySnapshot(r.Context(), a.db, campaignID)
			if err == nil && snap.Campaign.DisplayKey != key {
				return realtime.Message{}, realtime.ErrNotFound
			}
			snap.Campaign.DisplayKey = ""
			return snapshotMessage(snap, err)
		},
		OnMessage: func(client *realtime.Client, msg realtime.Incoming) {
			if msg.Type == "viewport" {
				a.setViewport(campaignID, client, msg.Data)
			}
		},
		OnChange: func() { a.publishPresence(campaignID) },
	})
}

func snapshotMessage(snap snapshot, err error) (realtime.Message, error) {
	if errors.Is(err, pgx.ErrNoRows) {
		return realtime.Message{}, realtime.ErrNotFound
	}
	return realtime.Message{Type: "snapshot", Data: snap}, err
}

// ping shows a point on a scene to everyone who sees that scene.
func (a *API) ping(ctx context.Context, campaignID string, data json.RawMessage) {
	var p struct {
		SceneID string  `json:"sceneId"`
		X       float64 `json:"x"`
		Y       float64 `json:"y"`
	}
	if json.Unmarshal(data, &p) != nil || !isUUID(p.SceneID) || !finite(p.X, p.Y) {
		return
	}
	unlock := a.hub.Lock(campaignID)
	defer unlock()
	liveScene, err := liveSceneID(ctx, a.db, campaignID)
	if err != nil {
		return
	}
	a.publish(campaignID, liveScene, []outgoing{{msg: realtime.Message{Type: "ping", Data: p}, sceneID: p.SceneID}})
}

const maxViewportEdge = 100_000

func (a *API) setViewport(campaignID string, client *realtime.Client, data json.RawMessage) {
	var viewport realtime.Viewport
	if json.Unmarshal(data, &viewport) != nil ||
		viewport.Width <= 0 || viewport.Height <= 0 || viewport.Width > maxViewportEdge || viewport.Height > maxViewportEdge {
		return
	}
	a.hub.SetViewport(client, viewport)
	a.publishPresence(campaignID)
}

// publishPresence tells the game masters which displays are connected.
func (a *API) publishPresence(campaignID string) {
	presence := map[string]any{"displays": a.hub.Viewports(campaignID)}
	a.hub.Publish(campaignID, realtime.Message{Type: "presence", Data: presence}, realtime.RoleGM)
}

// loadGMSnapshot returns everything in the campaign.
func loadGMSnapshot(ctx context.Context, q querier, campaignID string) (snapshot, error) {
	campaign, err := loadCampaign(ctx, q, campaignID)
	if err != nil {
		return snapshot{}, err
	}
	snap := snapshot{Campaign: campaign}
	if snap.Folders, err = collect(ctx, q, scanFolder, `SELECT `+folderColumns+` FROM folders WHERE campaign_id = $1 ORDER BY name`, campaignID); err != nil {
		return snapshot{}, err
	}
	if snap.Scenes, err = collect(ctx, q, scanScene, `SELECT `+sceneColumns+` FROM scenes WHERE campaign_id = $1 ORDER BY created_at`, campaignID); err != nil {
		return snapshot{}, err
	}
	if snap.Tokens, err = collect(ctx, q, scanToken, `SELECT `+tokenColumns+` FROM tokens WHERE campaign_id = $1 ORDER BY created_at, member`, campaignID); err != nil {
		return snapshot{}, err
	}
	if snap.TokenImages, err = collect(ctx, q, scanTokenImage, `SELECT `+tokenImageColumns+` FROM token_images WHERE campaign_id = $1 ORDER BY created_at`, campaignID); err != nil {
		return snapshot{}, err
	}
	snap.PluginData, err = collect(ctx, q, scanPluginData, `SELECT `+pluginDataColumns+` FROM plugin_data WHERE campaign_id = $1`, campaignID)
	return snap, err
}

// loadDisplaySnapshot returns only the live scene with its tokens and plugin data. The caller
// removes the display key before sending it.
func loadDisplaySnapshot(ctx context.Context, q querier, campaignID string) (snapshot, error) {
	campaign, err := loadCampaign(ctx, q, campaignID)
	if err != nil {
		return snapshot{}, err
	}
	snap := snapshot{Campaign: campaign, Folders: []Folder{}, Scenes: []Scene{}, TokenImages: []TokenImage{}, Tokens: []Token{}, PluginData: []PluginData{}}
	if campaign.LiveSceneID == nil {
		return snap, nil
	}
	sceneID := *campaign.LiveSceneID
	if snap.Scenes, err = collect(ctx, q, scanScene, `SELECT `+sceneColumns+` FROM scenes WHERE id = $1`, sceneID); err != nil {
		return snapshot{}, err
	}
	if snap.Tokens, err = collect(ctx, q, scanToken, `SELECT `+tokenColumns+` FROM tokens WHERE scene_id = $1 ORDER BY created_at, member`, sceneID); err != nil {
		return snapshot{}, err
	}
	snap.PluginData, err = collect(ctx, q, scanPluginData, `SELECT `+pluginDataColumns+` FROM plugin_data WHERE scene_id = $1`, sceneID)
	return snap, err
}

func collect[T any](ctx context.Context, q querier, scan func(pgx.Row) (T, error), sql string, args ...any) ([]T, error) {
	rows, err := q.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	items, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (T, error) { return scan(row) })
	if items == nil {
		items = []T{}
	}
	return items, err
}
