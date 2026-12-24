import { api, campaignPath } from '~/lib/api'
import type { Folder, FolderKind } from '~/lib/types'
import { attempt, optimistic } from '../optimistic'

const COLLAPSED_KEY = 'vtt-home.collapsedFolders'

/** The folder or item whose name is being edited in place. */
export const renamingId = ref<string | null>(null)

/** Folders the game master closed, remembered in this browser. */
export const collapsedFolders = ref(new Set<string>(readCollapsed()))

function readCollapsed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]')
  }
  catch {
    return []
  }
}

export function setCollapsed(folderId: string, collapsed: boolean) {
  const next = new Set(collapsedFolders.value)
  if (collapsed) {
    next.add(folderId)
  }
  else {
    next.delete(folderId)
  }
  collapsedFolders.value = next
  try {
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]))
  }
  catch {
    // Private windows may refuse storage; folders then just open again next time.
  }
}

/** Creates a folder and lets the game master name it right away. */
export async function createFolder(campaignId: string, kind: FolderKind, parentId: string | null, name: string) {
  const folder = await attempt(() => api.post<Folder>(`${campaignPath(campaignId)}/folders`, { kind, parentId, name }))
  if (folder) {
    if (parentId) {
      setCollapsed(parentId, false)
    }
    useLiveStore().state!.folders[folder.id] ??= folder
    renamingId.value = folder.id
  }
}

export function renameFolder(campaignId: string, folder: Folder, name: string) {
  return optimistic(
    () => {
      const previous = folder.name
      folder.name = name
      return () => (folder.name = previous)
    },
    () => api.put(`${campaignPath(campaignId)}/folders/${folder.id}/name`, { name }),
  )
}

export function moveFolder(campaignId: string, folder: Folder, parentId: string | null) {
  if (folder.parentId === parentId) {
    return
  }
  return optimistic(
    () => {
      const previous = folder.parentId
      folder.parentId = parentId
      return () => (folder.parentId = previous)
    },
    () => api.put(`${campaignPath(campaignId)}/folders/${folder.id}/parent`, { parentId }),
  )
}

/** Deletes a folder. The server moves its contents up one level. */
export function deleteFolder(campaignId: string, folder: Folder) {
  return attempt(() => api.delete(`${campaignPath(campaignId)}/folders/${folder.id}`))
}

/** Files a scene or token image into a folder, or to the top level with null. */
export function fileInto(campaignId: string, kind: FolderKind, item: { id: string, folderId: string | null }, folderId: string | null) {
  if (item.folderId === folderId) {
    return
  }
  const collection = kind === 'scene' ? 'scenes' : 'token-images'
  return optimistic(
    () => {
      const previous = item.folderId
      item.folderId = folderId
      return () => (item.folderId = previous)
    },
    () => api.put(`${campaignPath(campaignId)}/${collection}/${item.id}/folder`, { folderId }),
  )
}
