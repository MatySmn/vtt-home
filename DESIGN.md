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
- **Cream** (`#efe0c2`) is the accent. It marks what players see, such as the
  live scene, the player view frame and pings.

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
| Accent | Cream |
| Background | `espresso-950` |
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
