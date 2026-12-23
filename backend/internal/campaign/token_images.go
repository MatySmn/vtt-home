package campaign

import (
	"net/http"

	"github.com/jackc/pgx/v5"

	"vtt-home/internal/httpx"
	"vtt-home/internal/images"
)

const tokenImageColumns = `id, name, folder_id::text`

func scanTokenImage(row pgx.Row) (TokenImage, error) {
	var image TokenImage
	err := row.Scan(&image.ID, &image.Name, &image.FolderID)
	return image, err
}

func (a *API) createTokenImage(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId")
	if err != nil {
		return err
	}
	campaignID, imageID := ids[0], newID()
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
	img, _, err := images.Prepare(data, images.TokenEdge, 0)
	if err != nil {
		return err
	}
	if err := a.files.Save(campaignID, imageID, img.Data); err != nil {
		return err
	}

	image := TokenImage{ID: imageID, Name: name, FolderID: folderID}
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		if err := checkFolder(r.Context(), tx, campaignID, tokenFolder, folderID); err != nil {
			return err
		}
		_, err := tx.Exec(r.Context(), `INSERT INTO token_images (id, campaign_id, name, folder_id) VALUES ($1, $2, $3, $4)`,
			imageID, campaignID, name, folderID)
		if err != nil {
			return err
		}
		c.toGM("tokenImage.saved", image)
		return nil
	})
	if err != nil {
		a.files.Remove(campaignID, imageID)
		return err
	}
	return created(w, image)
}

func (a *API) renameTokenImage(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId", "imageId")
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
	campaignID, imageID := ids[0], ids[1]
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		image, err := scanTokenImage(tx.QueryRow(r.Context(),
			`UPDATE token_images SET name = $3 WHERE id = $1 AND campaign_id = $2 RETURNING `+tokenImageColumns, imageID, campaignID, name))
		if err != nil {
			return err
		}
		c.toGM("tokenImage.saved", image)
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
}

// deleteTokenImage also removes the tokens that use the image.
func (a *API) deleteTokenImage(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId", "imageId")
	if err != nil {
		return err
	}
	campaignID, imageID := ids[0], ids[1]
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		rows, err := tx.Query(r.Context(), `DELETE FROM tokens WHERE image_id = $1 AND campaign_id = $2 RETURNING id::text, scene_id::text`,
			imageID, campaignID)
		if err != nil {
			return err
		}
		removed, err := pgx.CollectRows(rows, pgx.RowToStructByPos[tokenRef])
		if err != nil {
			return err
		}
		var deletedID string
		err = tx.QueryRow(r.Context(), `DELETE FROM token_images WHERE id = $1 AND campaign_id = $2 RETURNING id`, imageID, campaignID).Scan(&deletedID)
		if err != nil {
			return err
		}
		for _, token := range removed {
			c.toScene(token.SceneID, "token.deleted", token)
		}
		c.toGM("tokenImage.deleted", map[string]string{"id": imageID})
		c.afterCommit(func() { a.files.Remove(campaignID, imageID) })
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
}
