<script setup lang="ts">
import UiIcon from '~/components/UiIcon.vue'
import AlignDrawing from '../AlignDrawing.vue'
</script>

# Grid

The grid tells vtt-home where the cells of your map are. When it lies exactly on the map, tokens snap to the cells and have the right size.

Open it with <UiIcon icon="grid" /> in the toolbar on the left or by pressing <kbd>G</kbd>.

## New maps {#new-maps}

If a new map has a printed grid, vtt-home takes it over by itself. Most of the time there is nothing left to do. If the map has none, tokens move freely.

For maps you already have, use the **Detect grid** button in the grid window.

If you'd rather set up new maps yourself, switch off **Detect the grid automatically** in the campaign's **Settings**.

## Cell shape {#shape}

- <UiIcon icon="square" /> **Squares**
- <UiIcon icon="hexPointy" /> **Hexagons with a corner at the top**
- <UiIcon icon="hexFlat" /> **Hexagons with a flat top**
- <UiIcon icon="none" /> **No grid**, for example for world maps: tokens stay exactly where you drop them.

## Align by hand {#align}

<AlignDrawing />

1. Drag the box to a spot where the cells of the map are easy to see.
2. Drag the corners until the lines in the box lie on the lines of the map.
3. Check the edges of the map to see whether it fits there too. **Show grid** has to be on for this.

For the last few pixels, zoom in or use the arrow keys. <kbd>Shift</kbd> makes the steps bigger. If you already know the size of a cell, enter it under **Width** and **Height**.

<kbd>Esc</kbd> closes the grid window. Everything is saved automatically.

## Tokens and the grid {#tokens}

When you drop a token, it snaps to the nearest cell, even if the grid is hidden. Hold <kbd>Alt</kbd> to place a token freely. To always do that, switch off **Snap tokens to the grid** in the campaign's **Settings**.

For maps without a grid, set the **Token size** in the grid window.

## Show and hide the lines {#lines}

**Show grid** draws the lines over the map. If the map already has printed ones, you usually don't need them.

To hide the lines from the players only, switch off **Show the grid on the shared display** in the campaign's **Settings**.

## When something doesn't fit {#problems}

### The grid isn't detected

This happens when the lines are very faint or hidden by a pattern on the map. Align the grid by hand instead.

### The lines are next to the cells

Move the whole box until they fit. The size of the cells stays the same.

### It fits in one place but not further away

Then the size of the cells is slightly off. Change **Width** and **Height** in small steps until it fits everywhere. If that doesn't help, the map was probably scanned at an angle. Straighten it in an image editor and add it again.
