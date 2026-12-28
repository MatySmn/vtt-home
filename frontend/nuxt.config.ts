import { fileURLToPath } from 'node:url'
import Markdown from 'unplugin-vue-markdown/vite'
import { splitHeading } from './app/lib/wiki'

const brandDir = fileURLToPath(new URL('../assets', import.meta.url))
const backend = process.env.VTT_BACKEND ?? 'http://localhost:8080'

export default defineNuxtConfig({
  compatibilityDate: '2026-10-01',
  // The Go backend serves the generated files, so the app runs only in the browser.
  ssr: false,
  devtools: { enabled: false },
  modules: ['@pinia/nuxt', '@nuxtjs/i18n'],
  css: [
    '@fontsource-variable/signika',
    '~/assets/css/theme.css',
    '~/assets/css/base.css',
  ],
  app: {
    head: {
      title: 'vtt-home',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#120d0a' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },
  alias: { brand: brandDir },
  i18n: {
    locales: [
      { code: 'en', language: 'en', name: 'English' },
      { code: 'de', language: 'de', name: 'Deutsch' },
    ],
    defaultLocale: 'en',
    strategy: 'no_prefix',
    detectBrowserLanguage: { useCookie: true, cookieKey: 'vtt_locale', fallbackLocale: 'en' },
  },
  nitro: {
    // The brand icons live in /assets/icons at the repository root.
    publicAssets: [{ dir: `${brandDir}/icons`, baseURL: '/' }],
    devProxy: {
      '/api': { target: `${backend}/api`, ws: true },
      '/files': { target: `${backend}/files` },
    },
  },
  vite: {
    server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
    optimizeDeps: { include: ['pixi.js'] },
    // The wiki pages are Markdown files that become Vue components in the build.
    vue: { include: [/\.vue$/, /\.md$/] },
    plugins: [
      Markdown({
        headEnabled: false,
        // Turns `## Align by hand {#align}` into a heading with an anchor.
        markdownSetup: (markdown) => {
          markdown.core.ruler.before('inline', 'heading-anchors', ({ tokens }) => {
            tokens.forEach((token, index) => {
              const text = tokens[index + 1]
              if (token.type === 'heading_open' && text) {
                const { title, anchor } = splitHeading(text.content)
                text.content = title
                if (anchor) {
                  token.attrSet('id', anchor)
                }
              }
            })
          })
        },
      }),
      {
        // Vite watches files outside app/ one by one and can lose them when Docker's
        // sync replaces them. Watching the folders keeps hot reload for them.
        name: 'watch-outside-app',
        configureServer: (server) => {
          server.watcher.add(['./i18n', './plugins'].map(folder => fileURLToPath(new URL(folder, import.meta.url))))
        },
      },
    ],
  },
  typescript: {
    strict: true,
    // The plugins of vtt-home, see ADR-003.
    tsConfig: { include: ['../plugins/**/*'] },
  },
})
