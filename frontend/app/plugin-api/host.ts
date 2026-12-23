import type { CampaignSettings } from '~/lib/types'
import type { Locale, MapLayer, MapTool, Messages, Plugin, SidePanel } from './types'

/** Remembers which plugin contributed something, so it can be switched off. */
export type Contribution<T> = T & { pluginId: string }

export interface PluginHost {
  /** Core features first, then the installed plugins. */
  plugins: { plugin: Plugin, core: boolean }[]
  tools: Contribution<MapTool>[]
  layers: Contribution<MapLayer>[]
  panels: Contribution<SidePanel>[]
}

type AddMessages = (locale: Locale, messages: Messages) => void

/**
 * Runs the setup of every plugin and collects what they register, sorted by
 * order. Conflicting ids or shortcuts are programming errors, so they throw.
 */
export function createPluginHost(corePlugins: Plugin[], plugins: Plugin[], addMessages: AddMessages): PluginHost {
  const host: PluginHost = { plugins: [], tools: [], layers: [], panels: [] }
  const ids = new Set<string>()
  const shortcuts = new Set<string>()
  const claim = (set: Set<string>, value: string, what: string) => {
    if (set.has(value)) {
      throw new Error(`Duplicate ${what}: ${value}`)
    }
    set.add(value)
  }

  const register = (plugin: Plugin, core: boolean) => {
    claim(ids, `plugin:${plugin.id}`, 'plugin id')
    host.plugins.push({ plugin, core })
    const pluginId = plugin.id
    plugin.setup({
      addTool: (tool) => {
        claim(ids, `tool:${tool.id}`, 'tool id')
        if (tool.shortcut) {
          claim(shortcuts, tool.shortcut.toLowerCase(), 'shortcut')
        }
        host.tools.push({ ...tool, pluginId })
      },
      addLayer: (layer) => {
        claim(ids, `layer:${layer.id}`, 'layer id')
        host.layers.push({ ...layer, pluginId })
      },
      addPanel: (panel) => {
        claim(ids, `panel:${panel.id}`, 'panel id')
        host.panels.push({ ...panel, pluginId })
      },
    })
    for (const [locale, messages] of Object.entries(plugin.messages ?? {})) {
      addMessages(locale as Locale, { plugins: { [plugin.id]: messages } })
    }
  }
  corePlugins.forEach(plugin => register(plugin, true))
  plugins.forEach(plugin => register(plugin, false))

  const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order
  host.tools.sort(byOrder)
  host.layers.sort(byOrder)
  host.panels.sort(byOrder)
  return host
}

/** Core features are always on; plugins only when the campaign switched them on. */
export function isEnabled(host: PluginHost, settings: CampaignSettings | undefined, pluginId: string): boolean {
  const entry = host.plugins.find(({ plugin }) => plugin.id === pluginId)
  return Boolean(entry && (entry.core || settings?.plugins?.[pluginId]?.enabled))
}

/** The campaign's value of a setting, or its default. */
export function settingValue(host: PluginHost, settings: CampaignSettings | undefined, pluginId: string, key: string): unknown {
  const stored = settings?.plugins?.[pluginId]?.values?.[key]
  if (stored !== undefined) {
    return stored
  }
  const plugin = host.plugins.find(entry => entry.plugin.id === pluginId)?.plugin
  return plugin?.settings?.find(setting => setting.key === key)?.default
}

/** Settings with one plugin's entry changed, leaving the rest as it is. */
export function withPluginSettings(
  settings: CampaignSettings,
  pluginId: string,
  change: { enabled?: boolean, values?: Record<string, unknown> },
): CampaignSettings {
  const current = settings.plugins?.[pluginId] ?? {}
  const values = { ...current.values, ...change.values }
  return {
    ...settings,
    plugins: { ...settings.plugins, [pluginId]: { ...current, ...change, values } },
  }
}
