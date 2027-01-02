# ADR-005: Wiki for explaining features

- **Status:** Accepted
- **Date:** 2026-12-25

## Context

Some features need an explanation, for example how to align the grid with a
map. The interface itself stays quiet and shows no permanent hint texts. A
tour on the first start comes at the wrong time: many people skip it, and it is
gone when a question comes up later.

## Decision

vtt-home explains its features in a wiki that is part of the app.

- Every instance serves the wiki under `/wiki`, in the same version as the app
  and without an internet connection. It has a table of contents and a search.
- The start page, the campaign menu and the campaign settings link to the wiki.
  A tool can link to its own page with a small info button in its window. There
  is no permanent link on the map.
- The wiki covers only features where an explanation helps. Each has its own
  page under its name, even if that is only a sentence or two.
- Pages explain what a feature does and how to use it, not how it works
  internally.
- Pages are short: what the feature is for, the steps, then its settings and
  keys. What the interface already makes clear is left out.
- Pages are Markdown files in English and German, stored in
  `frontend/app/wiki/`. Both versions have the same sections. A plugin brings
  its own page in `frontend/plugins/<plugin-id>/wiki/`, and the table of
  contents lists it under "Plugins".
- The settings of a plugin are not written into its page. The wiki shows them as
  the plugin defines them, with their options and the default.
- Pictures are drawings instead of screenshots, so they fit both languages and
  contain no third-party maps.
- A change to how a feature is used includes the change to its wiki page.

## Consequences

- Help is there when it is needed, and the interface stays free of it.
- The wiki always matches the version of the app that is running.
- Every page has to be written and maintained in two languages.
- Tests make sure that no page or section is missing in a language and that
  names of buttons and settings match the interface. Whether the text is still
  correct has to be checked in the review.
