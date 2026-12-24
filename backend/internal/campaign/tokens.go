package campaign

import (
	"net/http"

	"github.com/jackc/pgx/v5"

	"vtt-home/internal/httpx"
)

const tokenColumns = `id, scene_id, image_id, name, x, y, size`

func scanToken(row pgx.Row) (Token, error) {
	var t Token
	err := row.Scan(&t.ID, &t.SceneID, &t.ImageID, &t.Name, &t.X, &t.Y, &t.Size)
	return t, err
}

// tokenRef identifies a removed token.
type tokenRef struct {
	ID      string `json:"id"`
	SceneID string `json:"sceneId"`
}

// createToken places a token on a scene. It takes its name from the image.
func (a *API) createToken(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId", "sceneId")
	if err != nil {
		return err
	}
	var body struct {
		ImageID string  `json:"imageId"`
		X       float64 `json:"x"`
		Y       float64 `json:"y"`
		Size    float64 `json:"size"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	if !isUUID(body.ImageID) {
		return httpx.ErrNotFound
	}
	if !finite(body.X, body.Y) || !validTokenSize(body.Size) {
		return httpx.ErrInvalidValue
	}
	campaignID, sceneID := ids[0], ids[1]
	var token Token
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		var err error
		token, err = scanToken(tx.QueryRow(r.Context(), `
			INSERT INTO tokens (campaign_id, scene_id, image_id, name, x, y, size)
			SELECT $1, $2, id, name, $4, $5, $6 FROM token_images WHERE id = $3 AND campaign_id = $1
			RETURNING `+tokenColumns,
			campaignID, sceneID, body.ImageID, body.X, body.Y, body.Size))
		if err != nil {
			return err
		}
		c.toScene(sceneID, "token.saved", token)
		return nil
	})
	if err != nil {
		return err
	}
	return created(w, token)
}

func (a *API) moveToken(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		X float64 `json:"x"`
		Y float64 `json:"y"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	if !finite(body.X, body.Y) {
		return httpx.ErrInvalidValue
	}
	return a.updateToken(w, r, `UPDATE tokens SET x = $3, y = $4`, body.X, body.Y)
}

func (a *API) renameToken(w http.ResponseWriter, r *http.Request) error {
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
	return a.updateToken(w, r, `UPDATE tokens SET name = $3`, name)
}

func (a *API) resizeToken(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		Size float64 `json:"size"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	if !validTokenSize(body.Size) {
		return httpx.ErrInvalidValue
	}
	return a.updateToken(w, r, `UPDATE tokens SET size = $3`, body.Size)
}

// updateToken runs an UPDATE whose $1 is the token and $2 the campaign.
func (a *API) updateToken(w http.ResponseWriter, r *http.Request, update string, values ...any) error {
	ids, err := pathIDs(r, "campaignId", "tokenId")
	if err != nil {
		return err
	}
	campaignID, tokenID := ids[0], ids[1]
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		args := append([]any{tokenID, campaignID}, values...)
		token, err := scanToken(tx.QueryRow(r.Context(), update+` WHERE id = $1 AND campaign_id = $2 RETURNING `+tokenColumns, args...))
		if err != nil {
			return err
		}
		c.toScene(token.SceneID, "token.saved", token)
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
}

func (a *API) deleteToken(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId", "tokenId")
	if err != nil {
		return err
	}
	campaignID, tokenID := ids[0], ids[1]
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		var removed tokenRef
		err := tx.QueryRow(r.Context(), `DELETE FROM tokens WHERE id = $1 AND campaign_id = $2 RETURNING id::text, scene_id::text`,
			tokenID, campaignID).Scan(&removed.ID, &removed.SceneID)
		if err != nil {
			return err
		}
		c.toScene(removed.SceneID, "token.deleted", removed)
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
}
