import { describe, expect, it } from 'vitest'
import { cellAt, cellCenter, gridLines } from '~/lib/cells'
import type { Grid, GridType, Point } from '~/lib/types'
import { detectGrid } from './detect-grid'
import type { DetectedGrid, GrayImage } from './detect-grid'

// The maps are drawn here, so no map of someone else has to be part of the project.
const width = 1000
const height = 800

/** The same random numbers in every run. */
function randomNumbers(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 48271) % 2147483647
    return state / 2147483647
  }
}

function fill(map: GrayImage, x: number, y: number, w: number, h: number, change: (old: number) => number) {
  for (let row = Math.max(0, Math.round(y)); row < Math.min(height, y + h); row++) {
    for (let column = Math.max(0, Math.round(x)); column < Math.min(width, x + w); column++) {
      map.pixels[row * width + column] = change(map.pixels[row * width + column]!)
    }
  }
}

/** Rough ground with a few rooms and crates. */
function drawGround(seed = 7): GrayImage {
  const random = randomNumbers(seed)
  const map = { width, height, pixels: Uint8Array.from({ length: width * height }, () => 140 + random() * 30) }
  for (let i = 0; i < 6; i++) {
    const [x, y, w, h] = [random() * width, random() * height, 80 + random() * 250, 80 + random() * 200]
    const shade = random() * 40 - 20
    fill(map, x, y, w, h, () => 30)
    fill(map, x + 6, y + 6, w - 12, h - 12, () => 150 + shade + random() * 20)
  }
  for (let i = 0; i < 25; i++) {
    fill(map, random() * width, random() * height, 8 + random() * 30, 8 + random() * 30, () => 70)
  }
  return map
}

function drawLines(map: GrayImage, lines: [Point, Point][], change: number) {
  const drawn = new Set<number>()
  for (const [from, to] of lines) {
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    for (let step = 0; step <= length; step += 0.5) {
      const x = Math.floor(from.x + (to.x - from.x) * step / length)
      const y = Math.floor(from.y + (to.y - from.y) * step / length)
      if (x >= 0 && x < width && y >= 0 && y < height) {
        drawn.add(y * width + x)
      }
    }
  }
  for (const pixel of drawn) {
    map.pixels[pixel] = map.pixels[pixel]! + change
  }
}

function linesOf(grid: DetectedGrid): [Point, Point][] {
  return gridLines({ ...grid, visible: true }, { x: 0, y: 0, width, height })
}

function drawGrid(grid: DetectedGrid, change = -20): GrayImage {
  const map = drawGround()
  drawLines(map, linesOf(grid), change)
  return map
}

/** How far the cells of two grids are apart at most, anywhere on the map. */
function distance(found: DetectedGrid | null, drawn: DetectedGrid): number {
  if (found?.type !== drawn.type) {
    return Infinity
  }
  const [a, b]: Grid[] = [{ ...found, visible: true }, { ...drawn, visible: true }]
  let largest = 0
  for (let x = 50; x < width; x += 90) {
    for (let y = 50; y < height; y += 90) {
      const center = cellCenter(b!, cellAt(b!, { x, y }))
      const other = cellCenter(a!, cellAt(a!, center))
      largest = Math.max(largest, Math.hypot(center.x - other.x, center.y - other.y))
    }
  }
  return largest
}

const squares: DetectedGrid = { type: 'square', cellWidth: 52.3, cellHeight: 52.3, offsetX: 17.4, offsetY: 38.1 }

describe('detectGrid', () => {
  it.each([
    ['dark lines', -20],
    ['faint lines', -8],
    ['light lines', 20],
  ])('finds squares with %s', (_, change) => {
    expect(distance(detectGrid(drawGrid(squares, change)), squares)).toBeLessThan(1.5)
  })

  it('finds squares that are not exactly as wide as high', () => {
    const grid = { ...squares, cellHeight: 53.6 }
    expect(distance(detectGrid(drawGrid(grid)), grid)).toBeLessThan(1.5)
  })

  it.each<GridType>(['hex-pointy', 'hex-flat'])('finds %s cells', (type) => {
    const [cellWidth, cellHeight] = type === 'hex-flat' ? [64, 55.4] : [55.4, 64]
    const grid = { type, cellWidth, cellHeight, offsetX: 12.7, offsetY: 41.2 }
    expect(distance(detectGrid(drawGrid(grid)), grid)).toBeLessThan(1.5)
  })

  it('does not mix up strong hexagons with larger ones', () => {
    const grid: DetectedGrid = { type: 'hex-flat', cellWidth: 72, cellHeight: 62.4, offsetX: 30.2, offsetY: 11.5 }
    const map = drawGrid(grid, -30)
    for (const shift of [{ x: 1, y: 0 }, { x: 0, y: 1 }]) {
      const moved = { ...grid, offsetX: grid.offsetX + shift.x, offsetY: grid.offsetY + shift.y }
      drawLines(map, linesOf(moved), -30)
    }
    expect(distance(detectGrid(map), grid)).toBeLessThan(1.5)
  })

  it('finds a grid that is printed only in some rooms', () => {
    const map = drawGround()
    const rooms = [{ x: 40, y: 60, width: 420, height: 300 }, { x: 520, y: 380, width: 400, height: 370 }]
    for (const room of rooms) {
      drawLines(map, gridLines({ ...squares, visible: true }, room), -20)
    }
    expect(distance(detectGrid(map), squares)).toBeLessThan(1.5)
  })

  it('finds nothing on a map without a grid', () => {
    expect(detectGrid(drawGround())).toBeNull()
  })

  it('does not take a brick floor for a grid', () => {
    const map = drawGround()
    for (let row = 0; row * 30 < height; row++) {
      fill(map, 0, row * 30, width, 1, old => old - 20)
      for (let x = row % 2 * 30; x < width; x += 60) {
        fill(map, x, row * 30, 1, 30, old => old - 20)
      }
    }
    expect(detectGrid(map)).toBeNull()
  })

  it.each([
    { width: 20, height: 20 },
    { width: 1, height: 3072 },
    { width: 3072, height: 1 },
  ])('finds nothing on an image too small for a grid: $width × $height', (size) => {
    expect(detectGrid({ ...size, pixels: new Uint8Array(size.width * size.height) })).toBeNull()
  })

  it('finds nothing on an empty image', () => {
    expect(detectGrid({ width, height, pixels: new Uint8Array(width * height).fill(120) })).toBeNull()
  })
})
