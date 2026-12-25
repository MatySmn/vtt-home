import { api, campaignPath } from '~/lib/api'
import type { FolderBranch, Move } from '~/lib/folders'
import { nameSearch, searchTree } from '~/lib/search'
import type { Folder, FolderKind } from '~/lib/types'
import { attempt, optimistic } from '../optimistic'

const COLLAPSED_KEY = 'vtt-home.collapsedFolders'

/** The folder or item whose name is being edited in place. */
export const renamingId = ref<string | null>(null)

/** The folder or item being dragged, the folder it is shown in meanwhile, and whether it was shown in another one before. */
export const dragged = shallowRef<Move & { leftHome: boolean } | null>(null)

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

/** Plays a one-time animation from base.css on an element. */
function play(element: HTMLElement | null | undefined, attribute: 'data-arrived' | 'data-created') {
  if (!element) {
    return
  }
  element.removeAttribute(attribute)
  void element.offsetWidth // Without a layout in between, a running animation would not start over.
  element.setAttribute(attribute, '')
  element.addEventListener('animationend', () => element.removeAttribute(attribute), { once: true })
}

export const rowOf = (id: string) => document.querySelector<HTMLElement>(`[data-row="${id}"]`)

/**
 * Lights up the row of a folder or item that is new or was just renamed, so it
 * is easy to find at its new place. Call it after the change is in the state.
 */
export async function markArrived(id: string, scrollTo = false) {
  await nextTick()
  const row = rowOf(id)
  if (scrollTo) {
    row?.scrollIntoView({ block: 'nearest' })
  }
  play(row, 'data-arrived')
}

/**
 * The row where a filed item or folder can be seen: its own, or the one of its
 * folder if that is closed or the item ended up outside the visible part.
 */
function landingRow(id: string, folderId: string | null): HTMLElement | null {
  const isVisible = (row: HTMLElement) => {
    const { left, top, width, height } = row.getBoundingClientRect()
    return row.contains(document.elementFromPoint(left + width / 2, top + height / 2))
  }
  return [rowOf(id), folderId ? rowOf(folderId) : null].find(row => row && isVisible(row)) ?? null
}

/** Lights up where something was filed. The list stays where it is. */
async function markFiled(id: string, folderId: string | null) {
  await nextTick()
  play(landingRow(id, folderId), 'data-arrived')
}

/** Search by name in a folder tree. Without a query, the whole tree is shown. */
export function useTreeSearch<T extends { name: string }>(tree: Ref<FolderBranch<T>>) {
  const query = ref('')
  const searching = computed(() => Boolean(query.value.trim()))
  const shown = computed(() => (searching.value ? searchTree(tree.value, nameSearch(query.value), renamingId.value) : tree.value))
  const nothingFound = computed(() => searching.value && !shown.value.folders.length && !shown.value.items.length)
  return { query, searching, shown, nothingFound }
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
    await nextTick()
    play(rowOf(folder.id)?.closest('li'), 'data-created')
  }
}

export function renameFolder(campaignId: string, folder: Folder, name: string) {
  return optimistic(
    () => {
      const previous = folder.name
      folder.name = name
      void markArrived(folder.id, true)
      return () => (folder.name = previous)
    },
    () => api.put(`${campaignPath(campaignId)}/folders/${folder.id}/name`, { name }),
  )
}

export function moveFolder(campaignId: string, folderId: string, parentId: string | null) {
  // During a drag, an update from the server may have replaced the folder.
  const folder = useLiveStore().state?.folders[folderId]
  if (!folder || folder.parentId === parentId) {
    return
  }
  return optimistic(
    () => {
      const previous = folder.parentId
      folder.parentId = parentId
      void markFiled(folder.id, parentId)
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
export function fileInto(campaignId: string, kind: FolderKind, itemId: string, folderId: string | null) {
  const { state } = useLiveStore()
  // During a drag, an update from the server may have replaced the item.
  const item = (kind === 'scene' ? state?.scenes : state?.tokenImages)?.[itemId]
  if (!item || item.folderId === folderId) {
    return
  }
  const collection = kind === 'scene' ? 'scenes' : 'token-images'
  return optimistic(
    () => {
      const previous = item.folderId
      item.folderId = folderId
      void markFiled(item.id, folderId)
      return () => (item.folderId = previous)
    },
    () => api.put(`${campaignPath(campaignId)}/${collection}/${item.id}/folder`, { folderId }),
  )
}
