import type { CampaignSettings } from '~/lib/types'
import type { Feature, Locale, MapLayer, MapTool, Messages, Overlay, Plugin, SidePanel, TokenAction, TokenHighlight, TokenSetting } from './types'

/** Remembers which plugin contributed something, so it can be switched off. */
export type Contribution<T> = T & { pluginId: string }

export interface PluginHost {
  /** Core features first, then the installed plugins. */
  plugins: ({ plugin: Feature, core: true } | { plugin: Plugin, core: false })[]
  tools: Contribution<MapTool>[]
  layers: Contribution<MapLayer>[]
  panels: Contribution<SidePanel>[]
  overlays: Contribution<Overlay>[]
  highlights: Contribution<TokenHighlight>[]
  tokenActions: Contribution<TokenAction>[]
  tokenSettings: Contribution<TokenSetting>[]
}

type AddMessages = (locale: Locale, messages: Messages) => void

/**
 * Runs the setup of every plugin and collects what they register, sorted by
 * order. Conflicting ids or shortcuts are programming errors, so they throw.
 */
export function createPluginHost(corePlugins: Feature[], plugins: Plugin[], addMessages: AddMessages): PluginHost {
  const host: PluginHost = {
    plugins: [], tools: [], layers: [], panels: [], overlays: [], highlights: [], tokenActions: [], tokenSettings: [],
  }
  const ids = new Set<string>()
  const shortcuts = new Set<string>()
  const claim = (set: Set<string>, value: string, what: string) => {
    if (set.has(value)) {
      throw new Error(`Duplicate ${what}: ${value}`)
    }
    set.add(value)
  }

  const register = (entry: PluginHost['plugins'][number]) => {
    const { plugin } = entry
    claim(ids, `plugin:${plugin.id}`, 'plugin id')
    host.plugins.push(entry)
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
      addOverlay: (overlay) => {
        claim(ids, `overlay:${overlay.id}`, 'overlay id')
        host.overlays.push({ ...overlay, pluginId })
      },
      addHighlight: (highlight) => {
        claim(ids, `highlight:${highlight.id}`, 'highlight id')
        host.highlights.push({ ...highlight, pluginId })
      },
      addTokenAction: (action) => {
        claim(ids, `tokenAction:${action.id}`, 'token action id')
        host.tokenActions.push({ ...action, pluginId })
      },
      addTokenSetting: (setting) => {
        claim(ids, `tokenSetting:${setting.id}`, 'token setting id')
        host.tokenSettings.push({ ...setting, pluginId })
      },
    })
    for (const [locale, messages] of Object.entries(plugin.messages ?? {})) {
      addMessages(locale as Locale, { plugins: { [plugin.id]: messages } })
    }
  }
  corePlugins.forEach(plugin => register({ plugin, core: true }))
  plugins.forEach(plugin => register({ plugin, core: false }))

  const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order
  host.tools.sort(byOrder)
  host.layers.sort(byOrder)
  host.panels.sort(byOrder)
  host.overlays.sort(byOrder)
  host.tokenActions.sort(byOrder)
  host.tokenSettings.sort(byOrder)
  return host
}

/** Core features are always on; plugins only when the campaign added them. */
export function isEnabled(host: PluginHost, settings: CampaignSettings | undefined, pluginId: string): boolean {
  const entry = host.plugins.find(({ plugin }) => plugin.id === pluginId)
  return Boolean(entry && (entry.core || settings?.plugins?.[pluginId]?.enabled))
}

/** The campaign's value of a setting, or its default. */
export function settingValue(host: PluginHost, settings: CampaignSettings | undefined, pluginId: string, key: string): unknown {
  const stored = settings?.plugins?.[pluginId]?.values?.[key]
  const plugin = host.plugins.find(entry => entry.plugin.id === pluginId)?.plugin
  const setting = plugin?.settings?.find(candidate => candidate.key === key)
  // An option that a newer version no longer has counts as not chosen.
  const isGone = setting?.type === 'choice' && !setting.options.some(option => option.value === stored)
  return stored === undefined || isGone ? setting?.default : stored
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
