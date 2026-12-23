package campaign

import (
	"context"
	"testing"

	"vtt-home/internal/db"
	"vtt-home/internal/db/dbtest"
)

// A folder must not move into itself or one of its subfolders.
func TestIsInsideFindsSubfolders(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	if err := db.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	const campaign, parent, child = "00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-0000000000a1", "00000000-0000-4000-8000-0000000000a2"
	for _, statement := range []string{
		`INSERT INTO campaigns (id, name, display_key) VALUES ('` + campaign + `', 'Test', 'key')`,
		`INSERT INTO folders (id, campaign_id, kind, name) VALUES ('` + parent + `', '` + campaign + `', 'scene', 'Dungeons')`,
		`INSERT INTO folders (id, campaign_id, kind, parent_id, name) VALUES ('` + child + `', '` + campaign + `', 'scene', '` + parent + `', 'Crypts')`,
	} {
		if _, err := pool.Exec(ctx, statement); err != nil {
			t.Fatal(err)
		}
	}
	cases := []struct {
		folder, ancestor string
		want             bool
	}{
		{child, parent, true},
		{parent, parent, true},
		{parent, child, false},
	}
	for _, c := range cases {
		got, err := isInside(ctx, pool, c.folder, c.ancestor)
		if err != nil {
			t.Fatal(err)
		}
		if got != c.want {
			t.Errorf("isInside(%s, %s) = %v, want %v", c.folder[len(c.folder)-2:], c.ancestor[len(c.ancestor)-2:], got, c.want)
		}
	}
}
