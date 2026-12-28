package auth

import (
	"context"
	"errors"
	"unicode/utf8"

	"github.com/alexedwards/argon2id"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// MinPasswordLength rules out the most common passwords. It is less than the 15
// characters of NIST SP 800-63B, because login attempts are limited.
const MinPasswordLength = 10

var (
	ErrNoUsername    = errors.New("the username is empty")
	ErrShortPassword = errors.New("the password is too short")
)

// hashParams follow the recommendation of RFC 9106 for servers with little memory.
var hashParams = &argon2id.Params{Memory: 64 * 1024, Iterations: 3, Parallelism: 4, SaltLength: 16, KeyLength: 32}

// AdminName returns the username of the admin account, or "" if there is no account yet.
func AdminName(ctx context.Context, db *pgxpool.Pool) (string, error) {
	var username string
	err := db.QueryRow(ctx, `SELECT username FROM admin`).Scan(&username)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	return username, err
}

// SetAdmin creates the admin account or replaces it, and ends all sessions.
func SetAdmin(ctx context.Context, db *pgxpool.Pool, username, password string) error {
	if username == "" {
		return ErrNoUsername
	}
	if utf8.RuneCountInString(password) < MinPasswordLength {
		return ErrShortPassword
	}
	hash, err := argon2id.CreateHash(password, hashParams)
	if err != nil {
		return err
	}
	return pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		_, err := tx.Exec(ctx, `INSERT INTO admin (username, password_hash) VALUES ($1, $2)
			ON CONFLICT (single) DO UPDATE SET username = EXCLUDED.username, password_hash = EXCLUDED.password_hash`, username, hash)
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `DELETE FROM sessions`)
		return err
	})
}
