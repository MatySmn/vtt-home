package campaign

import (
	"errors"
	"io"
	"net/http"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"vtt-home/internal/auth"
	"vtt-home/internal/httpx"
	"vtt-home/internal/images"
	"vtt-home/internal/realtime"
)

type API struct {
	db             *pgxpool.Pool
	hub            *realtime.Hub
	files          *images.Store
	downloader     *images.Downloader
	auth           *auth.Auth
	maxUploadBytes int64
}

func New(db *pgxpool.Pool, hub *realtime.Hub, files *images.Store, auth *auth.Auth, maxUploadBytes int64) *API {
	return &API{
		db:             db,
		hub:            hub,
		files:          files,
		downloader:     images.NewDownloader(maxUploadBytes),
		auth:           auth,
		maxUploadBytes: maxUploadBytes,
	}
}

func (a *API) Register(mux *http.ServeMux) {
	gm := func(pattern string, handler httpx.HandlerFunc) {
		mux.Handle(pattern, a.auth.RequireGM(handler))
	}
	const campaign = "/api/campaigns/{campaignId}"

	gm("GET /api/campaigns", a.listCampaigns)
	gm("POST /api/campaigns", a.createCampaign)
	gm("PUT "+campaign+"/name", a.renameCampaign)
	gm("DELETE "+campaign, a.deleteCampaign)
	gm("POST "+campaign+"/display-key", a.resetDisplayKey)
	gm("PUT "+campaign+"/live-scene", a.setLiveScene)
	gm("PUT "+campaign+"/settings", a.setSettings)
	gm("POST "+campaign+"/cover", a.setCover)
	gm("DELETE "+campaign+"/cover", a.removeCover)

	gm("POST "+campaign+"/folders", a.createFolder)
	gm("PUT "+campaign+"/folders/{folderId}/name", a.renameFolder)
	gm("PUT "+campaign+"/folders/{folderId}/parent", a.moveFolder)
	gm("DELETE "+campaign+"/folders/{folderId}", a.deleteFolder)

	gm("POST "+campaign+"/scenes", a.createScene)
	gm("PUT "+campaign+"/scenes/{sceneId}/name", a.renameScene)
	gm("PUT "+campaign+"/scenes/{sceneId}/grid", a.setGrid)
	gm("PUT "+campaign+"/scenes/{sceneId}/frame", a.setFrame)
	gm("PUT "+campaign+"/scenes/{sceneId}/rotation", a.setRotation)
	gm("PUT "+campaign+"/scenes/{sceneId}/folder", a.setSceneFolder)
	gm("DELETE "+campaign+"/scenes/{sceneId}", a.deleteScene)

	gm("POST "+campaign+"/token-images", a.createTokenImage)
	gm("PUT "+campaign+"/token-images/{imageId}/name", a.renameTokenImage)
	gm("PUT "+campaign+"/token-images/{imageId}/folder", a.setTokenImageFolder)
	gm("PUT "+campaign+"/token-images/{imageId}/player", a.setPlayer)
	gm("DELETE "+campaign+"/token-images/{imageId}", a.deleteTokenImage)

	gm("POST "+campaign+"/scenes/{sceneId}/tokens", a.createTokens)
	gm("PUT "+campaign+"/scenes/{sceneId}/numbers", a.renumberTokens)
	gm("PUT "+campaign+"/tokens/positions", a.moveTokens)
	gm("PUT "+campaign+"/tokens/{tokenId}/name", a.renameToken)
	gm("PUT "+campaign+"/tokens/{tokenId}/size", a.resizeToken)
	gm("PUT "+campaign+"/tokens/{tokenId}/number", a.setTokenNumber)
	gm("DELETE "+campaign+"/tokens/{tokenId}", a.deleteToken)

	gm("PUT "+campaign+"/plugins/{pluginId}/data", a.setCampaignPluginData)
	gm("PUT "+campaign+"/scenes/{sceneId}/plugins/{pluginId}/data", a.setScenePluginData)

	mux.HandleFunc("GET "+campaign+"/live", a.serveGM)
	mux.HandleFunc("GET /api/display/{key}/live", a.serveDisplay)
}

// pathIDs reads UUIDs from the path. Anything else cannot exist, so it is a 404.
func pathIDs(r *http.Request, names ...string) ([]string, error) {
	ids := make([]string, len(names))
	for i, name := range names {
		ids[i] = r.PathValue(name)
		if !isUUID(ids[i]) {
			return nil, httpx.ErrNotFound
		}
	}
	return ids, nil
}

// readUpload reads the "file" field of a multipart form, or loads the image
// from the address in the "url" field.
func (a *API) readUpload(w http.ResponseWriter, r *http.Request) ([]byte, error) {
	r.Body = http.MaxBytesReader(w, r.Body, a.maxUploadBytes)
	file, _, err := r.FormFile("file")
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		return nil, httpx.ErrFileTooLarge
	}
	if address := r.FormValue("url"); errors.Is(err, http.ErrMissingFile) && address != "" {
		return a.downloader.Download(r.Context(), address)
	}
	if err != nil {
		return nil, httpx.ErrBadRequest
	}
	defer file.Close()
	return io.ReadAll(file)
}

// notFound turns database errors that mean "this does not exist (in this
// campaign)" into ErrNotFound.
func notFound(err error) error {
	var pgErr *pgconn.PgError
	if errors.Is(err, pgx.ErrNoRows) || errors.As(err, &pgErr) && pgErr.Code == "23503" {
		return httpx.ErrNotFound
	}
	return err
}

func created(w http.ResponseWriter, body any) error {
	httpx.WriteJSON(w, http.StatusCreated, body)
	return nil
}

func noContent(w http.ResponseWriter) error {
	w.WriteHeader(http.StatusNoContent)
	return nil
}
