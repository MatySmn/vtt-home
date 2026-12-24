import { Texture } from 'pixi.js'

/**
 * An image that stays sharp when it is drawn small. The graphics card looks at
 * only four pixels of a texture per screen pixel, so a large image drawn small
 * gets jagged. Halved versions are drawn instead, made when they are needed.
 */
export interface ScaledImage {
  width: number
  height: number
  /** The version to draw with this many screen pixels per image pixel. */
  textureFor: (scale: number) => Texture
}

/**
 * How often to halve an image before drawing it. That leaves 1.4 to 2.8 image
 * pixels per screen pixel: with fewer it gets blurry, with more jagged.
 */
export function halvings(scale: number): number {
  return Math.max(0, Math.floor(Math.log2(1 / scale) - 0.5))
}

const cache = new Map<string, Promise<ScaledImage>>()

/** Loads a small image that many sprites share, once per URL. */
export function loadSharedImage(url: string): Promise<ScaledImage> {
  let image = cache.get(url)
  if (!image) {
    image = decodeImage(url).then(scaledImage)
    image.catch(() => cache.delete(url))
    cache.set(url, image)
  }
  return image
}

/**
 * Loads an image as a texture. The caller destroys it, which matters for maps:
 * a large one takes up to 256 MB.
 */
export async function loadTexture(url: string): Promise<Texture> {
  return Texture.from(await decodeImage(url))
}

/** File URLs have no extension, so Pixi's loader can't be used. */
async function decodeImage(url: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

function scaledImage(image: HTMLImageElement): ScaledImage {
  const versions: (HTMLImageElement | HTMLCanvasElement)[] = [image]
  return {
    width: image.width,
    height: image.height,
    textureFor(scale) {
      const wanted = halvings(scale)
      while (versions.length <= wanted) {
        versions.push(halved(versions.at(-1)!))
      }
      // Pixi keeps one texture per version.
      return Texture.from(versions[wanted]!)
    },
  }
}

/** Halving mixes exactly four pixels into one, so no detail is skipped. */
function halved(source: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(source.width / 2))
  canvas.height = Math.max(1, Math.round(source.height / 2))
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}
