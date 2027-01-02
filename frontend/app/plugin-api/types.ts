import type { Component } from 'vue'
import type { Container } from 'pixi.js'
import type { Camera, Insets } from '~/map/camera'
import type { CellSize } from '~/lib/cell-size'
import type { LiveState } from '~/lib/live-state'
import type { Point, Scene, Size, Token, TokenImage } from '~/lib/types'

/**
 * The extension points of vtt-home (see ADR-003). The core registers its own
 * tools, layers, panels and settings through them, exactly like a plugin.
 *
 * Labels are translation keys. Icons are SVG path data in the style of the core
 * icons: a 24 × 24 box, drawn with a 1.8 px round stroke.
 */
export interface Feature {
  id: string
  /** Translation key of the name. */
  name: string
  settings?: SettingDefinition[]
  /** Translations, available under `plugins.<id>.` in each language. */
  messages?: Partial<Record<Locale, Messages>>
  setup: (context: PluginContext) => void
}

/** A feature outside the core. Before a campaign adds it, the catalog shows what it does. */
export interface Plugin extends Feature {
  settings?: (SwitchSetting | ChoiceSetting)[]
  icon: string
  /** Translation key of one sentence: what the plugin is for. */
  description: string
  /** Translation key of two or three sentences: how it works. */
  about: string
  /** Parts that have to be switched on, such as the rules of a game system. The name and description are translation keys. */
  extensions?: {
    /** The key of the switch. Settings under it belong to the extension. */
    setting: string
    name: string
    description: string
  }[]
  /** Address of preview.svg, a drawing in 16:9 of the plugin in use. */
  preview: string
}

export type Locale = 'en' | 'de'

export interface Messages {
  [key: string]: string | Messages
}

/** A setting a campaign can change on its settings page. */
export type SettingDefinition = SwitchSetting | ChoiceSetting | CellSizeSetting

interface SettingBase {
  key: string
  label: string
  /** One sentence on what it does. The app lists the options itself. */
  description?: string
  /** The key of a switch of the same plugin. The setting only shows up while that is on. */
  under?: string
}

export interface SwitchSetting extends SettingBase {
  type: 'boolean'
  default: boolean
}

export interface ChoiceSetting extends SettingBase {
  type: 'choice'
  /** The labels are translation keys. */
  options: { value: string, label: string }[]
  default: string
}

/** What one cell measures. Only the core has it, and everything that shows lengths uses it through useCellSize. */
export interface CellSizeSetting extends SettingBase {
  type: 'cellSize'
  default: CellSize
}

export interface PluginContext {
  addTool: (tool: MapTool) => void
  addLayer: (layer: MapLayer) => void
  addPanel: (panel: SidePanel) => void
  addOverlay: (overlay: Overlay) => void
  addHighlight: (highlight: TokenHighlight) => void
  addTokenAction: (action: TokenAction) => void
  addTokenSetting: (setting: TokenSetting) => void
}

export type MapViewKind = 'gm' | 'display'

/** A tool in the game master's tool rail. */
export interface MapTool {
  id: string
  order: number
  icon: string
  label: string
  /** A single letter that activates the tool. */
  shortcut?: string
  /** Shown next to the tool rail while the tool is active. */
  panel?: Component
  onActivate?: (map: MapApi) => void
  onDeactivate?: (map: MapApi) => void
  /** Returns a drag to take over the pointer, or nothing to let the map pan. */
  onPointerDown?: (pointer: MapPointer, map: MapApi) => PointerDrag | void
  /** Called when the pointer is held still. Most core tools ping here. */
  onLongPress?: (pointer: MapPointer, map: MapApi) => void
  /** Called for a right click. Dragging with the right button moves the map instead. */
  onContextMenu?: (pointer: MapPointer, map: MapApi) => void
  /** Called when a mouse moves over the map without a button pressed, and with null when it leaves. */
  onHover?: (pointer: MapPointer | null, map: MapApi) => void
  /** Called for keys pressed while the map has focus. Returns true if handled. */
  onKeyDown?: (event: KeyboardEvent, map: MapApi) => boolean
}

