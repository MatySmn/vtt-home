# AGENTS.md

Guidelines for coding agents working on vtt-home.

## Language

- All project code is written in English. This includes names of variables,
  functions, types, files and database objects.
- All code comments are written in English.

## Wiki

The wiki in `frontend/app/wiki/` explains features to users, see
[ADR-005](docs/adr/005-wiki.md). A plugin has its page in its own folder,
`frontend/plugins/<plugin-id>/wiki/`. With every change to a feature, check whether
the wiki has to change too, in English and German and in the same pull request:

- A new feature gets its own page if it needs explaining.
- For a changed feature, check every page that mentions it, not only its own.

Pages are short: what the feature is for, the steps, settings and keys, nothing
the app already makes clear. Bold text is only for names of buttons and
settings, written as in the app.

The texts of a plugin in the catalog, in the wiki and in its README follow
[Describing a plugin](docs/plugin-description.md).

## Pull requests

Titles and descriptions are written in English. A pull request covers one
topic.

**Title:** `type(area): Imperative summary`, for example
`feat(map): Pan with two-finger scroll`. Commit messages use the same format,
which follows [Conventional Commits](https://www.conventionalcommits.org/).

- **Type:** `feat` (new behavior), `fix` (bug fix), `docs`, `refactor` (same
  behavior), `test` or `chore` (maintenance, dependencies).
- **Area:** the part of the project that changes, such as `map`, `grid` or
  `backend`. Leave it out if the change has no clear area.
- **Summary:** name the effect, not the files. Keep the whole title below about
  70 characters.

**Description:** Write full sentences for a reader who knows the project but
not this change. Cover these points in this order, and leave out sections that
have nothing to say:

1. **Why** (no heading): the problem or need, and how it shows for the user.
2. **`## Changes`**: how it behaves now compared to before, and the approach.
   Explain what the diff does not show instead of listing files.
3. **`## Decisions and limits`**: trade-offs, side effects, known gaps and
   anything the reviewer should look at closely.

Add screenshots for visible changes and link related issues. The length follows
the change: a typo fix needs one sentence, a new feature several paragraphs.

## References

- Architecture decisions: [docs/adr/](docs/adr/)
- Colors and visual design: [DESIGN.md](DESIGN.md)
