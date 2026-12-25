import { detectGrid } from './detect-grid'
import type { DetectedGrid } from './detect-grid'

/** Larger maps are scaled down for the search. That keeps it below a second, and their lines are thick enough. */
const MAX_EDGE = 3072

/** Finds the grid on the map with the received URL. Runs outside the page, so the page never stalls. */
self.onmessage = async (event: MessageEvent<string>) => {
  try {
    self.postMessage(await searchMap(event.data))
  }
  catch (error) {
    reportError(error)
  }
}

async function searchMap(url: string): Promise<DetectedGrid | null> {
  const response = await fetch(url)
  const map = await createImageBitmap(await response.blob())
  const scale = Math.min(1, MAX_EDGE / Math.max(map.width, map.height))
  const width = Math.max(1, Math.round(map.width * scale))
  const height = Math.max(1, Math.round(map.height * scale))
  const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!
  context.imageSmoothingQuality = 'high'
  context.drawImage(map, 0, 0, width, height)
  const { data } = context.getImageData(0, 0, width, height)
  const pixels = new Uint8Array(width * height)
  for (let i = 0; i < pixels.length; i++) {
    pixels[i] = 0.299 * data[4 * i]! + 0.587 * data[4 * i + 1]! + 0.114 * data[4 * i + 2]!
  }
  const grid = detectGrid({ width, height, pixels })
  const stretch = { x: map.width / width, y: map.height / height }
  return grid && {
    type: grid.type,
    cellWidth: grid.cellWidth * stretch.x,
    cellHeight: grid.cellHeight * stretch.y,
    offsetX: grid.offsetX * stretch.x,
    offsetY: grid.offsetY * stretch.y,
  }
}
