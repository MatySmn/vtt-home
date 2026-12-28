import { Container, Graphics, Sprite } from 'pixi.js'
import { fileUrl } from '~/lib/api'
import { cellPitch } from '~/lib/cells'
import { tokenFootprint, tokenOutline } from '~/lib/grid'
import { tokensOfScene } from '~/lib/live-state'
import { prefersReducedMotion } from '~/lib/motion'
import { tokenLabel } from '~/lib/numbering'
import type { Grid, Point, Token } from '~/lib/types'
import { themeColor } from '~/map/colors'
import { pixelRatio } from '~/map/renderer'
import { loadSharedImage } from '~/map/textures'
import type { ScaledImage } from '~/map/textures'
import type { MapApi, MapLayer } from '~/plugin-api/types'
import { badgeHeight, badgePictures } from './badges'
import { tokenHalos } from './halos'
import { tokenGlides } from './glide'
import { selectionArea, tokenPreview } from './tokens'
import type { TokenPreview } from './tokens'

const WAITING_ALPHA = 0.45
/** How far a wide badge may reach past the edge of its token's cells, as a share of its height. */
const BADGE_OVERHANG = 0.12
/** From the center of a round token to its rim at the bottom right, as a share of its width. */
const RIM = Math.SQRT1_2 / 2
const LIFTED_SCALE = 1.08
const SELECTION_WIDTH_PX = 2
const WAY_WIDTH_PX = 2.5
const START_RADIUS_PX = 5.5
// Strokes that are wider than the line by this many pixels add up to a soft shadow.
const SHADOW = [{ spread: 7.5, alpha: 0.08 }, { spread: 5, alpha: 0.12 }, { spread: 2.5, alpha: 0.17 }]
const INK = 0x000000
const PAPER = 0xffffff

interface TokenBadge {
  sprite: Sprite
  /** From the center of the token to the center of the badge, on the map. */
  offset: Point
}

/**
 * Draws the tokens of the scene with their numbers. For the game master it also draws the
 * selection and, while dragging, where a token will land. On a display, tokens
 * glide to a new position.
 */
