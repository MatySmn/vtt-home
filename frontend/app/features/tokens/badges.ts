import { CanvasSource, Texture } from 'pixi.js'

/** The share of a cell that a badge takes up, and its smallest height on the screen. */
const CELL_SHARE = 0.4
const MIN_HEIGHT_PX = 13
/** On tiny tokens, a readable badge would hide the picture. */
const MAX_TOKEN_SHARE = 0.6
const HIDDEN_BELOW_PX = 8
/** Badges are drawn again when they grow by this factor, so they stay sharp without a new picture for every zoom step. */
const STEP = 1.12

/** The height of a badge in screen pixels, or 0 if there is no room for one. */
export function badgeHeight(cellPx: number, size: number): number {
  // Badges grow along with big tokens, but less.
  const height = Math.max(cellPx * Math.min(size, Math.sqrt(size)) * CELL_SHARE, Math.min(MIN_HEIGHT_PX, cellPx * size * MAX_TOKEN_SHARE))
  return height < HIDDEN_BELOW_PX ? 0 : height
}

/** Draws the numbers on the tokens. Equal badges share a picture. */
export function badgePictures(redraw: () => void) {
  const style = getComputedStyle(document.documentElement)
  const color = (token: string) => style.getPropertyValue(`--${token}`)
  const font = (size: number) => `700 ${size}px ${style.getPropertyValue('--font-ui')}`
  const pictures = new Map<string, Texture>()
  let used = new Set<string>()

  const clear = (keep: Set<string>) => {
    for (const [key, texture] of pictures) {
      if (!keep.has(key)) {
        texture.destroy(true)
        pictures.delete(key)
      }
    }
  }

  // The shared display shows no other text, so nothing else would load the font there.
  if (!document.fonts.check(font(20))) {
    void document.fonts.load(font(20)).then(() => {
      clear(new Set())
      redraw()
    })
  }

  return {
    /** The picture of a label for a height in device pixels. */
    pictureOf(label: string, height: number): Texture {
      const pixels = Math.ceil(STEP ** Math.ceil(Math.log(height) / Math.log(STEP)))
      const key = `${label}/${pixels}`
      used.add(key)
      let picture = pictures.get(key)
      if (!picture) {
        picture = new Texture({ source: new CanvasSource({ resource: drawBadge(label, pixels, font(pixels * 0.7), color) }) })
        pictures.set(key, picture)
      }
      return picture
    },
    /** Frees the pictures that were not used since the last call. */
    dropUnused() {
      clear(used)
      used = new Set()
    },
    destroy: () => clear(new Set()),
  }
}

/** A dark pill with a bright edge, so it shows on any token. */
function drawBadge(label: string, height: number, font: string, color: (token: string) => string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')!
  context.font = font
  canvas.width = Math.ceil(Math.max(height, context.measureText(label).width + height * 0.52))
  canvas.height = height
  const edge = Math.max(1, height * 0.07)
  context.beginPath()
  context.roundRect(edge / 2, edge / 2, canvas.width - edge, height - edge, height / 2)
  context.fillStyle = color('espresso-950')
  context.fill()
  context.lineWidth = edge
  context.strokeStyle = color('espresso-200')
  context.stroke()
  context.font = font
  context.textAlign = 'center'
  context.fillStyle = color('espresso-50')
  // Centered by the height of the digits, not by the line, which has room for descenders.
  const { actualBoundingBoxAscent, actualBoundingBoxDescent } = context.measureText('0')
  context.fillText(label, canvas.width / 2, (height + actualBoundingBoxAscent - actualBoundingBoxDescent) / 2)
  return canvas
}
