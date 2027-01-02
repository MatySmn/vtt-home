<script setup lang="ts">
import UiIcon from '~/components/UiIcon.vue'
import { areasIcon, circle, cone, line, square } from '../icons'
</script>

# Areas

The plugin shows on the map where a spell or another effect applies. The game master sees at once which tokens are hit.

![A cone and a circle on a map, two tokens that are hit have a ring](../preview.svg)

## How it works {#how}

Another tool appears in the tool rail on the left: **Areas** (<UiIcon :icon="areasIcon" />), also with the key <kbd>F</kbd>. Its window offers four shapes: **Circle** (<UiIcon :icon="circle" />), **Cone** (<UiIcon :icon="cone" />), **Square** (<UiIcon :icon="square" />) and **Line** (<UiIcon :icon="line" />). Once a shape is chosen, size and color are set there as well.

A click on the map places an area in the size that is set. When it is drawn by dragging, the size follows from the distance, and for a cone and a line also the direction. Areas snap to the grid, and their size is always a whole number of cells. Neither applies while <kbd>Alt</kbd> is held.

Once the area is placed, the tool switches to **Edit areas** (<UiIcon icon="select" />), and the new area is selected. For each further area, a shape is chosen again. <kbd>Esc</kbd> or a right click deselects a chosen shape without placing an area.

### Changing areas

While no shape is chosen, every area can be moved with the mouse. The handle at its edge changes its size and direction. After a click on an area, the window shows its values. It can be deleted there as well (<UiIcon icon="trash" />), or with the key <kbd>Del</kbd>. If no area is selected, **Delete all** removes all areas of the scene.

### Tokens that are hit

While the tool is active, tokens that are hit have a ring in the color of the area. This applies to the area that is being placed, is selected or lies under the mouse pointer. A token is hit when the area covers at least half of one of its cells. Only the game master sees the rings.

### View of the players

Areas also appear on the shared display. If **Visible to players** is off, only the game master sees the area, paler than the others.

## Settings {#settings}

The size of an area is shown in the unit of the campaign. This is set under **Settings** → **Board**, together with the **Size of a cell**.
