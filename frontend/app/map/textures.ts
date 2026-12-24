import { Texture } from 'pixi.js'

const cache = new Map<string, Promise<Texture>>()

/** Loads a small image that many sprites share, once per URL. */
export function loadSharedTexture(url: string): Promise<Texture> {
  let texture = cache.get(url)
  if (!texture) {
    texture = loadTexture(url)
    texture.catch(() => cache.delete(url))
    cache.set(url, texture)
  }
  return texture
}

/**
 * Loads an image as a texture. The caller destroys it, which matters for maps:
 * a large one takes up to 256 MB. File URLs have no extension, so Pixi's
 * loader can't be used.
 */
export async function loadTexture(url: string): Promise<Texture> {
  const image = new Image()
  image.src = url
  await image.decode()
  return Texture.from(image)
}
