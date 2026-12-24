import de from './locales/de.json'
import en from './locales/en.json'

// Both languages are small, so they are bundled instead of loaded on demand.
export default defineI18nConfig(() => ({
  legacy: false,
  fallbackLocale: 'en',
  messages: { en, de },
}))
