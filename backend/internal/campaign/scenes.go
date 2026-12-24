package campaign

import (
	"net/http"

	"github.com/jackc/pgx/v5"

	"vtt-home/internal/httpx"
	"vtt-home/internal/images"
)

const sceneColumns = `id, campaign_id, name, folder_id::text, map_width, map_height,
	grid_type, grid_cell_width, grid_cell_height, grid_offset_x, grid_offset_y, grid_visible,
	frame_x, frame_y, frame_width, rotation`

func scanScene(row pgx.Row) (Scene, error) {
	var s Scene
	err := row.Scan(&s.ID, &s.CampaignID, &s.Name, &s.FolderID, &s.MapWidth, &s.MapHeight,
		&s.Grid.Type, &s.Grid.CellWidth, &s.Grid.CellHeight, &s.Grid.OffsetX, &s.Grid.OffsetY, &s.Grid.Visible,
		&s.Frame.X, &s.Frame.Y, &s.Frame.Width, &s.Rotation)
	return s, err
}

func thumbName(id string) string {
	return id + "_thumb"
}

// createScene stores the uploaded map and creates a scene for it.
func (a *API) createScene(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId")
	if err != nil {
		return err
	}
	campaignID, sceneID := ids[0], newID()
	data, err := a.readUpload(w, r)
	if err != nil {
		return err
	}
	name, err := cleanName(r.FormValue("name"))
	if err != nil {
		return err
	}
	folderID, err := formFolder(r)
	if err != nil {
		return err
	}
	mapImage, thumb, err := images.Prepare(data, images.MapEdge, images.ThumbEdge)
	if err != nil {
		return err
	}
	if err := a.saveFiles(campaignID, map[string][]byte{sceneID: mapImage.Data, thumbName(sceneID): thumb.Data}); err != nil {
		return err
	}

	frame := defaultFrame(mapImage.Width, mapImage.Height)
	var scene Scene
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		if err := checkFolder(r.Context(), tx, campaignID, sceneFolder, folderID); err != nil {
			return err
		}
		var err error
		scene, err = scanScene(tx.QueryRow(r.Context(), `
			INSERT INTO scenes (id, campaign_id, name, folder_id, map_width, map_height,
				grid_cell_width, grid_cell_height, grid_offset_x, grid_offset_y, grid_visible, frame_x, frame_y, frame_width)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $7, 0, 0, true, $8, $9, $10)
			RETURNING `+sceneColumns,
			sceneID, campaignID, name, folderID, mapImage.Width, mapImage.Height, defaultCellSize, frame.X, frame.Y, frame.Width))
		if err != nil {
			return err
		}
		c.toScene(sceneID, "scene.saved", scene)
		return nil
	})
	if err != nil {
		a.files.Remove(campaignID, sceneID, thumbName(sceneID))
		return err
	}
	return created(w, scene)
}

func (a *API) renameScene(w http.ResponseWriter, r *http.Request) error {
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
	return a.updateScene(w, r, `UPDATE scenes SET name = $3`, name)
}

func (a *API) setGrid(w http.ResponseWriter, r *http.Request) error {
	var grid Grid
	if err := httpx.DecodeJSON(w, r, &grid); err != nil {
		return err
	}
	if !grid.valid() {
		return httpx.ErrInvalidValue
	}
	return a.updateScene(w, r, `UPDATE scenes SET grid_type = $3, grid_cell_width = $4, grid_cell_height = $5, grid_offset_x = $6, grid_offset_y = $7, grid_visible = $8`,
		grid.Type, grid.CellWidth, grid.CellHeight, grid.OffsetX, grid.OffsetY, grid.Visible)
}

func (a *API) setFrame(w http.ResponseWriter, r *http.Request) error {
	var frame Frame
	if err := httpx.DecodeJSON(w, r, &frame); err != nil {
		return err
	}
	if !frame.valid() {
		return httpx.ErrInvalidValue
	}
	return a.updateScene(w, r, `UPDATE scenes SET frame_x = $3, frame_y = $4, frame_width = $5`, frame.X, frame.Y, frame.Width)
}

func (a *API) setRotation(w http.ResponseWriter, r *http.Request) error {
	// The frame turns along, so the displays keep showing the same part of the map.
	var body struct {
		Rotation int   `json:"rotation"`
		Frame    Frame `json:"frame"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	if !validRotation(body.Rotation) || !body.Frame.valid() {
		return httpx.ErrInvalidValue
	}
	return a.updateScene(w, r, `UPDATE scenes SET rotation = $3, frame_x = $4, frame_y = $5, frame_width = $6`,
		body.Rotation, body.Frame.X, body.Frame.Y, body.Frame.Width)
}

// updateScene runs an UPDATE whose $1 is the scene and $2 the campaign.
func (a *API) updateScene(w http.ResponseWriter, r *http.Request, update string, values ...any) error {
	ids, err := pathIDs(r, "campaignId", "sceneId")
	if err != nil {
		return err
	}
	campaignID, sceneID := ids[0], ids[1]
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		args := append([]any{sceneID, campaignID}, values...)
		scene, err := scanScene(tx.QueryRow(r.Context(), update+` WHERE id = $1 AND campaign_id = $2 RETURNING `+sceneColumns, args...))
		if err != nil {
			return err
		}
		c.toScene(sceneID, "scene.saved", scene)
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
}

func (a *API) deleteScene(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId", "sceneId")
	if err != nil {
		return err
	}
	campaignID, sceneID := ids[0], ids[1]
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		var deletedID string
		err := tx.QueryRow(r.Context(), `DELETE FROM scenes WHERE id = $1 AND campaign_id = $2 RETURNING id`, sceneID, campaignID).Scan(&deletedID)
		if err != nil {
			return err
		}
		c.toScene(sceneID, "scene.deleted", map[string]string{"id": sceneID})
		c.afterCommit(func() { a.files.Remove(campaignID, sceneID, thumbName(sceneID)) })
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
}

// saveFiles writes all files or, if one fails, none of them.
func (a *API) saveFiles(campaignID string, files map[string][]byte) error {
	var saved []string
	for name, data := range files {
		if err := a.files.Save(campaignID, name, data); err != nil {
			a.files.Remove(campaignID, saved...)
			return err
		}
		saved = append(saved, name)
	}
	return nil
}
