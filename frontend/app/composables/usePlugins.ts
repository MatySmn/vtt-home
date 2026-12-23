import { isEnabled, settingValue } from '~/plugin-api/host'

/** The plugin host, limited to what the current campaign has switched on. */
export function usePlugins() {
  const { $pluginHost } = useNuxtApp()
  const live = useLiveStore()
  const settings = () => live.state?.campaign.settings

  const enabled = (pluginId: string) => isEnabled($pluginHost, settings(), pluginId)
  const tools = computed(() => $pluginHost.tools.filter(tool => enabled(tool.pluginId)))
  const panels = computed(() => $pluginHost.panels.filter(panel => enabled(panel.pluginId)))
  const setting = (pluginId: string, key: string) => settingValue($pluginHost, settings(), pluginId, key)

  return { host: $pluginHost, tools, panels, enabled, setting }
}
