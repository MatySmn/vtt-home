package campaign

import (
	"context"
	"net/http"

	"github.com/jackc/pgx/v5"

	"vtt-home/internal/httpx"
)

const folderColumns = `id, kind, parent_id::text, name`

func scanFolder(row pgx.Row) (Folder, error) {
	var f Folder
	err := row.Scan(&f.ID, &f.Kind, &f.ParentID, &f.Name)
	return f, err
}

func (a *API) createFolder(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId")
	if err != nil {
		return err
	}
	var body struct {
		Kind     string  `json:"kind"`
		ParentID *string `json:"parentId"`
		Name     string  `json:"name"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	if body.Kind != sceneFolder && body.Kind != tokenFolder {
		return httpx.ErrInvalidValue
	}
	name, err := cleanName(body.Name)
	if err != nil {
		return err
	}
	parentID, err := optionalID(body.ParentID)
	if err != nil {
		return err
	}
	campaignID := ids[0]
	var folder Folder
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		if err := checkFolder(r.Context(), tx, campaignID, body.Kind, parentID); err != nil {
			return err
		}
		folder, err = scanFolder(tx.QueryRow(r.Context(),
			`INSERT INTO folders (campaign_id, kind, parent_id, name) VALUES ($1, $2, $3, $4) RETURNING `+folderColumns,
			campaignID, body.Kind, parentID, name))
		if err != nil {
			return err
		}
		c.toGM("folder.saved", folder)
		return nil
	})
	if err != nil {
		return err
	}
	return created(w, folder)
}

func (a *API) renameFolder(w http.ResponseWriter, r *http.Request) error {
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
	return a.updateFolder(w, r, func(ctx context.Context, tx pgx.Tx, campaignID string, folder Folder) (Folder, error) {
		return scanFolder(tx.QueryRow(ctx, `UPDATE folders SET name = $2 WHERE id = $1 RETURNING `+folderColumns, folder.ID, name))
	})
}

// moveFolder puts a folder into another folder of the same kind, or to the
// top level. A folder cannot move into itself or one of its subfolders.
func (a *API) moveFolder(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		ParentID *string `json:"parentId"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	parentID, err := optionalID(body.ParentID)
	if err != nil {
		return err
	}
	return a.updateFolder(w, r, func(ctx context.Context, tx pgx.Tx, campaignID string, folder Folder) (Folder, error) {
		if err := checkFolder(ctx, tx, campaignID, folder.Kind, parentID); err != nil {
			return Folder{}, err
		}
		if parentID != nil {
			inside, err := isInside(ctx, tx, *parentID, folder.ID)
			if err != nil {
				return Folder{}, err
			}
			if inside {
				return Folder{}, httpx.ErrInvalidValue
			}
		}
		return scanFolder(tx.QueryRow(ctx, `UPDATE folders SET parent_id = $2 WHERE id = $1 RETURNING `+folderColumns, folder.ID, parentID))
	})
}

func (a *API) updateFolder(w http.ResponseWriter, r *http.Request, update func(context.Context, pgx.Tx, string, Folder) (Folder, error)) error {
	ids, err := pathIDs(r, "campaignId", "folderId")
	if err != nil {
		return err
	}
	campaignID, folderID := ids[0], ids[1]
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		folder, err := loadFolder(r.Context(), tx, campaignID, folderID)
		if err != nil {
			return err
		}
		if folder, err = update(r.Context(), tx, campaignID, folder); err != nil {
			return err
		}
		c.toGM("folder.saved", folder)
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
}

// deleteFolder moves the folder's contents up one level, then deletes it.
func (a *API) deleteFolder(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId", "folderId")
	if err != nil {
		return err
	}
	campaignID, folderID := ids[0], ids[1]
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		ctx := r.Context()
		folder, err := loadFolder(ctx, tx, campaignID, folderID)
		if err != nil {
			return err
		}
		subfolders, err := collect(ctx, tx, scanFolder,
			`UPDATE folders SET parent_id = $2 WHERE parent_id = $1 RETURNING `+folderColumns, folderID, folder.ParentID)
		if err != nil {
			return err
		}
		for _, subfolder := range subfolders {
			c.toGM("folder.saved", subfolder)
		}
		if err := a.moveFolderContents(ctx, tx, c, folder); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `DELETE FROM folders WHERE id = $1`, folderID); err != nil {
			return err
		}
		c.toGM("folder.deleted", map[string]string{"id": folderID})
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
}

