package campaign

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"net/http"

	"github.com/jackc/pgx/v5"

	"vtt-home/internal/httpx"
	"vtt-home/internal/images"
	"vtt-home/internal/realtime"
)

const campaignColumns = `id, name, display_key, live_scene_id::text, cover_image_id::text, settings`

func scanCampaign(row pgx.Row) (Campaign, error) {
	var c Campaign
	err := row.Scan(&c.ID, &c.Name, &c.DisplayKey, &c.LiveSceneID, &c.CoverImageID, &c.Settings)
	return c, err
}

func scanCampaignSummary(row pgx.Row) (CampaignSummary, error) {
	var c CampaignSummary
	err := row.Scan(&c.ID, &c.Name, &c.SceneCount, &c.CoverImageID, &c.OpenedAt)
	return c, err
}

// listCampaigns lists the most recently played campaign first.
func (a *API) listCampaigns(w http.ResponseWriter, r *http.Request) error {
	campaigns, err := collect(r.Context(), a.db, scanCampaignSummary, `
		SELECT c.id, c.name, count(s.id), c.cover_image_id::text, c.opened_at
		FROM campaigns c LEFT JOIN scenes s ON s.campaign_id = c.id
		GROUP BY c.id ORDER BY c.opened_at DESC NULLS LAST, c.created_at DESC`)
	if err != nil {
		return err
	}
	httpx.WriteJSON(w, http.StatusOK, campaigns)
	return nil
}

func (a *API) createCampaign(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		Name string `json:"name"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	name, err := cleanName(body.Name)
	if err != nil {
		return err
	}
	campaign, err := scanCampaign(a.db.QueryRow(r.Context(),
		`INSERT INTO campaigns (name, display_key) VALUES ($1, $2) RETURNING `+campaignColumns,
		name, rand.Text()))
	if err != nil {
		return err
	}
	return created(w, campaign)
}

func (a *API) renameCampaign(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId")
	if err != nil {
		return err
	}
	var body struct {
		Name string `json:"name"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	name, err := cleanName(body.Name)
	if err != nil {
		return err
	}
	return a.updateCampaign(w, r, ids[0], `UPDATE campaigns SET name = $2 WHERE id = $1 RETURNING `+campaignColumns, name)
}

// setSettings replaces the settings of the core and the plugins.
func (a *API) setSettings(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId")
	if err != nil {
		return err
	}
	var settings json.RawMessage
	if err := httpx.DecodeJSON(w, r, &settings); err != nil {
		return err
	}
	if !validSettings(settings) {
		return httpx.ErrInvalidValue
	}
	return a.updateCampaign(w, r, ids[0], `UPDATE campaigns SET settings = $2 WHERE id = $1 RETURNING `+campaignColumns, settings)
}

func (a *API) resetDisplayKey(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId")
	if err != nil {
		return err
	}
	// Runs while the campaign is still locked, so it cannot hit a display that already joined with the new key.
	disconnect := func() { a.hub.Disconnect(ids[0], realtime.RoleDisplay, realtime.CloseNotFound) }
	return a.updateCampaign(w, r, ids[0], `UPDATE campaigns SET display_key = $2 WHERE id = $1 RETURNING `+campaignColumns, rand.Text(), disconnect)
}

func (a *API) setLiveScene(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId")
	if err != nil {
		return err
	}
	var body struct {
		SceneID *string `json:"sceneId"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	sceneID, err := optionalID(body.SceneID)
	if err != nil {
		return err
	}
	return a.updateCampaign(w, r, ids[0], `UPDATE campaigns SET live_scene_id = $2 WHERE id = $1 RETURNING `+campaignColumns, sceneID)
}

func (a *API) updateCampaign(w http.ResponseWriter, r *http.Request, campaignID, query string, value any, afterCommit ...func()) error {
	err := a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		campaign, err := scanCampaign(tx.QueryRow(r.Context(), query, campaignID, value))
		if err != nil {
			return err
		}
		c.campaignSaved(campaign)
		c.cleanups = append(c.cleanups, afterCommit...)
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
}

// setCover stores an uploaded cover image and removes the previous one.
func (a *API) setCover(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId")
	if err != nil {
		return err
	}
	campaignID, imageID := ids[0], newID()
	data, err := a.readUpload(w, r)
	if err != nil {
		return err
	}
	cover, _, err := images.Prepare(data, images.CoverEdge, 0)
	if err != nil {
		return err
	}
	if err := a.files.Save(campaignID, imageID, cover.Data); err != nil {
		return err
	}
	if err := a.replaceCover(r.Context(), campaignID, &imageID); err != nil {
		a.files.Remove(campaignID, imageID)
		return err
	}
	return noContent(w)
}

func (a *API) removeCover(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId")
	if err != nil {
		return err
	}
	if err := a.replaceCover(r.Context(), ids[0], nil); err != nil {
		return err
	}
	return noContent(w)
}

func (a *API) replaceCover(ctx context.Context, campaignID string, imageID *string) error {
	return a.write(ctx, campaignID, func(tx pgx.Tx, c *change) error {
		var previous *string
		if err := tx.QueryRow(ctx, `SELECT cover_image_id::text FROM campaigns WHERE id = $1`, campaignID).Scan(&previous); err != nil {
			return err
		}
		campaign, err := scanCampaign(tx.QueryRow(ctx,
			`UPDATE campaigns SET cover_image_id = $2 WHERE id = $1 RETURNING `+campaignColumns, campaignID, imageID))
		if err != nil {
			return err
		}
		c.campaignSaved(campaign)
		if previous != nil {
			c.afterCommit(func() { a.files.Remove(campaignID, *previous) })
		}
		return nil
	})
}

func (a *API) deleteCampaign(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId")
	if err != nil {
		return err
	}
	campaignID := ids[0]
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		if _, err := tx.Exec(r.Context(), `DELETE FROM campaigns WHERE id = $1`, campaignID); err != nil {
			return err
		}
		c.toGM("campaign.deleted", map[string]string{"id": campaignID})
		c.afterCommit(func() {
			a.hub.Disconnect(campaignID, realtime.RoleDisplay, realtime.CloseNotFound)
			a.files.RemoveCampaign(campaignID)
		})
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
}

func loadCampaign(ctx context.Context, q querier, campaignID string) (Campaign, error) {
	return scanCampaign(q.QueryRow(ctx, `SELECT `+campaignColumns+` FROM campaigns WHERE id = $1`, campaignID))
}

// markOpened records when the game master last opened the campaign, so the
// start page can show the most recently played campaign first.
func (a *API) markOpened(ctx context.Context, campaignID string) {
	// A failure only affects the order on the start page, so it is ignored.
	_, _ = a.db.Exec(ctx, `UPDATE campaigns SET opened_at = now() WHERE id = $1`, campaignID)
}
