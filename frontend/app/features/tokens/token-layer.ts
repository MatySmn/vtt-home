import { Container, Graphics, Sprite } from 'pixi.js'
import { fileUrl } from '~/lib/api'
import { tokenFootprint, tokenOutline } from '~/lib/grid'
import { tokensOfScene } from '~/lib/live-state'
import type { Grid, Point } from '~/lib/types'
import { themeColor } from '~/map/colors'
import { dimAround } from '~/map/handles'
import { loadSharedTexture } from '~/map/textures'
import type { MapApi, MapLayer } from '~/plugin-api/types'
import { tokenPreview } from './tokens'
import type { TokenPreview } from './tokens'

const WAITING_ALPHA = 0.45
const LIFTED_SCALE = 1.08
const LINE_WIDTH_PX = 2
const START_RADIUS_PX = 5.5
// Enough for thin saffron lines to show on snow and other bright ground.
const DIM_ALPHA = 0.45
const DIM_FADE_MS = 140
const INK = 0x000000
const PAPER = 0xffffff

/**
 * Draws the tokens of the scene. For the game master it also draws the
 * selection and, while dragging, where a token will land.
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
    const dim = new Graphics()
    dim.alpha = 0
    const helpers = new Graphics()
    // Above the tokens and the lifted copy, which would cover most of their cells.
    const outlines = new Graphics()
    const target = new Sprite()
    const lifted = new Container()
    const liftedShadow = new Graphics()
    const liftedSprite = new Sprite()
    target.anchor.set(0.5)
    target.alpha = WAITING_ALPHA
    liftedSprite.anchor.set(0.5)
    lifted.addChild(liftedShadow, liftedSprite)
    const container = new Container({ children: [dim, helpers, tokensContainer, target, lifted, outlines] })
    const sprites = new Map<string, Sprite>()
    const spriteImages = new Map<Sprite, string>()

    /** Loading is cached, so this is cheap to call on every draw. */
    const showImage = (sprite: Sprite, imageId: string) => {
      loadSharedTexture(fileUrl(map.campaignId, imageId))
        .then((loaded) => {
          if (!sprite.destroyed && sprite.texture !== loaded) {
            sprite.texture = loaded
            draw()
          }
        })
        .catch(() => {})
    }

    const removeSprite = (tokenId: string, sprite: Sprite) => {
      spriteImages.delete(sprite)
      sprites.delete(tokenId)
      sprite.destroy()
    }

    const spriteFor = (tokenId: string, imageId: string): Sprite => {
      let sprite = sprites.get(tokenId)
      if (!sprite || spriteImages.get(sprite) !== imageId) {
        if (sprite) {
          removeSprite(tokenId, sprite)
        }
        sprite = new Sprite()
        sprite.anchor.set(0.5)
        sprites.set(tokenId, sprite)
        spriteImages.set(sprite, imageId)
        showImage(sprite, imageId)
      }
      return sprite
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
        const sprite = spriteFor(token.id, token.imageId)
        const moving = preview?.tokenId === token.id
        tokensContainer.addChildAt(sprite, index)
        place(sprite, moving ? preview.target : token, token.size, grid, upright())
        sprite.alpha = moving ? WAITING_ALPHA : 1
      })
    }

    /** Placing a new token: it waits on the target cell like a moved one. */
    const syncTarget = (grid: Grid, preview: TokenPreview | null) => {
      target.visible = Boolean(preview && !preview.tokenId)
      if (preview && !preview.tokenId) {
        showImage(target, preview.imageId)
        place(target, preview.target, preview.size, grid, upright())
      }
    }

    /** The copy that hangs on the pointer while snapping moves the token cell by cell. */
    const syncLifted = (grid: Grid, preview: TokenPreview | null) => {
      const free = !preview || (preview.pointer.x === preview.target.x && preview.pointer.y === preview.target.y)
      lifted.visible = !free
      if (!preview || free) {
        return
      }
      showImage(liftedSprite, preview.imageId)
      const footprint = tokenFootprint({ x: 0, y: 0 }, preview.size, grid)
      fitInto(liftedSprite, footprint.width, footprint.height, upright())
      liftedShadow.clear().ellipse(footprint.width * 0.05, footprint.height * 0.1, footprint.width / 2 - 2, footprint.height / 2 - 2)
        .fill({ color: INK, alpha: 0.4 })
      lifted.scale.set(LIFTED_SCALE)
      lifted.position.set(preview.pointer.x, preview.pointer.y)
    }

    let dimmed = false
    let fades = 0
    /** Dims the map while a token moves. Short moves would flicker without the fade. */
    const fadeDim = (on: boolean) => {
      if (dimmed === on) {
        return
      }
      dimmed = on
      const fade = ++fades
      const from = dim.alpha
      map.animate(DIM_FADE_MS, (t) => {
        if (fade === fades) {
          dim.alpha = from + ((on ? DIM_ALPHA : 0) - from) * t
        }
      })
    }

    /** The way of a moving token over the dimmed map, and the outline of its target or of the selected token. */
    const drawHelpers = (grid: Grid, preview: TokenPreview | null) => {
      helpers.clear()
      outlines.clear()
      const px = 1 / map.camera.scale
      const saffron = themeColor('saffron-500')
      const outline = (center: Point, size: number) =>
        outlines.poly(tokenOutline(center, size, grid)).stroke({ width: LINE_WIDTH_PX * px, color: saffron, alignment: 1 })

      fadeDim(Boolean(preview))
      if (preview && map.scene) {
        const area = { x: 0, y: 0, width: map.scene.mapWidth, height: map.scene.mapHeight }
        dimAround(dim.clear(), area, tokenOutline(preview.target, preview.size, grid), 1)
        if (preview.origin) {
          const { origin, target } = preview
          helpers
            .poly(tokenOutline(origin, preview.size, grid)).stroke({ width: 1.5 * px, color: PAPER, alpha: 0.7 })
            .moveTo(origin.x, origin.y).lineTo(target.x, target.y).stroke({ width: LINE_WIDTH_PX * px, color: saffron })
            .circle(origin.x, origin.y, START_RADIUS_PX * px).fill(PAPER).stroke({ width: 2.5 * px, color: saffron })
        }
        outline(preview.target, preview.size)
      }
      const selected = editor.selectedTokenId ? map.state?.tokens[editor.selectedTokenId] : null
      if (selected && selected.sceneId === map.scene?.id && preview?.tokenId !== selected.id) {
        outline(selected, selected.size)
      }
    }

    // Token images stay upright on a turned map.
    const upright = () => -map.camera.rotation
    let drawnRotation = upright()

    const draw = () => {
      drawnRotation = upright()
      const grid = map.scene?.grid
      if (!grid) {
        sprites.forEach((sprite, id) => removeSprite(id, sprite))
        map.requestRender()
        return
      }
      const preview = isGM ? tokenPreview.value : null
      syncTokens(grid, preview)
      syncTarget(grid, preview)
      syncLifted(grid, preview)
      if (isGM) {
        drawHelpers(grid, preview)
      }
      map.requestRender()
    }

    watch(
      () => [map.scene?.id, map.scene?.grid, map.state?.tokens, tokenPreview.value, editor.selectedTokenId],
      draw,
      { deep: true, immediate: true },
    )
    const stopCameraListener = map.onCameraChange(() => {
      if (drawnRotation !== upright()) {
        draw()
      }
      else if (isGM && map.scene) {
        drawHelpers(map.scene.grid, tokenPreview.value)
      }
    })
    return { container, destroy: stopCameraListener }
  },
}

function place(sprite: Sprite, center: Point, size: number, grid: Grid, rotation: number) {
  const footprint = tokenFootprint(center, size, grid)
  fitInto(sprite, footprint.width, footprint.height, rotation)
  sprite.position.set(center.x, center.y)
}

/** Turns a token image and scales it to fit its cells, keeping its proportions. */
function fitInto(sprite: Sprite, width: number, height: number, rotation: number) {
  // A quarter turn lays the image's width along the cells' height.
  const turned = Math.abs(Math.sin(rotation)) > 0.5
  const [fitWidth, fitHeight] = turned ? [height, width] : [width, height]
  const scale = Math.min(fitWidth / Math.max(sprite.texture.width, 1), fitHeight / Math.max(sprite.texture.height, 1))
  sprite.scale.set(scale)
  sprite.rotation = rotation
}
