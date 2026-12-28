-- The account that protects the game master view. There is only one.
CREATE TABLE admin (
    single        boolean PRIMARY KEY DEFAULT true CHECK (single),
    username      text NOT NULL,
    password_hash text NOT NULL
);

-- Everyone who is signed in, in the form the session library expects
-- (github.com/alexedwards/scs/pgxstore).
CREATE TABLE sessions (
    token  text PRIMARY KEY,
    data   bytea NOT NULL,
    expiry timestamptz NOT NULL
);

CREATE INDEX sessions_expiry_idx ON sessions (expiry);
