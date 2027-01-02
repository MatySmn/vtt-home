import { expect, it, vi } from 'vitest'
import { computed } from 'vue'
import { createPluginHost } from '~/plugin-api/host'
import type { Plugin } from '~/plugin-api/types'
import { usePlugins } from './usePlugins'

const plugin = (id: string, name: string): Plugin => ({ id, name, icon: '', description: '', about: '', preview: '', setup: () => {} })
const $pluginHost = createPluginHost([], [plugin('fog', 'Nebel'), plugin('areas', 'Flächen')], () => {})

// Nuxt imports these automatically. useI18n is missing, because it only exists inside of components.
vi.stubGlobal('computed', computed)
vi.stubGlobal('useNuxtApp', () => ({ $pluginHost, $i18n: { t: (key: string) => key, locale: { value: 'de' } } }))
vi.stubGlobal('useLiveStore', () => ({ state: { campaign: { settings: { plugins: { fog: { enabled: true } } } } } }))

it('works outside of components, as for the grid of a new scene', () => {
  const { enabled, optionalPlugins } = usePlugins()
  expect(enabled('fog')).toBe(true)
  expect(enabled('areas')).toBe(false)
  expect(optionalPlugins.value.map(({ name }) => name)).toEqual(['Flächen', 'Nebel'])
})
