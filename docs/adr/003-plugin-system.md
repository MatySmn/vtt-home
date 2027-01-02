# ADR-003: Plugin system

- **Status:** Accepted
- **Date:** 2026-11-16

## Context

The prototype implements every feature directly in the main code. Many of
these features are only relevant to some groups, for example fog of war,
rule-specific conditions or importing from external sources.
Built into the core, they make the code harder to maintain and the interface
more crowded for groups that don't need them.

vtt-home is meant to be used by different groups with different needs. Each
group should be able to choose which features it uses.

## Decision

vtt-home consists of a small core and plugins.

- The scope of the core is defined in [ADR-002](002-core-scope.md).
- Features beyond that are built as plugins.
- Plugins attach to the core only through defined extension points, such as
  tools, map layers, sidebar panels, token actions and settings. They don't
  reach into the core directly.
- What several plugins need is part of the core, such as the size of a cell and
  the unit of lengths. Plugins use it instead of bringing a setting of their own.
- Plugins are added per campaign, on the campaign's settings page. A catalog
  lists all installed plugins and shows what each one does before it is added:
  its purpose, a picture and a short explanation.
- The settings page only lists the plugins a campaign has added, each with its
  own settings. The core's own settings appear there in the same way.
- Every plugin has its own README with its purpose, how it works, its extensions
  and its settings. Catalog, wiki page and README describe a plugin in the same
  order, see [Describing a plugin](../plugin-description.md).
- Plugins that ship with vtt-home live in `frontend/plugins/<plugin-id>/`,
  together with their README. The main README lists them and links to each one.
  `frontend/app/plugins/` is not used for them, because Nuxt loads the files in
  there as its own plugins.

The first plugins ship with vtt-home itself. Support for third-party plugins
follows once the extension points have proven stable. It will get its own ADR.

## Consequences

- A longer list of installed plugins does not make the settings of a campaign
  longer.
- The core stays small, and features can be developed and tested in isolation.
- Every new feature first needs an extension point. This takes more design
  work up front than adding code directly.
- Because built-in plugins use the same extension points as future third-party
  plugins, opening the system later doesn't require a rewrite.
- Until third-party plugins are supported, extension points can still change
  freely.
- The backend needs a generic way to store plugin data, so that plugins don't
  require changes to the backend (see [ADR-006](006-plugin-data.md)).
- Each plugin's purpose is documented, which keeps its scope clear and helps
  users decide whether to add it.