export const tokenLayer: MapLayer = {
  id: 'tokens',
  order: 200,
  views: ['gm', 'display'],
  space: 'world',
  create(map: MapApi) {
    const editor = useEditorStore()
    const isGM = map.view === 'gm'
    const tokensContainer = new Container()
    // Below the numbers, which would be hard to read behind the lines.
    const selection = new Graphics()
    const badgesContainer = new Container()
    const helpers = new Graphics()
    // Above the tokens and the lifted copy, which would cover most of their cells.
    const outlines = new Graphics()
    /** Where new tokens will land: one, or all of a group. */
    const targets = new Container<Sprite>()
    const lifted = new Container()
    const liftedShadow = new Graphics()
    const liftedSprite = new Sprite()
    liftedSprite.anchor.set(0.5)
    lifted.addChild(liftedShadow, liftedSprite)
    const halos = tokenHalos(map)
    const container = new Container({ children: [helpers, tokensContainer, halos.container, selection, badgesContainer, targets, lifted, outlines] })
    const sprites = new Map<string, Sprite>()
    const badges = new Map<string, TokenBadge>()
    /** Images by ID, or null while they load. */
    const images = new Map<string, ScaledImage | null>()

    /** Returns an image once it is loaded, and then draws again. */
    const imageFor = (imageId: string): ScaledImage | null => {
      if (!images.has(imageId)) {
        images.set(imageId, null)
        loadSharedImage(fileUrl(map.campaignId, imageId))
          .then((image) => {
            images.set(imageId, image)
            if (!container.destroyed) {
              draw()
            }
          })
          .catch(() => {})
      }
      return images.get(imageId) ?? null
    }

    const glides = isGM || prefersReducedMotion()
      ? null
      : tokenGlides(map.animate, (tokenId, { x, y }) => {
          sprites.get(tokenId)?.position.set(x, y)
          halos.move(tokenId, { x, y })
          const badge = badges.get(tokenId)
          badge?.sprite.position.set(x + badge.offset.x, y + badge.offset.y)
        })

    const pictures = badgePictures(() => {
      if (!container.destroyed) {
        draw()
      }
    })

    const removeBadge = (tokenId: string) => {
      badges.get(tokenId)?.sprite.destroy()
      badges.delete(tokenId)
    }

    const removeSprite = (tokenId: string, sprite: Sprite) => {
      sprites.delete(tokenId)
      removeBadge(tokenId)
      halos.remove(tokenId)
      glides?.forget(tokenId)
      sprite.destroy()
    }

    const spriteFor = (tokenId: string): Sprite => {
      let sprite = sprites.get(tokenId)
      if (!sprite) {
        sprite = new Sprite()
        sprite.anchor.set(0.5)
        sprites.set(tokenId, sprite)
      }
      return sprite
    }

    /** Puts an image upright into the cells of a token, sharp at the current zoom. */
    const show = (sprite: Sprite, imageId: string, center: Point, size: number, grid: Grid) => {
      const image = imageFor(imageId)
      sprite.visible = image !== null
      if (image) {
        const { width, height } = tokenFootprint(center, size, grid)
        fitInto(sprite, image, width, height, upright(), detail())
        sprite.position.set(center.x, center.y)
      }
    }

    /** Puts the number at the bottom right of a token, also on a turned map. */
    const showBadge = (token: Token, center: Point, grid: Grid) => {
      const label = tokenLabel(token)
      const { scale } = map.camera
      const pitch = cellPitch(grid)
      const height = label ? badgeHeight(Math.min(pitch.width, pitch.height) * scale, token.size) : 0
      if (!height) {
        removeBadge(token.id)
        return
      }
      let badge = badges.get(token.id)
      if (!badge) {
        badge = { sprite: new Sprite(), offset: { x: 0, y: 0 } }
        badge.sprite.anchor.set(0.5)
        badges.set(token.id, badge)
        badgesContainer.addChild(badge.sprite)
      }
      const { sprite, offset } = badge
      sprite.texture = pictures.pictureOf(label, height * pixelRatio())
      sprite.setSize(sprite.texture.width / sprite.texture.height * height / scale, height / scale)
      const rotation = upright()
      const footprint = tokenFootprint(center, token.size, grid)
      const [width, tall] = isTurned(rotation) ? [footprint.height, footprint.width] : [footprint.width, footprint.height]
      const right = Math.min(width * RIM, width / 2 - sprite.width / 2 + sprite.height * BADGE_OVERHANG)
      const down = tall * RIM
      offset.x = right * Math.cos(rotation) - down * Math.sin(rotation)
      offset.y = right * Math.sin(rotation) + down * Math.cos(rotation)
      sprite.rotation = rotation
      sprite.position.set(center.x + offset.x, center.y + offset.y)
    }

    const syncTokens = (grid: Grid, preview: TokenPreview | null) => {
      const tokens = map.scene && map.state ? tokensOfScene(map.state, map.scene.id) : []
      const current = new Set(tokens.map(token => token.id))
      for (const [id, sprite] of sprites) {
        if (!current.has(id)) {
          removeSprite(id, sprite)
        }
      }
      tokens.forEach((token, index) => {
        const sprite = spriteFor(token.id)
        const target = preview?.moves?.get(token.id)
        tokensContainer.addChildAt(sprite, index)
        const place = target ?? (glides ? glides.placeOf(token.id, token) : token)
        show(sprite, token.imageId, place, token.size, grid)
        sprite.alpha = target && !isFree(preview!) ? WAITING_ALPHA : 1
        showBadge(token, place, grid)
        halos.show(token, place, grid)
      })
      pictures.dropUnused()
    }

    /** Placing new tokens: they wait on their target cells like a moved one. */
    const syncTargets = (grid: Grid, preview: TokenPreview | null) => {
      const places = preview && !preview.moves ? landingPlaces(preview) : []
      targets.children.slice(places.length).forEach(sprite => sprite.destroy())
      places.forEach((place, index) => {
        const sprite = targets.children[index] ?? targets.addChild(new Sprite({ anchor: 0.5 }))
        show(sprite, preview!.imageId, place, preview!.size, grid)
        sprite.alpha = isFree(preview!) ? 1 : WAITING_ALPHA
      })
    }

    /** The copy that hangs on the pointer while snapping moves the token cell by cell. */
    const syncLifted = (grid: Grid, preview: TokenPreview | null) => {
      lifted.visible = preview !== null && !isFree(preview)
      if (!preview || !lifted.visible) {
        return
      }
      show(liftedSprite, preview.imageId, { x: 0, y: 0 }, preview.size, grid)
      const footprint = tokenFootprint({ x: 0, y: 0 }, preview.size, grid)
      liftedShadow.clear().ellipse(footprint.width * 0.05, footprint.height * 0.1, footprint.width / 2 - 2, footprint.height / 2 - 2)
        .fill({ color: INK, alpha: 0.4 })
      lifted.scale.set(LIFTED_SCALE)
      lifted.position.set(preview.pointer.x, preview.pointer.y)
    }

    /** Moving tokens with their landing places. One may have been deleted during the drag. */
    const movedTokens = (moves: Map<string, Point>): [Token, Point][] => [...moves].flatMap(([id, place]) => {
      const token = map.state?.tokens[id]
      return token ? [[token, place]] : []
    })

    /** The way of a moving token, and the outline of its target cell or of the selected token. */
    const drawHelpers = (grid: Grid, preview: TokenPreview | null) => {
      helpers.clear()
      selection.clear()
      outlines.clear()
      const px = 1 / map.camera.scale
      const saffron = themeColor('saffron-500')
      if (preview) {
        const cells = preview.moves
          ? movedTokens(preview.moves).map(([token, place]) => tokenOutline(place, token.size, grid))
          : landingPlaces(preview).map(place => tokenOutline(place, preview.size, grid))
        if (!isFree(preview)) {
          cells.forEach(cell => helpers.poly(cell).fill({ color: saffron, alpha: 0.25 }))
        }
        if (preview.origin) {
          const { origin, target } = preview
          strokeWithShadow(helpers, () => helpers.moveTo(origin.x, origin.y).lineTo(target.x, target.y), saffron, px)
          strokeWithShadow(helpers, () => helpers.circle(origin.x, origin.y, START_RADIUS_PX * px), saffron, px)
          helpers.circle(origin.x, origin.y, (START_RADIUS_PX - WAY_WIDTH_PX / 2) * px).fill(PAPER)
        }
        // Side by side, the outlines of a moving selection would cross out the numbers.
        const edges = preview.moves && cells.length > 1 ? selection : outlines
        cells.forEach(cell => strokeWithShadow(edges, () => edges.poly(cell), saffron, px))
      }
      for (const id of editor.selectedTokenIds) {
        const selected = map.state?.tokens[id]
        if (selected && selected.sceneId === map.scene?.id && !preview?.moves?.has(id)) {
          selection
            .poly(tokenOutline(selected, selected.size, grid))
            .stroke({ width: SELECTION_WIDTH_PX * px, color: saffron, alignment: 1 })
        }
      }
      if (selectionArea.value) {
        const { x, y, width, height } = selectionArea.value
        outlines.rect(x, y, width, height)
          .fill({ color: saffron, alpha: 0.12 })
          .stroke({ width: SELECTION_WIDTH_PX * px, color: saffron })
      }
    }

    // Token images stay upright on a turned map.
    const upright = () => -map.camera.rotation
    /** Screen pixels per map pixel. */
    const detail = () => map.camera.scale * pixelRatio()
    let drawnRotation = upright()
    let drawnDetail = detail()

    const draw = () => {
      drawnRotation = upright()
      drawnDetail = detail()
      const grid = map.scene?.grid
      if (!grid) {
        sprites.forEach((sprite, id) => removeSprite(id, sprite))
        map.requestRender()
        return
      }
      const preview = isGM ? tokenPreview.value : null
      syncTokens(grid, preview)
      syncTargets(grid, preview)
      syncLifted(grid, preview)
      if (isGM) {
        drawHelpers(grid, preview)
      }
      map.requestRender()
    }

    watch(
      () => [map.scene?.id, map.scene?.grid, map.state?.tokens, tokenPreview.value, editor.selectedTokenIds, selectionArea.value, map.highlightedTokens],
      draw,
      { deep: true, immediate: true },
    )
    const stopCameraListener = map.onCameraChange(() => {
      if (drawnRotation !== upright() || drawnDetail !== detail()) {
        draw()
      }
      else if (isGM && map.scene) {
        drawHelpers(map.scene.grid, tokenPreview.value)
      }
    })
    return {
      container,
      destroy() {
        stopCameraListener()
        pictures.destroy()
      },
    }
  },
}

