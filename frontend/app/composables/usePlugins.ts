import { isEnabled, settingValue } from '~/plugin-api/host'

/** The plugin host, limited to what the current campaign has added. */
export function usePlugins() {
  const { $pluginHost } = useNuxtApp()
  const { t, locale } = useI18n()
  const live = useLiveStore()
  const settings = () => live.state?.campaign.settings

  const enabled = (pluginId: string) => isEnabled($pluginHost, settings(), pluginId)
  /** The plugins outside the core, added or not. */
  const optionalPlugins = computed(() => $pluginHost.plugins
    .flatMap(entry => (entry.core ? [] : [entry.plugin]))
    .sort((a, b) => t(a.name).localeCompare(t(b.name), locale.value)))
  const tools = computed(() => $pluginHost.tools.filter(tool => enabled(tool.pluginId)))
  const panels = computed(() => $pluginHost.panels.filter(panel => enabled(panel.pluginId)))
  const overlays = computed(() => $pluginHost.overlays.filter(overlay => enabled(overlay.pluginId)))
  const tokenActions = computed(() => $pluginHost.tokenActions.filter(action => enabled(action.pluginId)))
  const tokenSettings = computed(() => $pluginHost.tokenSettings.filter(item => enabled(item.pluginId)))
  const setting = (pluginId: string, key: string) => settingValue($pluginHost, settings(), pluginId, key)

  return { host: $pluginHost, optionalPlugins, tools, panels, overlays, tokenActions, tokenSettings, enabled, setting }
}
