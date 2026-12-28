import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// The tests cover plain TypeScript modules only, so they run without Nuxt.
// Modules that use auto-imports need them as globals, see grid-tool.test.ts.
export default defineConfig({
  resolve: {
    alias: { '~': fileURLToPath(new URL('app', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['app/**/*.test.ts', 'i18n/**/*.test.ts', 'plugins/**/*.test.ts'],
  },
})
