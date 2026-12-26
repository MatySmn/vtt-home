package campaign

import (
	"context"
	"net/http"

	"github.com/jackc/pgx/v5"

	"vtt-home/internal/httpx"
)

const tokenColumns = `id, scene_id, image_id, name, x, y, size, number, member,
	(SELECT is_player FROM token_images WHERE token_images.id = tokens.image_id)`

func scanToken(row pgx.Row) (Token, error) {
	var t Token
	err := row.Scan(&t.ID, &t.SceneID, &t.ImageID, &t.Name, &t.X, &t.Y, &t.Size, &t.Number, &t.Member, &t.IsPlayer)
	return t, err
}

// tokenRef identifies a removed token.
type tokenRef struct {
	ID      string `json:"id"`
	SceneID string `json:"sceneId"`
}

// createTokens places one or more tokens with the same image on a scene. They
// take their name from the image. Numbered monsters get the next number of the
// scene; several at once become a group.
func (a *API) createTokens(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId", "sceneId")
	if err != nil {
		return err
	}
	var body struct {
		ImageID   string  `json:"imageId"`
		Size      float64 `json:"size"`
		Numbered  bool    `json:"numbered"`
		Positions []struct {
			X float64 `json:"x"`
			Y float64 `json:"y"`
		} `json:"positions"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	if !isUUID(body.ImageID) {
		return httpx.ErrNotFound
	}
	if !validTokenSize(body.Size) || len(body.Positions) == 0 || len(body.Positions) > maxTokensAtOnce {
		return httpx.ErrInvalidValue
	}
	var xs, ys []float64
	for _, position := range body.Positions {
		if !finite(position.X, position.Y) {
			return httpx.ErrInvalidValue
		}
		xs, ys = append(xs, position.X), append(ys, position.Y)
	}
	campaignID, sceneID := ids[0], ids[1]
	var tokens []Token
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		var number *int
		if body.Numbered {
			monsters, err := sceneMonsters(r.Context(), tx, campaignID, sceneID)
			if err != nil {
				return err
			}
			number = ptr(nextNumber(monsters))
		}
		var err error
		tokens, err = collect(r.Context(), tx, scanToken, `
			INSERT INTO tokens (campaign_id, scene_id, image_id, name, x, y, size, number, member)
			SELECT $1, $2, id, name, place.x, place.y, $6,
				CASE WHEN NOT is_player THEN $7::integer END,
				CASE WHEN NOT is_player AND $7::integer IS NOT NULL AND cardinality($4::float8[]) > 1 THEN place.index - 1 END
			FROM token_images, unnest($4::float8[], $5::float8[]) WITH ORDINALITY AS place (x, y, index)
			WHERE id = $3 AND campaign_id = $1
			ORDER BY place.index
			RETURNING `+tokenColumns,
			campaignID, sceneID, body.ImageID, xs, ys, body.Size, number)
		if err != nil {
			return err
		}
		if len(tokens) == 0 {
			return httpx.ErrNotFound
		}
		for _, token := range tokens {
			c.toScene(sceneID, "token.saved", token)
		}
		return nil
	})
	if err != nil {
		return err
	}
	return created(w, tokens)
}

// setTokenNumber gives one monster the number the game master typed.
func (a *API) setTokenNumber(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId", "tokenId")
	if err != nil {
		return err
	}
	var body struct {
		Number *int `json:"number"`
		Member *int `json:"member"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	if !validNumber(body.Number, body.Member) {
		return httpx.ErrInvalidValue
	}
	campaignID, tokenID := ids[0], ids[1]
	return a.saveNumbers(w, r, campaignID, func(tx pgx.Tx) ([]*Token, error) {
		var sceneID string
		err := tx.QueryRow(r.Context(), `SELECT scene_id::text FROM tokens WHERE id = $1 AND campaign_id = $2`, tokenID, campaignID).Scan(&sceneID)
		if err != nil {
			return nil, err
		}
		monsters, err := sceneMonsters(r.Context(), tx, campaignID, sceneID)
		if err != nil {
			return nil, err
		}
		return setNumber(monsters, tokenID, body.Number, body.Member)
	})
}

// renumberTokens joins some monsters in a group, or gives each its own number.
func (a *API) renumberTokens(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId", "sceneId")
	if err != nil {
		return err
	}
	var body struct {
		TokenIDs []string `json:"tokenIds"`
		Grouped  bool     `json:"grouped"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	campaignID, sceneID := ids[0], ids[1]
	return a.saveNumbers(w, r, campaignID, func(tx pgx.Tx) ([]*Token, error) {
		monsters, err := sceneMonsters(r.Context(), tx, campaignID, sceneID)
		if err != nil {
			return nil, err
		}
		if body.Grouped {
			return formGroup(monsters, body.TokenIDs), nil
		}
		return numberEach(monsters, body.TokenIDs), nil
	})
}

// saveNumbers saves the tokens whose numbers were changed.
func (a *API) saveNumbers(w http.ResponseWriter, r *http.Request, campaignID string, renumber func(tx pgx.Tx) ([]*Token, error)) error {
	err := a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		changed, err := renumber(tx)
		if err != nil {
			return err
		}
		for _, token := range changed {
			if _, err := tx.Exec(r.Context(), `UPDATE tokens SET number = $2, member = $3 WHERE id = $1`, token.ID, token.Number, token.Member); err != nil {
				return err
			}
			c.toScene(token.SceneID, "token.saved", *token)
		}
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
}

// sceneMonsters returns the tokens of a scene that are not player characters.
func sceneMonsters(ctx context.Context, tx pgx.Tx, campaignID, sceneID string) ([]*Token, error) {
	tokens, err := collect(ctx, tx, scanToken, `SELECT `+tokenColumns+` FROM tokens WHERE scene_id = $1 AND campaign_id = $2`, sceneID, campaignID)
	var monsters []*Token
	for i := range tokens {
		if !tokens[i].IsPlayer {
			monsters = append(monsters, &tokens[i])
		}
	}
	return monsters, err
}

// moveTokens moves one or more tokens in one step, so a group sets off
// everywhere at the same time. Tokens deleted in the meantime are left out.
func (a *API) moveTokens(w http.ResponseWriter, r *http.Request) error {
	ids, err := pathIDs(r, "campaignId")
	if err != nil {
		return err
	}
	var body struct {
		Tokens []struct {
			ID string  `json:"id"`
			X  float64 `json:"x"`
			Y  float64 `json:"y"`
		} `json:"tokens"`
	}
	if err := httpx.DecodeJSON(w, r, &body); err != nil {
		return err
	}
	if len(body.Tokens) == 0 || len(body.Tokens) > maxTokensAtOnce {
		return httpx.ErrInvalidValue
	}
	var tokenIDs []string
	var xs, ys []float64
	for _, token := range body.Tokens {
		if !isUUID(token.ID) || !finite(token.X, token.Y) {
			return httpx.ErrInvalidValue
		}
		tokenIDs, xs, ys = append(tokenIDs, token.ID), append(xs, token.X), append(ys, token.Y)
	}
	campaignID := ids[0]
	err = a.write(r.Context(), campaignID, func(tx pgx.Tx, c *change) error {
		tokens, err := collect(r.Context(), tx, scanToken, `
			UPDATE tokens SET x = place.new_x, y = place.new_y
			FROM unnest($2::uuid[], $3::float8[], $4::float8[]) AS place (token_id, new_x, new_y)
			WHERE id = place.token_id AND campaign_id = $1
			RETURNING `+tokenColumns,
			campaignID, tokenIDs, xs, ys)
		if err != nil {
			return err
		}
		if len(tokens) == 0 {
			return httpx.ErrNotFound
		}
		for _, token := range tokens {
			c.toScene(token.SceneID, "token.saved", token)
		}
		return nil
	})
	if err != nil {
		return err
	}
	return noContent(w)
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