function landingPlaces({ target, others = [] }: TokenPreview): Point[] {
  return [target, ...others]
}

/** Whether a quarter turn swaps width and height. */
function isTurned(rotation: number): boolean {
  return Math.abs(Math.sin(rotation)) > 0.5
}

/** Whether a token follows the pointer itself, because it does not snap. */
function isFree({ pointer, target }: TokenPreview): boolean {
  return Math.hypot(pointer.x - target.x, pointer.y - target.y) < 0.01
}

/** Draws a thin line with a soft shadow, so it shows on bright and on dark maps. */
function strokeWithShadow(graphics: Graphics, path: () => void, color: number, px: number) {
  const stroke = (width: number, style: { color: number, alpha?: number }) => {
    path()
    graphics.stroke({ ...style, width: width * px, cap: 'round', join: 'round' })
  }
  SHADOW.forEach(({ spread, alpha }) => stroke(WAY_WIDTH_PX + spread, { color: INK, alpha }))
  stroke(WAY_WIDTH_PX, { color })
}

/** Turns a token image and scales it to fit its cells, keeping its proportions. */
function fitInto(sprite: Sprite, image: ScaledImage, width: number, height: number, rotation: number, detail: number) {
  // A quarter turn lays the image's width along the cells' height.
  const [fitWidth, fitHeight] = isTurned(rotation) ? [height, width] : [width, height]
  const scale = Math.min(fitWidth / image.width, fitHeight / image.height)
  sprite.texture = image.textureFor(scale * detail)
  sprite.setSize(image.width * scale, image.height * scale)
  sprite.rotation = rotation
}
