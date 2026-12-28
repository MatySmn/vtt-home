export interface Point {
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

/** A rectangle by its top-left corner. */
export interface Rect extends Point, Size {}

export interface Campaign {
  id: string
  name: string
  /** Only game masters receive the display key. */
  displayKey?: string
  liveSceneId: string | null
  coverImageId: string | null
  settings: CampaignSettings
}

/** Settings of the core and the plugins, stored per campaign (see ADR-003). */
export interface CampaignSettings {
  plugins?: Record<string, { enabled?: boolean, values?: Record<string, unknown> }>
}

export interface CampaignSummary {
  id: string
  name: string
  sceneCount: number
  coverImageId: string | null
  openedAt: string | null
}

/** Squares, or hexagons with a corner (pointy) or a side (flat) at the top of the map. */
export type CellShape = 'square' | 'hex-pointy' | 'hex-flat'

/** Without a grid, tokens move freely and the cell size is the size of a token. */
export type GridType = CellShape | 'none'

/**
 * A grid of cells in map pixels. Width and height of the box around a cell are
 * measured separately. The offset is the top-left corner of one such box.
 */
export interface Grid {
  type: GridType
  cellWidth: number
  cellHeight: number
  offsetX: number
  offsetY: number
  visible: boolean
}

export type FolderKind = 'scene' | 'token'

export interface Folder {
  id: string
  kind: FolderKind
  parentId: string | null
  name: string
}

/**
 * The part of the map the displays show: its center in map pixels and its
 * width along the display's horizontal edge, which turns with the scene.
 */
export interface Frame {
  x: number
  y: number
  width: number
}

export interface Scene {
  id: string
  campaignId: string
  name: string
  folderId: string | null
  mapWidth: number
  mapHeight: number
  grid: Grid
  frame: Frame
  /** Clockwise in degrees: 0, 90, 180 or 270. */
  rotation: number
}

export interface TokenImage {
  id: string
  name: string
  folderId: string | null
  /** The image of a player character. All others are monsters. */
  isPlayer: boolean
}

/** A token's position is its center in map pixels; its size is in grid cells. */
export interface Token {
  id: string
  sceneId: string
  imageId: string
  name: string
  x: number
  y: number
  size: number
  /** Tells monsters apart. The members of a group share it. */
  number: number | null
  /** The place in a group, counted from 0 for "a". */
  member: number | null
  /** Taken from the image. Player characters show no number. */
  isPlayer: boolean
}

/** What a plugin saved for a scene, or for the whole campaign without one. */
export interface PluginData {
  pluginId: string
  sceneId: string | null
  data: object
}

export interface Viewport {
  width: number
  height: number
}
