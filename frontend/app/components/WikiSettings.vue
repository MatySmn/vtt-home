<script setup lang="ts">
import { describeSettings } from '~/wiki/settings'

// The settings of a plugin with everything there is to choose, as the plugin defines them.
const props = defineProps<{ plugin: string }>()

const { t } = useI18n()
const { optionalPlugins } = usePlugins()
const groups = computed(() => optionalPlugins.value.filter(({ id }) => id === props.plugin).flatMap(plugin => describeSettings(plugin, t)))
</script>

<template>
  <div>
    <i18n-t keypath="wiki.pluginSettings" tag="p">
      <template #settings>
        <strong>{{ t('settings.title') }}</strong>
      </template>
      <template #plugins>
        <strong>{{ t('settings.sections.plugins') }}</strong>
      </template>
    </i18n-t>
    <template v-for="group in groups" :key="group.title">
      <h3 v-if="group.title">
        {{ group.title }}
      </h3>
      <dl class="settings">
        <div v-for="setting in group.settings" :key="setting.label" class="setting">
          <dt>{{ setting.label }}</dt>
          <dd v-if="setting.description" class="description">
            {{ setting.description }}
          </dd>
          <dd class="options">
            <span v-for="option in setting.options" :key="option.label" class="option" :class="{ default: option.isDefault }">
              {{ option.label }}<span v-if="option.isDefault" class="visually-hidden"> ({{ t('wiki.default') }})</span>
            </span>
          </dd>
        </div>
      </dl>
    </template>
  </div>
</template>

<style scoped>
.settings {
  margin: 0;
  border-top: 1px solid var(--color-border);
}

.setting {
  display: grid;
  grid-template: auto 1fr / minmax(0, 1fr) 270px;
  column-gap: var(--space-4);
  padding: var(--space-3) 0;
  border-bottom: 1px solid var(--color-border);
}

dt {
  color: var(--color-text);
  font-weight: 600;
}

dd {
  margin: 0;
}

.description {
  color: var(--color-text-secondary);
}

.options {
  display: flex;
  flex-wrap: wrap;
  grid-area: 1 / 2 / span 2;
  align-content: start;
  gap: 6px;
}

.option {
  padding: 1px 10px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.default {
  border-color: var(--color-border-strong);
  background: var(--raise-hover);
  color: var(--color-text);
  font-weight: 600;
}

@media (max-width: 560px) {
  .setting {
    grid-template: none / minmax(0, 1fr);
  }

  .options {
    grid-area: auto;
    margin-top: var(--space-2);
  }
}
</style>
