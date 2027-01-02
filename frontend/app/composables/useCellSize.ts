import { parseNumber, toCells, toLength } from '~/lib/cell-size'
import type { CellSize } from '~/lib/cell-size'

/**
 * Lengths on the map, for the core and for plugins. They are saved as a number
 * of cells, and shown and entered in the unit of the campaign.
 */
export function useCellSize() {
  const { $i18n } = useNuxtApp()
  const { setting } = usePlugins()
  const cellSize = computed(() => setting('core.grid', 'cellSize') as CellSize)

  return {
    /** The short name of the unit, such as "ft". */
    unit: computed(() => $i18n.t(`units.short.${cellSize.value.unit}`)),
    /** The length of some cells as a number in the unit. */
    format: (cells: number) => toLength(cells, cellSize.value).toLocaleString($i18n.locale.value, { useGrouping: false }),
    /** The cells of a length that was typed in. */
    parse: (text: string) => toCells(parseNumber(text), cellSize.value),
  }
}
