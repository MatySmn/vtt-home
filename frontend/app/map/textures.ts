import { Texture } from 'pixi.js'

const cache = new Map<string, Promise<Texture>>()

/** Loads an image as a texture, once per URL. File URLs have no extension, so Pixi's loader can't be used. */
export function loadTexture(url: string): Promise<Texture> {
  let texture = cache.get(url)
  if (!texture) {
    texture = loadImage(url).then(image => Texture.from(image))
    texture.catch(() => cache.delete(url))
    cache.set(url, texture)
  }
  return texture
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}
