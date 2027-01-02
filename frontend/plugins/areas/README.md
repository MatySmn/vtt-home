# Areas

The plugin shows on the map where a spell or another effect applies. The game
master sees at once which tokens are hit.

![A cone and a circle on a map, two tokens that are hit have a ring](preview.svg)

## How it works

Another tool appears in the tool rail on the left: **Areas**, also with the key
<kbd>F</kbd>. Its window offers four shapes: **Circle**, **Cone**, **Square**
and **Line**. Size and color are set there as well.

A click on the map places an area in the size that is set. When it is drawn by
dragging, the size follows from the distance, and for a cone and a line also the
direction. Areas snap to the grid, and their size is always a whole number of
cells. Neither applies while <kbd>Alt</kbd> is held.

### Changing areas

An area is moved with the mouse. The handle at its edge changes its size and
direction. After a click on an area, the window shows its values. It can be
deleted there as well, or with the key <kbd>Del</kbd>. If no area is selected,
**Delete all** removes all areas of the scene.

### Tokens that are hit

While the tool is active, tokens that are hit have a ring in the color of the
area. This applies to the area that is being placed, is selected or lies under
the mouse pointer. A token is hit when the area covers at least half of one of
its cells. Only the game master sees the rings.

### View of the players

Areas also appear on the shared display. If **Visible to players** is off, only
the game master sees the area, paler than the others.

## Settings

The plugin is added and set up in the campaign under **Settings** → **Plugins**.
The default of each setting is bold.

| Setting | Options | Description |
| --- | --- | --- |
| Unit | **Feet (5 ft per cell)**, Meters (1.5 m per cell), Cells | Sets the unit in which the sizes of areas are shown and entered. |