func (a *API) moveFolderContents(ctx context.Context, tx pgx.Tx, c *change, folder Folder) error {
	if folder.Kind == sceneFolder {
		scenes, err := collect(ctx, tx, scanScene,
			`UPDATE scenes SET folder_id = $2 WHERE folder_id = $1 RETURNING `+sceneColumns, folder.ID, folder.ParentID)
		for _, scene := range scenes {
			c.toScene(scene.ID, "scene.saved", scene)
		}
		return err
	}
	images, err := collect(ctx, tx, scanTokenImage,
		`UPDATE token_images SET folder_id = $2 WHERE folder_id = $1 RETURNING `+tokenImageColumns, folder.ID, folder.ParentID)
	for _, image := range images {
		c.toGM("tokenImage.saved", image)
	}
	return err
}

func loadFolder(ctx context.Context, q querier, campaignID, folderID string) (Folder, error) {
	return scanFolder(q.QueryRow(ctx, `SELECT `+folderColumns+` FROM folders WHERE id = $1 AND campaign_id = $2`, folderID, campaignID))
}

// checkFolder accepts no folder, or a folder of the given kind in the campaign.
func checkFolder(ctx context.Context, q querier, campaignID, kind string, folderID *string) error {
	if folderID == nil {
		return nil
	}
	var exists bool
	err := q.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM folders WHERE id = $1 AND campaign_id = $2 AND kind = $3)`,
		*folderID, campaignID, kind).Scan(&exists)
	if err == nil && !exists {
		return httpx.ErrInvalidValue
	}
	return err
}

// isInside reports whether folderID is ancestorID or lies somewhere below it.
func isInside(ctx context.Context, q querier, folderID, ancestorID string) (bool, error) {
	var inside bool
	err := q.QueryRow(ctx, `
		WITH RECURSIVE path AS (
			SELECT id, parent_id FROM folders WHERE id = $1
			UNION ALL
			SELECT f.id, f.parent_id FROM folders f JOIN path p ON f.id = p.parent_id
		)
		SELECT EXISTS (SELECT 1 FROM path WHERE id = $2)`, folderID, ancestorID).Scan(&inside)
	return inside, err
}

// setFolder files a scene or token image into a folder, or to the top level.
func (a *API) setFolder(w http.ResponseWriter, r *http.Request, kind string, idParam string) error {
	ids, err := pathIDs(r, "campaignId", idParam)
	if err != nil {
		return err
	}
	var body struct {
		FolderID *string `json:"folderId"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	folderID, err := optionalID(body.FolderID)
	if err != nil {
		return err
	}
	campaignID, itemID := ids[0], ids[1]
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		ctx := r.Context()
		if err := checkFolder(ctx, tx, campaignID, kind, folderID); err != nil {
			return err
		}
		if kind == sceneFolder {
			scene, err := scanScene(tx.QueryRow(ctx,
				`UPDATE scenes SET folder_id = $3 WHERE id = $1 AND campaign_id = $2 RETURNING `+sceneColumns, itemID, campaignID, folderID))
			if err == nil {
				c.toScene(scene.ID, "scene.saved", scene)
			}
			return err
		}
		image, err := scanTokenImage(tx.QueryRow(ctx,
			`UPDATE token_images SET folder_id = $3 WHERE id = $1 AND campaign_id = $2 RETURNING `+tokenImageColumns, itemID, campaignID, folderID))
		if err == nil {
			c.toGM("tokenImage.saved", image)
		}
		return err
	})
	if err != nil {
		return err
	}
	return noContent(w)
}

func (a *API) setSceneFolder(w http.ResponseWriter, r *http.Request) error {
	return a.setFolder(w, r, sceneFolder, "sceneId")
}

func (a *API) setTokenImageFolder(w http.ResponseWriter, r *http.Request) error {
	return a.setFolder(w, r, tokenFolder, "imageId")
}

// formFolder reads the optional folder of an upload.
func formFolder(r *http.Request) (*string, error) {
	id := r.FormValue("folderId")
	return optionalID(&id)
}
