import { describe, expect, it } from 'vitest'
import { folderTree } from './folders'
import { nameSearch, searchTree } from './search'
import type { Folder } from './types'

describe('nameSearch', () => {
  it.each([
    ['käse', 'Käsehändler'],
    ['KÄSE', 'käsehändler'],
    ['kaese', 'Käsehändler'],
    ['kase', 'Käsehändler'],
    ['käse', 'Kaesehaendler'],
    ['käse', 'Ka\u0308sehändler'],
    ['ka\u0308se', 'Käsehändler'],
    ['strasse', 'Dunkle Straße'],
    ['straße', 'Dunkle Strasse'],
    ['STRASSE', 'Dunkle STRAẞE'],
    ['cafe', 'Café am Hafen'],
    ['aether', 'Æther'],
    ['drache', 'Feuerdrache'],
    ['krieger goblin', 'Goblin-Krieger'],
    ['goblin krieger', 'goblin_krieger_02'],
    ['goblin2', 'Goblin 2'],
    ['feuerdrache', 'Feuer-Drache'],
    ['strahds', 'Strahd’s Castle'],
    ['  ', 'Anything'],
  ])('%j finds %j', (query, name) => {
    expect(nameSearch(query)(name)).toBe(true)
  })

  it.each([
    ['ork', 'Goblin'],
    ['goblin ork', 'Goblin'],
    ['rot', 'Ritter Otto'],
    ['kaese', 'Kase'],
  ])('%j does not find %j', (query, name) => {
    expect(nameSearch(query)(name)).toBe(false)
  })
})

describe('searchTree', () => {
  const folder = (id: string, name: string, parentId: string | null = null): Folder => ({ id, kind: 'token', parentId, name })
  const item = (name: string, folderId: string | null = null) => ({ id: name, name, folderId })
  const tree = folderTree(
    [folder('m', 'Monster'), folder('u', 'Untote', 'm'), folder('h', 'Helden'), folder('x', 'Leer')],
    'token',
    [item('Zombie', 'u'), item('Wächter', 'u'), item('Ork', 'm'), item('Wächterin', 'h'), item('Wache')],
  )
  const search = (query: string, keepId?: string) => {
    const names = (branch: ReturnType<typeof searchTree<{ name: string }>>): unknown[] =>
      [...branch.folders.map(node => [node.folder.name, ...names(node)]), ...branch.items.map(entry => entry.name)]
    return names(searchTree(tree, nameSearch(query), keepId))
  }

  it('keeps matching items with the folders around them', () => {
    expect(search('waechter')).toEqual([['Helden', 'Wächterin'], ['Monster', ['Untote', 'Wächter']]])
  })

  it('finds what is in a matching folder, alone or with a name', () => {
    expect(search('untot')).toEqual([['Monster', ['Untote', 'Wächter', 'Zombie']]])
    expect(search('untot zomb')).toEqual([['Monster', ['Untote', 'Zombie']]])
    expect(search('leer')).toEqual([['Leer']])
  })

  it('keeps a folder that is being named', () => {
    expect(search('wache', 'x')).toEqual([['Leer'], 'Wache'])
  })
})
