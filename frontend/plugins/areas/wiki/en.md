<script setup lang="ts">
import UiIcon from '~/components/UiIcon.vue'
import WikiSettings from '~/components/WikiSettings.vue'
import { areasIcon, circle, cone, line, square } from '../icons'
</script>

# Areas

The plugin shows on the map where a spell or another effect applies. The game master sees at once which tokens are hit.

![A cone and a circle on a map, two tokens that are hit have a ring](../preview.svg)

## How it works {#how}

Another tool appears in the tool rail on the left: **Areas** (<UiIcon :icon="areasIcon" />), also with the key <kbd>F</kbd>. Its window offers four shapes: **Circle** (<UiIcon :icon="circle" />), **Cone** (<UiIcon :icon="cone" />), **Square** (<UiIcon :icon="square" />) and **Line** (<UiIcon :icon="line" />). Size and color are set there as well.

A click on the map places an area in the size that is set. When it is drawn by dragging, the size follows from the distance, and for a cone and a line also the direction. Areas snap to the grid, and their size is always a whole number of cells. Neither applies while <kbd>Alt</kbd> is held.

### Changing areas

An area is moved with the mouse. The handle at its edge changes its size and direction. After a click on an area, the window shows its values. It can be deleted there as well (<UiIcon icon="trash" />), or with the key <kbd>Del</kbd>. If no area is selected, **Delete all** removes all areas of the scene.

### Tokens that are hit

While the tool is active, tokens that are hit have a ring in the color of the area. This applies to the area that is being placed, is selected or lies under the mouse pointer. A token is hit when the area covers at least half of one of its cells. Only the game master sees the rings.

### View of the players

Areas also appear on the shared display. If **Visible to players** is off, only the game master sees the area, paler than the others.

## Settings {#settings}

<WikiSettings plugin="areas" />
