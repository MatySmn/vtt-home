package campaign

import (
	"context"
	"errors"
	"slices"

	"github.com/jackc/pgx/v5"

	"vtt-home/internal/realtime"
)

// change collects the messages of one write. They are published only after
// the transaction has committed.
type change struct {
	messages []outgoing
	cleanups []func()
}

// outgoing goes to the given roles, or, when it belongs to a scene, to the
// game masters and also to the displays while that scene is live.
type outgoing struct {
	msg     realtime.Message
	sceneID string
	roles   []realtime.Role
}

func (c *change) toGM(msgType string, data any) {
	c.messages = append(c.messages, outgoing{msg: realtime.Message{Type: msgType, Data: data}, roles: []realtime.Role{realtime.RoleGM}})
}

func (c *change) toDisplays(msgType string, data any) {
	c.messages = append(c.messages, outgoing{msg: realtime.Message{Type: msgType, Data: data}, roles: []realtime.Role{realtime.RoleDisplay}})
}

func (c *change) toScene(sceneID, msgType string, data any) {
	c.messages = append(c.messages, outgoing{msg: realtime.Message{Type: msgType, Data: data}, sceneID: sceneID})
}

// campaignSaved sends the campaign to everyone, but the display link only to
// the game masters.
func (c *change) campaignSaved(campaign Campaign) {
	c.toGM("campaign.saved", campaign)
	campaign.DisplayKey = ""
	c.toDisplays("campaign.saved", campaign)
}

func (c *change) afterCommit(cleanup func()) {
	c.cleanups = append(c.cleanups, cleanup)
}

// write runs fn in a transaction while the campaign is locked, then publishes
// the collected messages. If the live scene changed, the displays get a new
// snapshot instead of the scene messages.
func (a *API) write(ctx context.Context, campaignID string, fn func(tx pgx.Tx, c *change) error) error {
	unlock := a.hub.Lock(campaignID)
	defer unlock()
	tx, err := a.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	liveBefore, err := liveSceneID(ctx, tx, campaignID)
	if err != nil {
		return notFound(err)
	}
	var c change
	if err := fn(tx, &c); err != nil {
		return notFound(err)
	}
	liveAfter, err := liveSceneID(ctx, tx, campaignID)
	campaignDeleted := errors.Is(err, pgx.ErrNoRows)
	if err != nil && !campaignDeleted {
		return err
	}
	if !campaignDeleted && liveAfter != liveBefore {
		snap, err := loadDisplaySnapshot(ctx, tx, campaignID)
		if err != nil {
			return err
		}
		snap.Campaign.DisplayKey = ""
		c.toDisplays("snapshot", snap)
		// First, so the displays know the new scene before the campaign refers to it.
		last := len(c.messages) - 1
		c.messages = slices.Insert(c.messages[:last], 0, c.messages[last])
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	a.publish(campaignID, liveAfter, c.messages)
	for _, cleanup := range c.cleanups {
		cleanup()
	}
	return nil
}

func (a *API) publish(campaignID, liveSceneID string, messages []outgoing) {
	for _, out := range messages {
		a.hub.Publish(campaignID, out.msg, out.audience(liveSceneID)...)
	}
}

// audience returns who receives the message. Displays only learn about the
// live scene, so prepared scenes stay secret.
func (out outgoing) audience(liveSceneID string) []realtime.Role {
	if out.sceneID == "" {
		return out.roles
	}
	if out.sceneID == liveSceneID {
		return []realtime.Role{realtime.RoleGM, realtime.RoleDisplay}
	}
	return []realtime.Role{realtime.RoleGM}
}

func liveSceneID(ctx context.Context, q querier, campaignID string) (string, error) {
	var sceneID string
	err := q.QueryRow(ctx, `SELECT coalesce(live_scene_id::text, '') FROM campaigns WHERE id = $1`, campaignID).Scan(&sceneID)
	return sceneID, err
}

// querier is a connection pool or a transaction.
type querier interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}
