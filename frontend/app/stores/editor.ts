import { defineStore } from 'pinia'
import type { MapApi } from '~/plugin-api/types'

/** What the game master is doing right now. The current scene is in the URL. */
export const useEditorStore = defineStore('editor', () => {
  const toolId = ref('select')
  const selectedTokenIds = ref<string[]>([])
  /** The selected token if it is the only one. */
  const selectedTokenId = computed({
    get: () => (selectedTokenIds.value.length === 1 ? selectedTokenIds.value[0]! : null),
    set: (id: string | null) => (selectedTokenIds.value = id ? [id] : []),
  })
  const sidePanelOpen = ref(true)
  const map = shallowRef<MapApi | null>(null)

  return { toolId, selectedTokenIds, selectedTokenId, sidePanelOpen, map }
})
