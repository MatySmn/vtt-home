import { draggingFiles } from '~/lib/campaigns'
import type { FolderKind, Point } from '~/lib/types'

export type DropTarget =
  | { type: 'folder', folderId: string | null }
  | { type: 'map', world: Point, altKey: boolean }

/** Something dragged out of the side panel: into a folder, or onto the map. */
export interface ItemDrag {
  kind: FolderKind
  label: string
  /** Shown on the chip that follows the pointer: an image URL or icon path data. */
  imageUrl?: string
  icon?: string
  /** Whether the item may go into this folder (null is the top level). */
  accepts?: (folderId: string | null) => boolean
  /** Called while the pointer is over the map, and with null when it leaves. Leave out for items that stay in the panel. */
  overMap?: (world: Point | null, altKey: boolean) => void
  drop: (target: DropTarget) => void
}

// A press must move this far before it becomes a drag, so clicks stay clicks.
const DRAG_THRESHOLD_PX = 5
const ACTIVE = 'data-drop-active'

let highlighted: Element | null = null

/** Marks the drop zone under the pointer. Zones are elements with data-drop-kind and data-drop-folder. */
function highlight(zone: Element | null) {
  if (zone !== highlighted) {
    highlighted?.removeAttribute(ACTIVE)
    zone?.setAttribute(ACTIVE, '')
    highlighted = zone
  }
}

function zoneAt(element: Element | null, kind: FolderKind): HTMLElement | null {
  const zone = element?.closest<HTMLElement>('[data-drop-kind]')
  return zone?.dataset.dropKind === kind ? zone : null
}

/**
 * Starts a pointer drag from a panel row. Works with mouse, pen and touch,
 * unlike HTML drag and drop. Controls inside the row keep their own clicks.
 */
export function startItemDrag(event: PointerEvent, drag: ItemDrag) {
  const control = (event.target as Element).closest('button, input')
  if (event.button !== 0 || (control && control !== event.currentTarget)) {
    return
  }
  const start = { x: event.clientX, y: event.clientY }
  let chip: HTMLElement | null = null
  let target: DropTarget | null = null

  const find = (move: PointerEvent): DropTarget | null => {
    const element = document.elementFromPoint(move.clientX, move.clientY)
    const zone = zoneAt(element, drag.kind)
    const folderId = zone?.dataset.dropFolder || null
    highlight(zone && drag.accepts?.(folderId) !== false ? zone : null)
    if (highlighted) {
      return { type: 'folder', folderId }
    }
    const world = drag.overMap && element?.closest('.map-view') && useEditorStore().map?.clientToWorld(move.clientX, move.clientY)
    return world ? { type: 'map', world, altKey: move.altKey } : null
  }

  const onMove = (move: PointerEvent) => {
    if (!chip) {
      if (Math.hypot(move.clientX - start.x, move.clientY - start.y) < DRAG_THRESHOLD_PX) {
        return
      }
      chip = createChip(drag)
    }
    target = find(move)
    drag.overMap?.(target?.type === 'map' ? target.world : null, move.altKey)
    // Over the map, the map shows the item where it will land.
    chip.hidden = target?.type === 'map'
    chip.style.translate = `${move.clientX + 14}px ${move.clientY + 10}px`
  }

  const finish = (end: PointerEvent) => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', finish)
    window.removeEventListener('pointercancel', finish)
    window.removeEventListener('keydown', onKey, true)
    if (!chip) {
      return
    }
    chip.remove()
    highlight(null)
    drag.overMap?.(null, false)
    suppressNextClick()
    if (target && end.type === 'pointerup') {
      drag.drop(target)
    }
  }

  const onKey = (key: KeyboardEvent) => {
    if (key.key === 'Escape' && chip) {
      key.stopPropagation()
      target = null
      finish(new PointerEvent('pointercancel'))
    }
  }

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', finish)
  window.addEventListener('pointercancel', finish)
  window.addEventListener('keydown', onKey, true)
}

function createChip(drag: ItemDrag): HTMLElement {
  const chip = document.createElement('div')
  chip.className = 'drag-chip'
  if (drag.imageUrl) {
    const image = new Image()
    image.src = drag.imageUrl
    image.alt = ''
    chip.append(image)
  }
  else if (drag.icon) {
    chip.append(iconElement(drag.icon))
  }
  const label = document.createElement('span')
  label.textContent = drag.label
  chip.append(label)
  document.body.append(chip)
  return chip
}

function iconElement(path: string): SVGElement {
  const svgNs = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(svgNs, 'svg')
  const shape = document.createElementNS(svgNs, 'path')
  svg.setAttribute('viewBox', '0 0 24 24')
  shape.setAttribute('d', path)
  svg.append(shape)
  return svg
}

/** The release after a drag also counts as a click on the row; this swallows it. */
function suppressNextClick() {
  const swallow = (click: MouseEvent) => {
    click.preventDefault()
    click.stopPropagation()
  }
  window.addEventListener('click', swallow, { capture: true, once: true })
  setTimeout(() => window.removeEventListener('click', swallow, { capture: true }))
}

/** Handlers that upload image files dropped from the computer into the folder under the pointer. */
export function fileDrop(kind: FolderKind, upload: (files: File[], folderId: string | null) => void) {
  return {
    dragover(event: DragEvent) {
      if (draggingFiles(event)) {
        event.preventDefault()
        highlight(zoneAt(event.target as Element, kind))
      }
    },
    dragleave(event: DragEvent) {
      if (!(event.currentTarget as Element).contains(event.relatedTarget as Node | null)) {
        highlight(null)
      }
    },
    drop(event: DragEvent) {
      event.preventDefault()
      const zone = zoneAt(event.target as Element, kind)
      highlight(null)
      const files = [...(event.dataTransfer?.files ?? [])]
      if (files.length) {
        upload(files, zone?.dataset.dropFolder || null)
      }
    },
  }
}
