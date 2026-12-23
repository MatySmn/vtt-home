import type { Folder, FolderKind } from './types'

/** A level of a folder tree: its subfolders, sorted by name, and the items directly in it. */
export interface FolderBranch<T> {
  folders: FolderNode<T>[]
  items: T[]
}

export interface FolderNode<T> extends FolderBranch<T> {
  folder: Folder
  /** All items in this folder and its subfolders. */
  count: number
}

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

/**
 * Builds the folder tree of one kind. Items keep their order. Anything whose
 * folder is unknown goes to the top level, so nothing is ever hidden.
 */
export function folderTree<T extends { folderId: string | null }>(
  folders: Folder[],
  kind: FolderKind,
  items: T[],
): FolderBranch<T> {
  const nodes = new Map<string, FolderNode<T>>()
  for (const folder of folders) {
    if (folder.kind === kind) {
      nodes.set(folder.id, { folder, folders: [], items: [], count: 0 })
    }
  }
  const root: FolderBranch<T> = { folders: [], items: [] }
  for (const node of nodes.values()) {
    const parent = (node.folder.parentId && nodes.get(node.folder.parentId)) || root
    parent.folders.push(node)
  }
  for (const item of items) {
    ;((item.folderId && nodes.get(item.folderId)) || root).items.push(item)
  }
  sortAndCount(root)
  return root
}

function sortAndCount<T>(branch: FolderBranch<T>): number {
  branch.folders.sort((a, b) => byName.compare(a.folder.name, b.folder.name))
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
