# ADR-001: Technology stack

- **Status:** Accepted
- **Date:** 2026-11-16

## Context

vtt-home is rebuilt on the basis of a working prototype. It connects several
devices at the same time, such as the game master's screen, a shared display
and controllers, and keeps them in sync in real time. The map is rendered in
the browser. vtt-home can run on a single machine or on a server with several
users. Features are built as plugins (see [ADR-002](002-plugin-system.md)).

## Decision

| Area | Technology |
|---|---|
| Backend | Go |
| Database | PostgreSQL |
| Frontend | Nuxt with Vue 3 and TypeScript |
| State management | Pinia |
| Map rendering | PixiJS |
| Real-time sync | WebSockets |

- Nuxt runs as a single-page application without server-side rendering. Its
  output is static files that the Go backend serves.
- The backend provides the API, the WebSocket connections and file storage.

## Consequences

- Backend and frontend use two languages. The API contract between them has
  to be kept in sync.
- Nuxt's conventions shape the frontend structure, and Nuxt-specific APIs tie
  the frontend to Nuxt.
- Server-side rendering is not used. Public pages such as a project website
  would be built separately.
- Running vtt-home requires a PostgreSQL instance next to the backend.
