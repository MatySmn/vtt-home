import { defineConfig } from 'vitest/config'

// The tests cover plain TypeScript modules only, so they run without Nuxt.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['app/**/*.test.ts', 'i18n/**/*.test.ts'],
  },
})
