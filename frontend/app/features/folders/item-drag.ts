import { draggingFiles } from '~/lib/campaigns'
import type { FolderKind, Point } from '~/lib/types'
import { dragged, rowOf } from './folders'
import { slideRows } from './slide-rows'

export type DropTarget =
  | { type: 'folder', folderId: string | null }
  | { type: 'map', world: Point, altKey: boolean }

/** Something dragged out of the side panel: into a folder, or onto the map. */
export interface ItemDrag {
  kind: FolderKind
  id: string
  /** Where it is now; null is the top level. */
  folderId: string | null
  /** Whether the item may go into this folder (null is the top level). */
  accepts?: (folderId: string | null) => boolean
  /** Called while the pointer is over the map, and with null when it leaves. Leave out for items that stay in the panel. */
  overMap?: (world: Point | null, altKey: boolean) => void
  drop: (target: DropTarget) => void
}

// A press must move this far before it becomes a drag, so clicks stay clicks.
const DRAG_THRESHOLD_PX = 5
const ACTIVE = 'data-drop-active'
const INTO_CLOSED = 'data-into-closed'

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
  // The free place of the dragged row belongs to the folder around it.
  const surroundings = element?.closest('[data-dragged]')?.parentElement ?? element
  const zone = surroundings?.closest<HTMLElement>('[data-drop-kind]')
  return zone?.dataset.dropKind === kind ? zone : null
}

/** Whether a folder shows its contents. The top level always does. */
function isOpen(zone: HTMLElement) {
  return !zone.dataset.dropFolder || zone.querySelector('[aria-expanded]')?.getAttribute('aria-expanded') === 'true'
}

/**
 * Starts a pointer drag from a panel row. Works with mouse, pen and touch,
 * unlike HTML drag and drop. Controls inside the row keep their own clicks.
 *
 * The row hangs on the pointer as a card. Meanwhile the list makes room in the
 * folder under the pointer, at the place the row will take there.
 */
export function startItemDrag(event: PointerEvent, drag: ItemDrag) {
  const control = (event.target as Element).closest('button, input')
  if (event.button !== 0 || (control && control !== event.currentTarget)) {
    return
  }
  const start = { x: event.clientX, y: event.clientY }
  const row = (event.currentTarget as Element).closest('li')!
  const list = row.closest('[data-drop-folder=""]')!
  let card: DragCard | null = null
  let target: DropTarget | null = null

  const find = (move: PointerEvent): DropTarget | null => {
    const element = document.elementFromPoint(move.clientX, move.clientY)
    // Between two rows nothing changes, or the list would jump on the way to the next folder.
    if (element instanceof HTMLUListElement && element.childElementCount && target?.type === 'folder') {
      return target
    }
    const zone = zoneAt(element, drag.kind)
    const folderId = zone?.dataset.dropFolder || null
    highlight(zone && drag.accepts?.(folderId) !== false ? zone : null)
    if (highlighted) {
      return { type: 'folder', folderId }
    }
    const world = drag.overMap && element?.closest('.map-view') && useEditorStore().map?.clientToWorld(move.clientX, move.clientY)
    return world ? { type: 'map', world, altKey: move.altKey } : null
  }

  /** Shows the row in this folder of the list. */
  const showIn = (folderId: string | null) => {
    const last = dragged.value?.id === drag.id ? dragged.value : null
    if (last?.folderId !== folderId) {
      const leftHome = Boolean(last?.leftHome) || folderId !== drag.folderId
      void slideRows(list, () => (dragged.value = { id: drag.id, folderId, leftHome }))
    }
  }

  const onMove = (move: PointerEvent) => {
    // A second finger has nothing to do with the drag.
    if (move.pointerId !== event.pointerId) {
      return
    }
    if (!card) {
      if (Math.hypot(move.clientX - start.x, move.clientY - start.y) < DRAG_THRESHOLD_PX) {
        return
      }
      card = createCard(row, start)
      showIn(drag.folderId)
    }
    target = find(move)
    const intoClosed = target?.type === 'folder' && !isOpen(highlighted as HTMLElement)
    // A closed folder has no room to make. The free place stays, but empty: closing
    // it now could move the folder away from under the pointer.
    list.toggleAttribute(INTO_CLOSED, intoClosed)
    if (!intoClosed) {
      showIn(target?.type === 'folder' ? target.folderId : drag.folderId)
    }
    drag.overMap?.(target?.type === 'map' ? target.world : null, move.altKey)
    // Over the map, the map shows the item where it will land.
    card.element.hidden = target?.type === 'map'
    card.element.toggleAttribute(INTO_CLOSED, intoClosed)
    card.moveTo(move.clientX, move.clientY)
  }

  const onEnd = (end: PointerEvent) => {
    if (end.pointerId === event.pointerId) {
      void finish(end.type === 'pointerup' ? target : null)
    }
  }

  const finish = async (dropped: DropTarget | null) => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onEnd)
    window.removeEventListener('pointercancel', onEnd)
    window.removeEventListener('keydown', onKey, true)
    if (!card) {
      return
    }
    highlight(null)
    list.removeAttribute(INTO_CLOSED)
    drag.overMap?.(null, false)
    suppressNextClick()
    await slideRows(list, () => {
      if (dropped) {
        drag.drop(dropped)
      }
      dragged.value = null
    })
    card.release(dropped?.type === 'folder' ? rowOf(drag.id) : null)
  }

  const onKey = (key: KeyboardEvent) => {
    if (key.key === 'Escape' && card) {
      key.stopPropagation()
      void finish(null)
    }
  }

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onEnd)
  window.addEventListener('pointercancel', onEnd)
  window.addEventListener('keydown', onKey, true)
}

interface DragCard {
  element: HTMLElement
  moveTo: (x: number, y: number) => void
  /** Puts the card down on the row if it is right below. Otherwise it fades where it is. */
  release: (row: HTMLElement | null) => void
}

/** A copy of the row that hangs on the pointer where it was grabbed. */
function createCard(row: HTMLElement, grabbed: Point): DragCard {
  // A folder is only its first line, without its contents.
  const face = row.firstElementChild as HTMLElement
  const { left, top, width } = face.getBoundingClientRect()
  const element = document.createElement('div')
  element.className = 'drag-card'
  element.inert = true
  element.style.width = `${width}px`
  element.style.transformOrigin = `${grabbed.x - left}px ${grabbed.y - top}px`
  const copy = face.cloneNode(true) as HTMLElement
  copy.removeAttribute('data-row')
  element.append(copy)
  document.body.append(element)
  return {
    element,
    moveTo: (x, y) => (element.style.translate = `${x - grabbed.x + left}px ${y - grabbed.y + top}px`),
    release(target) {
      const place = target?.getBoundingClientRect()
      if (place && Math.abs(place.top - element.getBoundingClientRect().top) < place.height) {
        element.dataset.settled = ''
        element.style.width = `${place.width}px`
        element.style.translate = `${place.left}px ${place.top}px`
      }
      else {
        element.dataset.released = ''
      }
      void Promise.allSettled(element.getAnimations().map(animation => animation.finished)).then(() => element.remove())
    },
  }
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
