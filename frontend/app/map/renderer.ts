import { Application, Container } from 'pixi.js'
import type { Rect } from '~/lib/types'

const PAGE_ZOOM_SETTLE_MS = 120

export interface Renderer {
  canvas: HTMLCanvasElement
  /** Content positioned in map pixels; moved and scaled by the camera. */
  world: Container
  /** Content positioned in screen pixels, on top of the world. */
  screen: Container
  requestRender: () => void
  animate: (durationMs: number, frame: (t: number) => void) => void
  destroy: () => void
}

interface Animation {
  start: number
  durationMs: number
  frame: (t: number) => void
}

/** Canvas pixels per CSS pixel. More than two per visible pixel only cost time to draw. */
export function pixelRatio(): number {
  return Math.min(window.devicePixelRatio, 2) * pageZoom()
}

/** How far the page is zoomed in with two fingers. The browser only enlarges what is already drawn. */
function pageZoom(): number {
  return window.visualViewport?.scale ?? 1
}

/**
 * Creates a Pixi renderer that draws only when something changed. The map is
 * still most of the time, so this saves battery on tablets and TVs. The pixel
 * ratio changes when the window moves to another screen or the page is zoomed.
 */
export async function createRenderer(host: HTMLElement, onPixelRatioChange: () => void): Promise<Renderer> {
  const app = new Application()
  await app.init({
    backgroundAlpha: 0,
    antialias: true,
    autoStart: false,
    // All input is handled on the DOM element, see input.ts.
    eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
  })
  app.ticker.stop()
  app.stage.eventMode = 'none'
  const world = new Container()
  const screen = new Container()
  app.stage.addChild(world, screen)
  host.appendChild(app.canvas)

  const animations = new Set<Animation>()
  let frameRequested = false
  let destroyed = false

  const renderFrame = (now: number) => {
    frameRequested = false
    // A frame requested before may still run after the page closed.
    if (destroyed) {
      return
    }
    for (const animation of animations) {
      // The browser's time for this frame can lie just before the start.
      const t = Math.min(1, Math.max(0, (now - animation.start) / animation.durationMs))
      animation.frame(t)
      if (t === 1) {
        animations.delete(animation)
      }
    }
    app.renderer.render(app.stage)
    if (animations.size > 0) {
      requestRender()
    }
  }
  const requestRender = () => {
    if (!frameRequested) {
      frameRequested = true
      requestAnimationFrame(renderFrame)
    }
  }
  /** Draws one part of the host, in host pixels. */
  const drawPart = (part: Rect, ratio: number) => {
    app.renderer.resize(part.width, part.height, ratio)
    app.stage.position.set(-part.x, -part.y)
    // Pixi's autoDensity misses a new size with the same number of pixels.
    Object.assign(app.canvas.style, { width: `${part.width}px`, height: `${part.height}px`, translate: `${part.x}px ${part.y}px` })
    requestRender()
  }
  const drawAll = () => drawPart({ x: 0, y: 0, width: host.clientWidth, height: host.clientHeight }, pixelRatio() / pageZoom())

  /** On a zoomed page, all pixels go to the part that is visible, so it is as sharp as without zoom. */
  const drawVisiblePart = () => {
    const visible = window.visualViewport
    if (visible && pageZoom() > 1) {
      const rect = host.getBoundingClientRect()
      const x = Math.max(0, visible.offsetLeft - rect.left)
      const y = Math.max(0, visible.offsetTop - rect.top)
      const width = Math.min(rect.width, visible.offsetLeft + visible.width - rect.left) - x
      const height = Math.min(rect.height, visible.offsetTop + visible.height - rect.top) - y
      if (width > 0 && height > 0) {
        drawPart({ x, y, width, height }, pixelRatio())
      }
    }
    onPixelRatioChange()
  }

  let zoomTimer = 0
  const redraw = () => {
    clearTimeout(zoomTimer)
    drawAll()
    if (pageZoom() > 1) {
      // While the fingers move, everything stays drawn, so no edge shows up empty.
      zoomTimer = window.setTimeout(drawVisiblePart, PAGE_ZOOM_SETTLE_MS)
    }
    else {
      onPixelRatioChange()
    }
  }
  drawAll()
  const resizeObserver = new ResizeObserver(redraw)
  resizeObserver.observe(host)
  window.visualViewport?.addEventListener('resize', redraw)
  window.visualViewport?.addEventListener('scroll', redraw)

  let currentRatio: MediaQueryList | null = null
  const watchPixelRatio = () => {
    currentRatio = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
    currentRatio.addEventListener('change', updatePixelRatio, { once: true })
  }
  const updatePixelRatio = () => {
    redraw()
    watchPixelRatio()
  }
  watchPixelRatio()

  return {
    canvas: app.canvas,
    world,
    screen,
    requestRender,
    animate(durationMs, frame) {
      animations.add({ start: performance.now(), durationMs, frame })
      requestRender()
    },
    destroy() {
      destroyed = true
      clearTimeout(zoomTimer)
      resizeObserver.disconnect()
      window.visualViewport?.removeEventListener('resize', redraw)
      window.visualViewport?.removeEventListener('scroll', redraw)
      currentRatio?.removeEventListener('change', updatePixelRatio)
      animations.clear()
      app.destroy(true, { children: true })
    },
  }
}
