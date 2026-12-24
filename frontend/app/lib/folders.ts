import type { Folder, FolderKind } from './types'

/** A level of a folder tree: its subfolders and the items directly in it, both sorted by name. */
export interface FolderBranch<T> {
  folders: FolderNode<T>[]
  items: T[]
}

export interface FolderNode<T> extends FolderBranch<T> {
  folder: Folder
  /** All items in this folder and its subfolders. */
  count: number
}

/** A folder or item on its way into a folder; null is the top level. */
export interface Move {
  id: string
  folderId: string | null
}

/** Compares names the way lists are sorted, with 2 before 10. */
export const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

/**
 * Builds the folder tree of one kind. Anything whose folder is unknown goes to
 * the top level, so nothing is ever hidden. With a move, the tree looks as if
 * that folder or item were already in its new folder.
 */
export function folderTree<T extends { id: string, name: string, folderId: string | null }>(
  folders: Folder[],
  kind: FolderKind,
  items: T[],
  move: Move | null = null,
): FolderBranch<T> {
  const branchOf = (id: string, folderId: string | null) => {
    const target = move?.id === id ? move.folderId : folderId
    return (target && nodes.get(target)) || root
  }
  const nodes = new Map<string, FolderNode<T>>()
  for (const folder of folders) {
    if (folder.kind === kind) {
      nodes.set(folder.id, { folder, folders: [], items: [], count: 0 })
    }
  }
  const root: FolderBranch<T> = { folders: [], items: [] }
  for (const node of nodes.values()) {
    branchOf(node.folder.id, node.folder.parentId).folders.push(node)
  }
  for (const item of items) {
    branchOf(item.id, item.folderId).items.push(item)
  }
  sortAndCount(root)
  return root
}

function sortAndCount<T extends { name: string }>(branch: FolderBranch<T>): number {
  branch.folders.sort((a, b) => byName.compare(a.folder.name, b.folder.name))
  branch.items.sort((a, b) => byName.compare(a.name, b.name))
  let count = branch.items.length
  for (const node of branch.folders) {
    node.count = sortAndCount(node)
    count += node.count
  }
  return count
}

/** Whether folderId is ancestorId or lies somewhere below it. */
export function isInside(folders: Record<string, Folder>, folderId: string | null, ancestorId: string): boolean {
  const seen = new Set<string>()
  for (let id = folderId; id && !seen.has(id); id = folders[id]?.parentId ?? null) {
    if (id === ancestorId) {
      return true
    }
    seen.add(id)
  }
  return false
}
