import { describe, expect, it } from 'vitest'
import { folderTree, isInside } from './folders'
import type { Folder } from './types'

const folder = (id: string, name: string, parentId: string | null = null, kind: Folder['kind'] = 'scene'): Folder =>
  ({ id, kind, parentId, name })

describe('folderTree', () => {
  const folders = [
    folder('b', 'Dungeon 10'),
    folder('a', 'Dungeon 2'),
    folder('c', 'Cellar', 'a'),
    folder('t', 'Monsters', null, 'token'),
  ]

  it('nests folders of one kind, sorted by name, and counts all items below', () => {
    const items = [
      { id: '1', name: 'Rat', folderId: 'c' },
      { id: '2', name: 'Bat', folderId: 'a' },
      { id: '3', name: 'Cat', folderId: null },
    ]
    const tree = folderTree(folders, 'scene', items)

    expect(tree.folders.map(node => node.folder.id)).toEqual(['a', 'b'])
    expect(tree.items.map(item => item.id)).toEqual(['3'])
    const [dungeon2] = tree.folders
    expect(dungeon2!.count).toBe(2)
    expect(dungeon2!.items.map(item => item.id)).toEqual(['2'])
    expect(dungeon2!.folders[0]!.folder.id).toBe('c')
  })

  it('puts items of unknown folders at the top level', () => {
    const tree = folderTree(folders, 'scene', [{ id: '1', name: 'A', folderId: 't' }, { id: '2', name: 'B', folderId: 'gone' }])
    expect(tree.items.map(item => item.id)).toEqual(['1', '2'])
  })

  it('sorts items by name and counts numbers in it', () => {
    const items = ['Level 10', 'level 2', 'Attic'].map(name => ({ id: name, name, folderId: null }))
    expect(folderTree(folders, 'scene', items).items.map(item => item.name)).toEqual(['Attic', 'level 2', 'Level 10'])
  })

  it('shows a move where it will end up, without changing anything', () => {
    const items = ['Ant', 'Bee', 'Cow'].map(name => ({ id: name, name, folderId: name === 'Bee' ? null : 'a' }))
    const tree = folderTree(folders, 'scene', items, { id: 'Bee', folderId: 'a' })
    expect(tree.items).toEqual([])
    expect(tree.folders[0]!.items.map(item => item.id)).toEqual(['Ant', 'Bee', 'Cow'])
    expect(items[1]!.folderId).toBeNull()

    const moved = folderTree(folders, 'scene', items, { id: 'b', folderId: 'a' })
    expect(moved.folders.map(node => node.folder.id)).toEqual(['a'])
    expect(moved.folders[0]!.folders.map(node => node.folder.id)).toEqual(['c', 'b'])
  })
})

describe('isInside', () => {
  const folders = Object.fromEntries([folder('a', 'A'), folder('b', 'B', 'a'), folder('c', 'C', 'b')].map(f => [f.id, f]))

  it('finds a folder itself and its subfolders', () => {
    expect(isInside(folders, 'a', 'a')).toBe(true)
    expect(isInside(folders, 'c', 'a')).toBe(true)
    expect(isInside(folders, 'a', 'c')).toBe(false)
    expect(isInside(folders, null, 'a')).toBe(false)
  })
})
