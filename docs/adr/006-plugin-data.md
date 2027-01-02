# ADR-006: Plugin data

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

Plugins need to save more than their settings. The initiative plugin, for
example, saves who fights and whose turn it is. This has to survive reloading,
reach every open window at once and also appear on the shared display.

According to [ADR-003](003-plugin-system.md), plugins must not require changes
to the backend. The backend therefore cannot know what their data means. At the
same time, the shared display must not receive anything the players should not
know, such as the content of a prepared scene.

## Decision

The backend stores one JSON object per plugin, for the whole campaign or for a
single scene.

- Saving replaces the whole object. The backend only checks that it is a JSON
  object.
- Changes reach all open windows over the existing live connection.
- Where data is stored decides who receives it. Data of the campaign goes only
  to the game master. Data of a scene also goes to the shared display while
  that scene is live. Plugins keep what players should not see in the campaign.
- Data of a scene is deleted with the scene, and all data with the campaign.
  Removing a plugin from a campaign keeps its data and settings, so they are
  back when it is added again.
- Plugins read and save their data through `usePlugin` in
  `frontend/app/plugin-api/`. A change shows at once and is saved in the
  background. If saving fails, the last saved state comes back.

## Consequences

- New plugins can save data without a migration or a new endpoint.
- Plugins have to cope with data from older versions of themselves, because
  the backend cannot convert it.
- References to tokens are not checked. A plugin has to ignore tokens that no
  longer exist.
- If two windows of the game master change the data of the same plugin at the
  same moment, the last change counts.
- Plugin data suits small amounts such as a turn order, not files or large
  collections.
