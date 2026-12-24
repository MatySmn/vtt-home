import { corePlugins } from '~/features'
import { createPluginHost } from '~/plugin-api/host'
import type { Plugin } from '~/plugin-api/types'

// Installed plugins are added here. None ship yet.
const installedPlugins: Plugin[] = []

// Starts the plugin host with the core features. This is a Nuxt plugin; the
// vtt-home plugin API lives in ~/plugin-api.
export default defineNuxtPlugin({
  name: 'vtt-plugin-host',
  dependsOn: ['i18n:plugin'],
  setup(nuxtApp) {
    const pluginHost = createPluginHost(corePlugins, installedPlugins, (locale, messages) => {
      nuxtApp.$i18n.mergeLocaleMessage(locale, messages)
    })
    return { provide: { pluginHost } }
  },
})
