import { api, campaignPath, uploadForm } from '~/lib/api'
import type { ImageSource } from '~/lib/api'
import { saveChange } from '~/lib/pending-changes'
import type { TokenNumber } from '~/lib/numbering'
import type { Point, Rect, Token, TokenImage } from '~/lib/types'
import { attempt, optimistic } from '../optimistic'
import { positionsPath, savePosition } from './positions'

/** Tokens on their way to a new place: existing ones (moves) or new ones from the library. */
export interface TokenPreview {
  imageId: string
  size: number
  /** Where the token will land: snapped to the grid unless snapping is off. */
  target: Point
  /** Where the other tokens of a new group will land. */
  others?: Point[]
  /** The free pointer position, where a lifted copy follows the pointer. */
  pointer: Point
  /** Where existing tokens will land, by ID: the dragged one and those that move along. */
  moves?: Map<string, Point>
  /** Where the dragged token started. */
  origin?: Point
}

export const tokenPreview = ref<TokenPreview | null>(null)

/**
 * The token that shows the options of the selection beside it. They only open
 * on purpose, so selecting and moving tokens never brings up anything.
 */
export const inspected = shallowRef<{ tokenId: string, byKey: boolean } | null>(null)

/** The rectangle that is being drawn around tokens to select them, in map pixels. */
export const selectionArea = ref<Rect | null>(null)

export const TOKEN_SIZES = [0.5, 1, 2, 3, 4]

export async function addTokenImage(campaignId: string, source: ImageSource, folderId: string | null = null, signal?: AbortSignal): Promise<TokenImage> {
  const image = await api.post<TokenImage>(`${campaignPath(campaignId)}/token-images`, uploadForm(source, folderId), signal)
  // The event with the new image may arrive later.
  const { state } = useLiveStore()
  if (state?.campaign.id === campaignId) {
    state.tokenImages[image.id] ??= image
  }
  return image
}

export function renameTokenImage(campaignId: string, image: TokenImage, name: string) {
  return optimistic(
    () => {
      const previous = image.name
      image.name = name
      return () => (image.name = previous)
    },
    () => api.put(`${campaignPath(campaignId)}/token-images/${image.id}/name`, { name }),
  )
}

export function deleteTokenImage(campaignId: string, image: TokenImage) {
  return attempt(() => api.delete(`${campaignPath(campaignId)}/token-images/${image.id}`))
}

/** Marks the image of a player character, or of a monster, in the whole campaign. */
export function setPlayer(campaignId: string, imageId: string, isPlayer: boolean) {
  const { state } = useLiveStore()
  const marked = [state?.tokenImages[imageId], ...Object.values(state?.tokens ?? {}).filter(token => token.imageId === imageId)]
  const mark = (value: boolean) => marked.forEach(item => item && (item.isPlayer = value))
  return optimistic(
    () => {
      mark(isPlayer)
      return () => mark(!isPlayer)
    },
    () => api.put(`${campaignPath(campaignId)}/token-images/${imageId}/player`, { isPlayer }),
  )
}

/** Places one token, or several as a group. */
export function placeTokens(campaignId: string, sceneId: string, imageId: string, positions: Point[], numbered: boolean): Promise<Token[] | null> {
  return attempt(() => api.post<Token[]>(`${campaignPath(campaignId)}/scenes/${sceneId}/tokens`, { imageId, positions, size: 1, numbered }))
}

export function moveToken(campaignId: string, token: Token, { x, y }: Point) {
  saveChange('tokens', token, positionsPath(campaignId), { x, y }, () => savePosition(campaignId, token.id, { x, y }))
}

export function renameToken(campaignId: string, token: Token, name: string) {
  return changeToken(campaignId, token, { name }, 'name')
}

export function resizeToken(campaignId: string, token: Token, size: number) {
  return changeToken(campaignId, token, { size }, 'size')
}

export function setTokenNumber(campaignId: string, token: Token, number: TokenNumber) {
  return changeToken(campaignId, token, number, 'number')
}

/** Joins monsters in a group with one number, or gives each a number of its own. */
export function renumberTokens(campaignId: string, sceneId: string, tokens: Token[], grouped: boolean) {
  return attempt(() => api.put(`${campaignPath(campaignId)}/scenes/${sceneId}/numbers`, { tokenIds: tokens.map(token => token.id), grouped }))
}

export function deleteToken(campaignId: string, token: Token) {
  const tokens = useLiveStore().state?.tokens
  return optimistic(
    () => {
      delete tokens?.[token.id]
      return () => tokens && (tokens[token.id] = token)
    },
    () => api.delete(`${campaignPath(campaignId)}/tokens/${token.id}`),
  )
}

function changeToken(campaignId: string, token: Token, change: Partial<Token>, field: string) {
  saveChange('tokens', token, `${campaignPath(campaignId)}/tokens/${token.id}/${field}`, change)
}
