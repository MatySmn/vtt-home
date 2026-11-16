# ADR-003: Interface languages

- **Status:** Accepted
- **Date:** 2026-11-16

## Context

vtt-home is meant for an international community, and the first groups using
it speak German. The interface should be usable in both languages.

## Decision

- The interface is available in English and German.
- English is the default and the fallback for missing translations.
- Translation happens in the frontend. Interface texts are stored as
  translation keys with one file per language, not written directly into
  components.
- The backend returns error codes instead of finished texts. The frontend
  turns them into messages in the selected language.
- The language follows the browser setting and can be changed in the
  settings.
- Plugins ship their own translations for both languages.
- Content created by users, such as names of campaigns, scenes or tokens, is
  not translated.

## Consequences

- Every new interface text needs an English and a German version.
- Switching the language takes effect immediately, without a server request.
- More languages can be added later by adding further translation files.
