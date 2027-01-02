# ADR-002: Core scope

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

vtt-home consists of a core and plugins (see [ADR-003](003-plugin-system.md)).
Without a clear boundary, features move into the core one by one until it is as
large and tangled as the prototype. The core should contain only what a game
master and the players need at minimum to play on a map together.

## Decision

The core provides:

- **Campaigns** that group everything a game master prepares for one group.
  Each has a cover image and a settings page for its core settings and
  plugins.
- **Scenes** made from one uploaded map image. One scene per campaign is live
  and shown to the players. The game master can prepare other scenes while
  one is live.
- **Nested folders** for scenes and token images.
- **A grid** of squares or hexagons, or none, so tokens move freely. New scenes
  automatically take over the grid printed on the map, or have none if none is
  found. A grid can also be aligned by fitting a box to a few cells of the map,
  and be shown or hidden, also only on the shared display. Each campaign sets
  what one cell measures, for example 5 feet or 1.5 meters.
- **Tokens** from an image library per campaign. They can be placed, moved
  with snapping to the grid, renamed, resized and removed. Several can be
  selected and then moved, resized or removed together. Monsters get a number
  per scene, and the members of a group share one and have a letter each.
  Player characters have no number.
- **A player view** per scene: the part of the map that the shared display
  shows.
- **Map rotation** in quarter turns per scene, so a map can face the players
  at the table or fill a display of another shape. Token images stay upright.
- **A ping** that briefly marks a point on the map for everyone.
- **Two views:** the game master view and a read-only shared display that is
  opened through a secret link.
- **A login** with one admin account that protects the game master view (see
  [ADR-007](007-admin-login.md)).
- **Interface languages** (see [ADR-004](004-interface-languages.md)).
- **The plugin host** with its extension points.

Everything else is not part of the core, for example additional control
devices, hidden tokens, fog of war, measuring, conditions, initiative, token
templates, importers, area effects, undo and further user accounts.

## Consequences

- The core stays small enough to be finished, understood and kept stable.
- Common features are missing until their plugin exists.
- New kinds of devices, such as a controller for players, need new extension
  points. They are added together with the first plugin that uses them.
- Moving a feature into the core or out of it requires changing this ADR.
