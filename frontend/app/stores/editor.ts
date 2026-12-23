import { defineStore } from 'pinia'
import type { MapApi } from '~/plugin-api/types'

/** What the game master is doing right now. The current scene is in the URL. */
export const useEditorStore = defineStore('editor', () => {
  const toolId = ref('select')
  const selectedTokenId = ref<string | null>(null)
  const map = shallowRef<MapApi | null>(null)

  return { toolId, selectedTokenId, map }
})
