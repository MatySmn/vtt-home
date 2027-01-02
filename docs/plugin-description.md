# Describing a plugin

Every plugin is described in the same order, so users find their way around
each of them. This applies to all three places:

| Place | Content |
|---|---|
| Catalog, where plugins are added to a campaign | Purpose, picture, how it works in a few sentences, extensions |
| Wiki page, `wiki/de.md` and `wiki/en.md` | Everything |
| `README.md` | The same text as the English wiki page, without the symbols |

## Order

1. **Purpose:** one or two sentences without a heading. What is the plugin for,
   and who benefits from it?
2. **Picture:** `preview.svg`, the same file in all three places. A drawing in
   16:9 of the plugin in use, without text, so it fits every language.
3. **How it works:** what appears in the app and how it is used, in the order in
   which users need it. Longer parts get a subheading.
4. **Extensions:** parts that have to be switched on, such as the rules of a game
   system. Each has its own subheading. Without extensions, this section is left
   out.
5. **Settings:** the general settings first, then those of each extension. The
   wiki shows them by itself, see [Settings](#settings). A plugin without
   settings of its own names the settings of the core that it follows. If there
   are none, this section is left out.

## Style

- Neutral and in the third person: "the game master", not "you". Steps are
  described instead of given as instructions.
- Exact terms: a value saved in the token list applies to "every wolf on the
  map", not to "tokens with the same image".
- Full sentences that read as one text. Lists only where there is something to
  list.
- Short, and only what the app does not already make clear.
- Buttons and settings are bold and named as in the app. In the wiki, their
  symbol follows in brackets.

## Settings

A setting is described once, where the plugin defines it: with its name, its
options, its default and one sentence. The app and the wiki show all of this from
there. On the wiki page, one line is enough:

```markdown
<WikiSettings plugin="id" />
```

The settings with `under` the switch of an extension appear below its heading.

For the sentence:

- It says what the setting does, starting with a verb. For a choice: "Sets how
  large the order is for the players." For a switch, what it does when it is on:
  "Shows in the order which round it is."
- It can only be understood in one way, and is checked against what the setting
  really does. "Larger when the players sit further away" sounds as if the size
  adapted by itself.
- It does not repeat the options, because they are shown next to it.
- It does not explain the feature behind the setting. What the D&D rules add is
  described under "Extensions".

The name has to be clear on its own as well: "Size of the order on the shared
display" instead of "Size on the shared display".

## Template

```markdown
# Name

Purpose in one or two sentences.

![What the picture shows](../preview.svg)

## How it works {#how}

What appears in the app and how it is used.

### A longer part

## Extensions {#extensions}

What the plugin can be adapted to.

### Name of the extension

What it adds.

## Settings {#settings}

<WikiSettings plugin="id" />
```

The German page uses the headings "Funktionsweise", "Erweiterungen" and
"Einstellungen" with the same anchors. The script block at the top of a wiki page
imports `WikiSettings` and `UiIcon`.

In the README, the anchors are left out and the picture is `preview.svg`. GitHub
cannot show `<WikiSettings>`, so the settings are a table there, with the default
in bold. A test checks that it matches the plugin:

```markdown
| Setting | Options | Description |
| --- | --- | --- |
| Show the round | **On**, Off | Shows in the order which round it is. |
| Size of the order on the shared display | **Small**, Medium, Large | Sets how large the order is for the players. |
```
