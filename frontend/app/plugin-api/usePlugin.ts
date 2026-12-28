import type { InjectionKey, Ref } from 'vue'
import { pluginDataKey, tokensOfScene } from '~/lib/live-state'
import { savePluginData } from '~/lib/plugin-data'
import type { Scene } from '~/lib/types'

/** The scene on the page. The pages with a map provide it. */
export const sceneKey: InjectionKey<Readonly<Ref<Scene | null>>> = Symbol('scene')

/**
 * What the panels and overlays of a plugin work with: the scene on the page,
 * the plugin's settings, and its saved data. Everyone who sees the scene
 * receives the scene data, but only game masters the campaign data.
 */
export function usePlugin<CampaignData extends object, SceneData extends object>(pluginId: string) {
  const live = useLiveStore()
  const editor = useEditorStore()
  const { setting } = usePlugins()
  const scene = inject(sceneKey, ref(null))

  const read = (sceneId: string | null) => live.state?.pluginData[pluginDataKey({ pluginId, sceneId })]?.data
  const save = (sceneId: string | null, data: object) => {
    if (live.state) {
      savePluginData(live.state.campaign.id, { pluginId, sceneId, data })
    }
  }

  const tokens = computed(() => (live.state && scene.value ? tokensOfScene(live.state, scene.value.id) : []))

  return {
    scene,
    campaignId: computed(() => live.state?.campaign.id ?? ''),
    tokens,
    /** What the game master has selected on the map. */
    selectedTokens: computed(() => tokens.value.filter(token => editor.selectedTokenIds.includes(token.id))),
    setting: (key: string) => setting(pluginId, key),
    campaignData: computed(() => read(null) as CampaignData | undefined),
    sceneData: computed(() => (scene.value ? read(scene.value.id) as SceneData | undefined : undefined)),
    saveCampaignData: (data: CampaignData) => save(null, data),
    saveSceneData: (data: SceneData) => scene.value && save(scene.value.id, data),
  }
}
