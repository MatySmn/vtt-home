# ADR-007: Admin login

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

vtt-home can run on a server that is reachable from the internet. Everything
except the shared display belongs to the game master, who can change and delete
all campaigns there. This has to be protected on every installation, without
depending on a setting that is easy to forget.

Mistakes in a login are easy to make and hard to notice. Nuxt cannot check a
login, because it only provides static files (see
[ADR-001](001-technology-stack.md)).

## Decision

One admin account with a username and a password protects the game master view.
Without the account, the game master view stays locked.

- **The backend checks the login.** The critical parts come from established
  libraries:

  | Task | Library |
  |---|---|
  | Password hashing with Argon2id | `alexedwards/argon2id` |
  | Sessions, stored in PostgreSQL | `alexedwards/scs` |
  | Limit of login attempts per address | `go-chi/httprate`, `go-chi/chi` |
  | Protection against requests from other websites | Go standard library |

- **The account is set in the terminal** with `just admin`, which also resets a
  forgotten password. Nobody can create an account over the network.
- **Passwords have at least 10 characters.** NIST SP 800-63B asks for 15
  without a second factor. vtt-home accepts shorter ones because it limits
  login attempts, and `just admin` can create a strong password.
- **Sessions last 30 days** and can be ended on the server. Signing out ends
  one, and changing the account ends all of them. Open live connections notice
  this within about 15 seconds.
- **The shared display needs no login.** It keeps using its secret link. Images
  of maps and tokens have addresses that cannot be guessed and need no login
  either, because the display loads them.

## Consequences

- Everyone has to create the account once, also when vtt-home only runs at home.
- Resetting the password requires access to the machine that runs vtt-home.
- The login does not encrypt the connection. On a server, vtt-home needs a
  reverse proxy with HTTPS that sets `X-Forwarded-Proto` and `X-Forwarded-For`.
- Without a reverse proxy, devices in the same private network can get around
  the limit of login attempts by making up an address.
- A second factor or more accounts require changing this ADR.
