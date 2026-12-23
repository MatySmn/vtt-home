import { Application, Container } from 'pixi.js'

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

/**
 * Creates a Pixi renderer that draws only when something changed. The map is
 * still most of the time, so this saves battery on tablets and TVs.
 */
export async function createRenderer(host: HTMLElement): Promise<Renderer> {
  const app = new Application()
  await app.init({
    resizeTo: host,
    backgroundAlpha: 0,
    antialias: true,
    autoStart: false,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio, 2),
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
      const t = Math.min(1, (now - animation.start) / animation.durationMs)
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
  const resizeObserver = new ResizeObserver(() => {
    app.resize()
    requestRender()
  })
  resizeObserver.observe(host)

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
      resizeObserver.disconnect()
      animations.clear()
      app.destroy(true, { children: true })
    },
  }
}
