package db

import (
	"context"
	"testing"

	"vtt-home/internal/db/dbtest"
)

func TestMigrationsRunOnceAndKeepCampaignsConsistent(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	for range 2 {
		if err := Migrate(ctx, pool); err != nil {
			t.Fatal(err)
		}
	}

	const campaign, scene = "00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"
	statements := []string{
		`INSERT INTO campaigns (id, name, display_key) VALUES ('` + campaign + `', 'Test', 'key')`,
		`INSERT INTO scenes (id, campaign_id, name, map_width, map_height, grid_cell_width, grid_cell_height, grid_offset_x, grid_offset_y,
			grid_visible, frame_x, frame_y, frame_width) VALUES ('` + scene + `', '` + campaign + `', 'Crypt', 10, 10, 1, 1, 0, 0, true, 5, 5, 10)`,
		`UPDATE campaigns SET live_scene_id = '` + scene + `'`,
		`DELETE FROM scenes WHERE id = '` + scene + `'`,
	}
	for _, statement := range statements {
		if _, err := pool.Exec(ctx, statement); err != nil {
			t.Fatalf("%s: %v", statement, err)
		}
	}
	var liveScene *string
	if err := pool.QueryRow(ctx, `SELECT live_scene_id::text FROM campaigns`).Scan(&liveScene); err != nil {
		t.Fatal(err)
	}
	if liveScene != nil {
		t.Error("deleting the live scene did not clear it")
	}
	if _, err := pool.Exec(ctx, `DELETE FROM campaigns`); err != nil {
		t.Fatal(err)
	}
}
