import { describe, expect, it } from 'vitest'
import { screenToWorld, worldToScreen } from '../../map/camera'
import type { Camera } from '../../map/camera'
import type { GridBox } from '../../lib/grid'
import type { MapApi, MapPointer } from '../../plugin-api/types'
import { grabBox } from './grab'

const viewport = { width: 1000, height: 800 }
const box: GridBox = { type: 'square', x: 300, y: 300, width: 300, height: 300 }

function mapWith(rotation: number): MapApi {
  const camera: Camera = { x: 450, y: 450, scale: 1, rotation }
  return {
    camera,
    viewport,
    worldToScreen: point => worldToScreen(camera, viewport, point),
    screenToWorld: point => screenToWorld(camera, viewport, point),
  } as MapApi
}

function pointerAt(map: MapApi, x: number, y: number): MapPointer {
  return { world: { x, y }, screen: map.worldToScreen({ x, y }), altKey: false, shiftKey: false, multiKey: false, touch: false }
}

describe.each([['upright', 0], ['turned', Math.PI / 2]])('grabbing the alignment box on an %s map', (_, rotation) => {
  const map = mapWith(rotation)

  it('resizes the box at a corner and keeps the opposite corner', () => {
    const grab = grabBox(map, box, pointerAt(map, 604, 596))
    expect(grab?.point).toEqual({ x: 600, y: 600 })
    expect(grab?.place({ x: 630, y: 570 })).toEqual({ type: 'square', x: 300, y: 300, width: 330, height: 270 })
  })

  it.each(['square', 'hex-pointy', 'hex-flat'] as const)('turns the box of type %s over when a corner passes the opposite one', (type) => {
    const place = grabBox(map, { ...box, type }, pointerAt(map, 600, 600))!.place
    expect(place({ x: 200, y: 180 })).toEqual({ type, x: 200, y: 180, width: 100, height: 120 })
  })

  it('moves the box from inside', () => {
    expect(grabBox(map, box, pointerAt(map, 450, 450))?.place({ x: 310, y: 290 })).toEqual({ ...box, x: 310, y: 290 })
  })

  it.each([[300, 300], [600, 300], [600, 600], [300, 600]])('grabs the corner at %i, %i also from outside', (x, y) => {
    const outside = pointerAt(map, x + (x === 300 ? -8 : 8), y + (y === 300 ? -8 : 8))
    expect(grabBox(map, box, outside)?.point).toEqual({ x, y })
  })

  it('grabs the closest corner of a box that is small on the screen', () => {
    const small = { ...box, width: 13, height: 13 }
    expect(grabBox(map, small, pointerAt(map, 313, 313))?.point).toEqual({ x: 313, y: 313 })
  })

  it('moves the box from the part of a hexagon that reaches past it', () => {
    const hexBox: GridBox = { ...box, type: 'hex-pointy' }
    expect(grabBox(map, hexBox, pointerAt(map, 265, 360))?.point).toEqual({ x: 300, y: 300 })
    expect(grabBox(map, box, pointerAt(map, 265, 360))).toBeNull()
  })

  it('leaves the map to pan outside the box', () => {
    expect(grabBox(map, box, pointerAt(map, 700, 450))).toBeNull()
  })
})