/** A drag ends without another call when the tool or the scene changes. Tools clean up in onDeactivate. */
export interface PointerDrag {
  /** Holding still does not become a long press, for corners that are placed slowly and exactly. */
  exact?: boolean
  move: (pointer: MapPointer) => void
  end: (pointer: MapPointer) => void
  cancel: () => void
}

export interface MapPointer {
  /** Position on the map, in map pixels. */
  world: Point
  /** Position on the screen, relative to the map's top-left corner. */
  screen: Point
  altKey: boolean
  shiftKey: boolean
  /** Ctrl, or ⌘ on a Mac: adds to a selection. */
  multiKey: boolean
  /** A finger instead of a mouse, trackpad or pen. */
  touch: boolean
}

/** Something drawn on the map, in map pixels ('world') or screen pixels ('screen'). */
export interface MapLayer {
  id: string
  order: number
  views: MapViewKind[]
  space: 'world' | 'screen'
  create: (map: MapApi) => LayerInstance
}

export interface LayerInstance {
  container: Container
  destroy?: () => void
}

/** A tab in the game master's side panel. */
export interface SidePanel {
  id: string
  order: number
  icon: string
  label: string
  component: Component
}

/**
 * Something small that stays in sight over the map. For the game master it
 * stands in the middle of the top row, on the shared display it places itself.
 * The component gets the props of OverlayProps.
 */
export interface Overlay {
  id: string
  order: number
  views: MapViewKind[]
  component: Component
}

export interface OverlayProps {
  view: MapViewKind
}

/** Makes tokens stand out on the map, for the game master and on the shared display. */
export interface TokenHighlight {
  id: string
  /** The IDs of the tokens. Runs again when something it reads changes. */
  tokens: (map: MapApi) => string[]
}

/**
 * A button in the card of the selected tokens. The component gets the props of
 * TokenActionProps and shows a TokenActionButton, or nothing if it does not apply.
 */
export interface TokenAction {
  id: string
  order: number
  component: Component
}

export interface TokenActionProps {
  tokens: Token[]
}

/**
 * Something to set for a token in the list, so every token placed from it has
 * it already. The component gets the props of TokenSettingProps and shows a
 * TokenSettingRow.
 */
export interface TokenSetting {
  id: string
  order: number
  component: Component
}

export interface TokenSettingProps {
  image: TokenImage
}

/** What tools, layers and panels can see and do on the map. */
export interface MapApi {
  readonly view: MapViewKind
  readonly campaignId: string
  readonly scene: Scene | null
  readonly state: LiveState | null
  readonly camera: Camera
  readonly viewport: Size
  /** The edges of the viewport that floating panels cover. */
  readonly insets: Insets
  /** The value of a plugin's setting in this campaign. */
  setting: (pluginId: string, key: string) => unknown
  /** What a plugin saved for the scene. */
  sceneData: (pluginId: string) => object | undefined
  /** What a plugin saved for the campaign. The shared display does not receive it. */
  campaignData: (pluginId: string) => object | undefined
  /** The tokens that plugins highlight right now. */
  readonly highlightedTokens: ReadonlySet<string>
  screenToWorld: (point: Point) => Point
  worldToScreen: (point: Point) => Point
  /** Converts a point in page coordinates, or returns null outside the map. */
  clientToWorld: (clientX: number, clientY: number) => Point | null
  requestRender: () => void
  /** Calls frame with t from 0 to 1 over the duration, rendering each frame. */
  animate: (durationMs: number, frame: (t: number) => void) => void
  onCameraChange: (listener: () => void) => () => void
  /** Glides to the new view. The camera arrives within the next frames, not at once. */
  zoomBy: (factor: number) => void
  /** Glides to the whole map, like zoomBy. */
  fitMap: () => void
}
