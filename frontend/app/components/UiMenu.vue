<script setup lang="ts">
import type { IconName } from '~/lib/icons'

export interface MenuItem {
  label: string
  icon?: IconName
  danger?: boolean
  select: () => void
}

const props = withDefaults(defineProps<{
  items: MenuItem[]
  label: string
  icon?: IconName
}>(), { icon: 'more' })

const open = ref(false)
const trigger = ref<HTMLElement>()
const menu = ref<HTMLElement>()
const position = ref({ top: 0, right: 0 })

async function show() {
  const rect = trigger.value!.getBoundingClientRect()
  position.value = { top: rect.bottom + 4, right: window.innerWidth - rect.right }
  open.value = true
  await nextTick()
  const height = menu.value?.offsetHeight ?? 0
  if (rect.bottom + 4 + height > window.innerHeight) {
    position.value.top = Math.max(4, rect.top - 4 - height)
  }
  menu.value?.querySelector('button')?.focus()
}

function hide(returnFocus = true) {
  open.value = false
  if (returnFocus) {
    trigger.value?.querySelector('button')?.focus()
  }
}

function choose(item: MenuItem) {
  hide()
  item.select()
}

function onKeyDown(event: KeyboardEvent) {
  const buttons = [...(menu.value?.querySelectorAll('button') ?? [])]
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
  if (event.key === 'Escape') {
    hide()
  }
  else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    const step = event.key === 'ArrowDown' ? 1 : -1
    buttons[(index + step + buttons.length) % buttons.length]?.focus()
  }
  else {
    return
  }
  event.preventDefault()
}

function onOutsidePointer(event: PointerEvent) {
  if (!menu.value?.contains(event.target as Node) && !trigger.value?.contains(event.target as Node)) {
    hide(false)
  }
}

watch(open, (isOpen) => {
  if (isOpen) {
    document.addEventListener('pointerdown', onOutsidePointer, true)
  }
  else {
    document.removeEventListener('pointerdown', onOutsidePointer, true)
  }
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutsidePointer, true))
</script>

<template>
  <span ref="trigger" class="trigger">
    <UiIconButton
      :icon="props.icon"
      :label="label"
      size="sm"
      tooltip="left"
      aria-haspopup="menu"
      :aria-expanded="open"
      @click.stop="open ? hide() : show()"
    />
  </span>
  <Teleport to="body">
    <Transition name="pop">
      <div
        v-if="open"
        ref="menu"
        class="menu"
        role="menu"
        :aria-label="label"
        :style="{ top: `${position.top}px`, right: `${position.right}px` }"
        @keydown="onKeyDown"
      >
        <button
          v-for="item in items"
          :key="item.label"
          type="button"
          role="menuitem"
          class="item"
          :class="{ danger: item.danger }"
          @click="choose(item)"
        >
          <UiIcon v-if="item.icon" :icon="item.icon" :size="16" />
          {{ item.label }}
        </button>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.trigger {
  display: inline-flex;
}

.menu {
  position: fixed;
  z-index: 50;
  display: flex;
  flex-direction: column;
  min-width: 190px;
  padding: var(--space-1);
  border: 1px solid #000;
  border-radius: var(--radius-lg);
  background: var(--glass-strong);
  box-shadow: var(--shadow-float), inset 0 0 0 1px var(--glass-edge);
}

.item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  height: 32px;
  padding: 0 var(--space-2);
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  text-align: left;
}

.item:hover,
.item:focus-visible {
  outline: none;
  background: var(--raise-hover);
}

.danger {
  color: var(--color-danger);
}
</style>
