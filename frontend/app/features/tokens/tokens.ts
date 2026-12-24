import { api, campaignPath, uploadForm } from '~/lib/api'
import type { ImageSource } from '~/lib/api'
import { saveChange } from '~/lib/pending-changes'
import type { Point, Token, TokenImage } from '~/lib/types'
import { attempt, optimistic } from '../optimistic'

/** A token being dragged: an existing one (tokenId) or a new one from the library. */
export interface TokenPreview {
  imageId: string
  size: number
  /** Where the token will land: snapped to the grid unless snapping is off. */
  target: Point
  /** The free pointer position, where a lifted copy follows the pointer. */
  pointer: Point
  tokenId?: string
  /** Where a moved token started. */
  origin?: Point
}

export const tokenPreview = ref<TokenPreview | null>(null)

/** Whether the selected token shows its HUD. A click opens it; moving a token does not. */
export const tokenHudOpen = ref(false)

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

export function placeToken(campaignId: string, sceneId: string, imageId: string, center: Point): Promise<Token | null> {
  return attempt(() => api.post<Token>(`${campaignPath(campaignId)}/scenes/${sceneId}/tokens`, { imageId, x: center.x, y: center.y, size: 1 }))
}

export function moveToken(campaignId: string, token: Token, position: Point) {
  return changeToken(campaignId, token, { x: position.x, y: position.y }, 'position')
}

export function renameToken(campaignId: string, token: Token, name: string) {
  return changeToken(campaignId, token, { name }, 'name')
}

export function resizeToken(campaignId: string, token: Token, size: number) {
  return changeToken(campaignId, token, { size }, 'size')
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
