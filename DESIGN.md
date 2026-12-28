# Design

Visual foundations of vtt-home.

## Colors

![vtt-home color palette](assets/design/palette.svg)

### Palette

| Step | Saffron | Espresso |
|---|---|---|
| 50 | `#fef8e7` | `#f4ebde` |
| 100 | `#fdefc8` | `#ebe0d0` |
| 200 | `#fbe09a` | `#dccdb9` |
| 300 | `#f9d270` | `#c8b8a4` |
| 400 | `#f8c85a` | `#94826f` |
| 500 | `#f4b324` | `#76634f` |
| 600 | `#d1920f` | `#5a4636` |
| 700 | `#a8740c` | `#3f2f25` |
| 800 | `#7e570c` | `#261c16` |
| 900 | `#573c0a` | `#1b1410` |
| 950 | `#2a1c03` | `#120d0a` |

- **Saffron** is the brand color and the color of primary actions.
- **Espresso** is the neutral scale: warm, dark browns for surfaces and warm
  cream for text.
- **Honey** (`saffron-300`) is the accent. It marks what players see, such as
  the live scene, the player view frame, pings and whose turn it is. On the map it always has a
  dark edge and a glow, so it shows on bright and dark maps alike.

### Semantic colors

| Role | Color |
|---|---|
| Success | `#7fae6a` |
| Warning | `#f08c2e` |
| Info | `#86aee0` |
| Danger | `#ff5f56` |

### Roles

| Role | Token |
|---|---|
| Primary | `saffron-500` |
| Primary hover | `saffron-400` |
| Text on primary | `saffron-950` |
| Accent | `saffron-300` |
| Background | `espresso-950` |
| Behind the map | black |
| Surface | `espresso-900` |
| Raised surface | `espresso-800` |
| Border | `espresso-700` |
| Strong border | `espresso-600` |
| Text | `espresso-50` |
| Secondary text | `espresso-300` |
| Muted text | `espresso-400` |

### Rules

- Text on saffron is always dark (`saffron-950`), never white.
- Saffron is used for the brand and primary actions. Large areas use espresso.
- Behind the map is plain black without a pattern, so nothing competes with it.
- Saffron lines on the map have a dark edge or a soft shadow, so they show on
  bright maps. The grid tool is the exception: a dark edge would look like the
  black lines printed on the map, so the map under the box is slightly dimmed
  instead.
- Numbers at tokens are neutral: cream on a dark badge, the same on both
  screens. Saffron and honey keep their meaning.

## Typography

- **Typeface:** Signika, shipped with the app, so no external font service is
  needed. Fallback: `system-ui`.
- **Sizes:** 12.5 px (small), 14 px (body), 17 px (headings), 24 px (titles).
- **Weights:** 400 for text, 600 for headings and buttons.

## Interface

- **Floating panels** over the map are dark, warm glass: `espresso-900` at
  88 %, a 1 px black border, a faint cream inner edge, a strong shadow and an
  8 px blur.
- **Shapes:** radii of 4, 6 and 8 px. Controls are 32 px high, 40 px on touch
  screens.
- **Accents have a fixed meaning.** Saffron marks what the game master is
  doing: the active tool, the selection, the current scene, the main button.
  Honey (`saffron-300`) marks what the players see: the live scene, the player
  view, pings, whose turn it is. It always has a glow or a dark edge, so it shows on bright maps.
- **Section titles** are small, uppercase and followed by a fading line.
- **Icons** are 24 × 24 with a 1.8 px round stroke (`frontend/app/lib/icons.ts`),
  drawn small: 15 px in small buttons, 17 px in buttons, 19 px in the tool rail.
  Plugin icons use the same style.
- **Quiet status.** A state such as "live" is a small dot and a word, not a
  badge. Rare actions such as stopping the live scene sit in menus and popovers.
- **Context beside the object, and only on purpose.** Options for tokens appear
  next to them after a right click or a double click. Selecting and moving
  bring up nothing.
- **Adding starts with the thing.** A button with a plus names what it creates,
  such as "New scene". The ways to get there, a file or a URL, appear together
  in the dialog it opens.
- **No permanent hint texts.** Help appears briefly where the action happens.

## Motion

Speed comes first. Motion shows where something went, and nothing ever waits
for it.

- **Act first.** A click takes effect at once, and the movement only follows.
  What is leaving takes no more clicks.
- **Nothing slips away under the pointer.** A button that opens and closes
  something stays where it is.
- **Short:** 140 ms to appear, 90 ms to leave, most of it in the first frames
  (`--motion`, `--motion-out` and `--ease-out` in `theme.css`).
- **Only as an answer to the game master's own action.** Lists do not move
  while searching, loading or when someone else changes something.
- **A row at a new place lights up** in saffron, for example after renaming a
  folder. Rows never fly across a list.
- **What is dragged hangs on the pointer as a whole.** The list makes room where
  it will land, and nothing flies after it when it is dropped.
- **No motion for frequent actions:** switching tabs or scenes, typing in the
  search, hovering in lists, dragging on the map.
