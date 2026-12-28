package campaign

import (
	"encoding/json"
	"net/http"
	"regexp"

	"github.com/jackc/pgx/v5"

	"vtt-home/internal/httpx"
)

// PluginData is what a plugin saves for a scene, or for the whole campaign.
// Displays only receive the data of the live scene.
type PluginData struct {
	PluginID string          `json:"pluginId"`
	SceneID  *string         `json:"sceneId"`
	Data     json.RawMessage `json:"data"`
}

const pluginDataColumns = `plugin_id, scene_id::text, data`

var validPluginID = regexp.MustCompile(`^[a-z0-9-]{1,50}$`).MatchString

func scanPluginData(row pgx.Row) (PluginData, error) {
	var d PluginData
	err := row.Scan(&d.PluginID, &d.SceneID, &d.Data)
	return d, err
}

func (a *API) setCampaignPluginData(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId")
	if err != nil {
		return err
	}
	return a.savePluginData(w, r, ids[0], nil)
}

func (a *API) setScenePluginData(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId", "sceneId")
	if err != nil {
		return err
	}
	return a.savePluginData(w, r, ids[0], &ids[1])
}

// savePluginData replaces the data of a plugin.
func (a *API) savePluginData(w http.ResponseWriter, r *http.Request, campaignID string, sceneID *string) error {
	pluginID := r.PathValue("pluginId")
	if !validPluginID(pluginID) {
		return httpx.ErrNotFound
	}
	var data map[string]any
	if err := httpx.DecodeJSON(w, r, &data); err != nil {
		return err
	}
	if data == nil {
		return httpx.ErrInvalidValue
	}
	err := a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		saved, err := scanPluginData(tx.QueryRow(r.Context(), `
			INSERT INTO plugin_data (campaign_id, scene_id, plugin_id, data) VALUES ($1, $2, $3, $4)
			ON CONFLICT (campaign_id, scene_id, plugin_id) DO UPDATE SET data = excluded.data
			RETURNING `+pluginDataColumns,
			campaignID, sceneID, pluginID, data))
		if err != nil {
			return err
		}
		if sceneID == nil {
			c.toGM("pluginData.saved", saved)
		} else {
			c.toScene(*sceneID, "pluginData.saved", saved)
		}
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
}
