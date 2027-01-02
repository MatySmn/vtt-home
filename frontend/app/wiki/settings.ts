import type { Plugin } from '~/plugin-api/types'

type Translate = (key: string) => string

export interface SettingText {
  label: string
  description: string
  options: { label: string, isDefault: boolean }[]
}

/** The settings of a plugin in words: the general ones, then those of each extension. */
export function describeSettings({ settings = [], extensions = [] }: Plugin, t: Translate): { title: string, settings: SettingText[] }[] {
  const textsOf = (extension?: string) => settings
    .filter(({ key, under }) => extensions.find(({ setting }) => setting === key || setting === under)?.setting === extension)
    .map((setting): SettingText => ({
      label: t(setting.label),
      description: setting.description ? t(setting.description) : '',
      options: setting.type === 'boolean'
        ? [true, false].map(isOn => ({ label: t(isOn ? 'wiki.on' : 'wiki.off'), isDefault: setting.default === isOn }))
        : setting.options.map(({ value, label }) => ({ label: t(label), isDefault: setting.default === value })),
    }))
  return [
    { title: extensions.length ? t('settings.sections.general') : '', settings: textsOf() },
    ...extensions.map(({ name, setting }) => ({ title: t(name), settings: textsOf(setting) })),
  ].filter(group => group.settings.length)
}

/** The same as plain text. It is not part of the Markdown, so the search would not find it otherwise. */
export function settingsText(plugin: Plugin, t: Translate): string {
  return describeSettings(plugin, t)
    .flatMap(group => group.settings)
    .map(({ label, description, options }) => `${label}: ${description} ${options.map(option => option.label).join(', ')}.`)
    .join(' ')
}
