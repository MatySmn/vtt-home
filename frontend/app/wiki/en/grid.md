<script setup lang="ts">
import UiIcon from '~/components/UiIcon.vue'
import AlignDrawing from '../AlignDrawing.vue'
</script>

# Grid

The grid sets where tokens snap on the map. On new maps it is detected automatically.

## Align by hand {#align}

If the grid doesn't fit, open it with <UiIcon icon="grid" /> or <kbd>G</kbd>.

<AlignDrawing />

1. Choose squares (<UiIcon icon="square" />), hexagons (<UiIcon icon="hexPointy" /> <UiIcon icon="hexFlat" />) or **No grid** (<UiIcon icon="none" />). Without a grid, tokens move freely.
2. Drag the box onto a few cells of the map.
3. Drag the corners until the lines match.

If it is still off at the edge of the map, change **Width** and **Height** in small steps.

## Settings {#settings}

In the campaign under **Settings** → **Board**.

**Size of a cell** sets how much a cell measures, at first 5 feet. Plugins show lengths in the unit that is chosen there. With **Cells only**, they are counted in cells.

The other settings are on at first.

| Setting | When off |
| --- | --- |
| **Detect the grid automatically** | You align new maps yourself. |
| **Snap tokens to the grid** | Tokens stay where you drop them. |
| **Show the grid on the shared display** | Only you see the lines. |

## Keys {#keys}

| Key | Effect |
| --- | --- |
| <kbd>G</kbd> | Opens the grid. |
| <kbd>Arrow keys</kbd> | Move the grid a little, with <kbd>Shift</kbd> a bit more. |
| <kbd>Alt</kbd> while dragging | Places a token freely, without snapping. |
