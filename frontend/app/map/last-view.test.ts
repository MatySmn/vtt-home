import { expect, it } from 'vitest'
import type { Scene } from '~/lib/types'
import { degreesToRadians } from './camera'
import { rememberView, takeView } from './last-view'

const scene = (id: string, rotation = 0) => ({ id, rotation }) as Scene
const camera = { x: 300, y: 200, scale: 2, rotation: 0 }

it('returns to the view once', () => {
  expect(takeView(scene('a'))).toBeNull()
  rememberView('a', camera)
  expect(takeView(scene('a'))).toEqual(camera)
  expect(takeView(scene('a'))).toBeNull()
})

it('forgets the view when another scene opens first', () => {
  rememberView('a', camera)
  expect(takeView(scene('b'))).toBeNull()
  expect(takeView(scene('a'))).toBeNull()
})

it('keeps the place on a map that was turned in the meantime', () => {
  rememberView('a', camera)
  expect(takeView(scene('a', 90))).toEqual({ ...camera, rotation: degreesToRadians(90) })
})
