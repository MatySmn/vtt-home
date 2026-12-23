// Package dbtest gives tests their own throwaway schema in the test database.
package dbtest

import (
	"context"
	"crypto/rand"
	"os"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Pool connects to VTT_TEST_DATABASE_URL and works in a fresh schema that
// is dropped afterwards. Without the variable the test is skipped.
func Pool(t *testing.T) *pgxpool.Pool {
	url := os.Getenv("VTT_TEST_DATABASE_URL")
	if url == "" {
		t.Skip("VTT_TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	schema := "test_" + rand.Text()[:12]
	admin, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(admin.Close)
	if _, err := admin.Exec(ctx, `CREATE SCHEMA `+schema); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { admin.Exec(ctx, `DROP SCHEMA `+schema+` CASCADE`) })

	config, err := pgxpool.ParseConfig(url)
	if err != nil {
		t.Fatal(err)
	}
	config.ConnConfig.RuntimeParams["search_path"] = schema
	pool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	return pool
}
