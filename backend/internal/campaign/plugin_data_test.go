package campaign

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"vtt-home/internal/db"
	"vtt-home/internal/db/dbtest"
	"vtt-home/internal/httpx"
	"vtt-home/internal/realtime"
)

func TestPluginDataReachesOnlyWhoMaySeeIt(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	if err := db.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	const (
		campaign = "00000000-0000-4000-8000-000000000001"
		other    = "00000000-0000-4000-8000-000000000002"
		live     = "00000000-0000-4000-8000-000000000003"
		prepared = "00000000-0000-4000-8000-000000000004"
	)
	const newScene = `INSERT INTO scenes (id, campaign_id, name, map_width, map_height, grid_cell_width, grid_cell_height, grid_offset_x, grid_offset_y,
		grid_visible, frame_x, frame_y, frame_width) VALUES ('`
	for _, statement := range []string{
		`INSERT INTO campaigns (id, name, display_key) VALUES ('` + campaign + `', 'Test', 'a'), ('` + other + `', 'Other', 'b')`,
		newScene + live + `', '` + campaign + `', 'Live', 10, 10, 1, 1, 0, 0, true, 5, 5, 10)`,
		newScene + prepared + `', '` + campaign + `', 'Prepared', 10, 10, 1, 1, 0, 0, true, 5, 5, 10)`,
		`UPDATE campaigns SET live_scene_id = '` + live + `' WHERE id = '` + campaign + `'`,
	} {
		if _, err := pool.Exec(ctx, statement); err != nil {
			t.Fatalf("%s: %v", statement, err)
		}
	}

	api := &API{db: pool, hub: realtime.NewHub()}
	mux := http.NewServeMux()
	mux.Handle("PUT /{campaignId}/{pluginId}", httpx.HandlerFunc(api.setCampaignPluginData))
	mux.Handle("PUT /{campaignId}/{sceneId}/{pluginId}", httpx.HandlerFunc(api.setScenePluginData))
	for _, request := range []struct {
		path, body string
		want       int
	}{
		{campaign + "/example", `{"of":"old"}`, http.StatusNoContent},
		{campaign + "/example", `{"of":"campaign"}`, http.StatusNoContent},
		{campaign + "/" + live + "/example", `{"of":"live"}`, http.StatusNoContent},
		{campaign + "/" + prepared + "/example", `{"of":"prepared"}`, http.StatusNoContent},
		{other + "/" + live + "/example", `{}`, http.StatusNotFound},
		{campaign + "/Not%20an%20id", `{}`, http.StatusNotFound},
		{campaign + "/example", `null`, http.StatusUnprocessableEntity},
		{campaign + "/example", `[]`, http.StatusBadRequest},
	} {
		response := httptest.NewRecorder()
		mux.ServeHTTP(response, httptest.NewRequest(http.MethodPut, "/"+request.path, strings.NewReader(request.body)))
		if response.Code != request.want {
			t.Errorf("PUT %s %s: got %d, want %d", request.path, request.body, response.Code, request.want)
		}
	}

	dataOf := func(snap snapshot, err error) string {
		if err != nil {
			t.Fatal(err)
		}
		var all []string
		for _, item := range snap.PluginData {
			all = append(all, string(item.Data))
		}
		return strings.Join(all, " ")
	}
	if got, want := dataOf(loadDisplaySnapshot(ctx, pool, campaign)), `{"of": "live"}`; got != want {
		t.Errorf("displays receive %s, want %s", got, want)
	}
	if got := dataOf(loadGMSnapshot(ctx, pool, campaign)); strings.Count(got, "of") != 3 || strings.Contains(got, "old") {
		t.Errorf("game masters receive %s, want the newest data of the campaign and both scenes", got)
	}
}
