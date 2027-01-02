import { expect, it, vi } from 'vitest'
import { computed, reactive } from 'vue'
import type { CellSize } from '~/lib/cell-size'
import { useCellSize } from './useCellSize'

const settings = reactive<Record<string, CellSize>>({ 'core.grid.cellSize': { amount: 1.5, unit: 'meters' } })
const locale = reactive({ value: 'de' })

// Nuxt imports these automatically.
vi.stubGlobal('computed', computed)
vi.stubGlobal('useNuxtApp', () => ({ $i18n: { t: (key: string) => key, locale } }))
vi.stubGlobal('usePlugins', () => ({ setting: (plugin: string, key: string) => settings[`${plugin}.${key}`] }))

it('shows and reads lengths in the unit of the campaign', () => {
  const { unit, format, parse } = useCellSize()
  expect([unit.value, format(3), parse('4,5')]).toEqual(['units.short.meters', '4,5', 3])
  locale.value = 'en'
  expect(format(3)).toBe('4.5')
  settings['core.grid.cellSize'] = { amount: 5, unit: 'feet' }
  expect([unit.value, format(300), parse('20')]).toEqual(['units.short.feet', '1500', 4])
})
