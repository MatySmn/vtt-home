import { prefersReducedMotion } from '~/lib/motion'

// A little longer than other movements, so the eye can follow rows that make room.
const SLIDE = { duration: 180, easing: 'cubic-bezier(0.2, 0.6, 0.2, 1)' }

const running = new Set<Animation>()

/** Changes a folder tree and lets its rows slide to their new places instead of jumping. */
export async function slideRows(list: Element, change: () => void) {
  const before = places(list)
  change()
  await nextTick()
  running.forEach(animation => animation.cancel())
  running.clear()
  if (prefersReducedMotion()) {
    return
  }
  const { top, bottom } = list.getBoundingClientRect()
  const shifts = new Map<Element, number>()
  const slides: [Element, number][] = []
  for (const [row, now] of places(list)) {
    // Rows move along with the folder around them. Only the difference is their own way.
    const shared = shifts.get(row.parentElement!.closest('li')!) ?? 0
    const shift = before.has(row) ? before.get(row)!.top - now.top : shared
    shifts.set(row, shift)
    const isVisible = Math.min(now.top, now.top + shift) < bottom && Math.max(now.bottom, now.bottom + shift) > top
    if (shift !== shared && isVisible) {
      slides.push([row, shift - shared])
    }
  }
  // Only now, because measuring between two animations would cost a layout each time.
  for (const [row, distance] of slides) {
    // Not a transform: the browser would make a layer for every row and sort them all in each frame.
    const animation = row.animate([{ top: `${distance}px` }, { top: 0 }], SLIDE)
    running.add(animation)
    animation.onfinish = () => running.delete(animation)
  }
}

/** Where the rows are. Those inside a dragged folder are hidden and have no place. */
function places(list: Element) {
  return new Map([...list.querySelectorAll('li')]
    .map(row => [row, row.getBoundingClientRect()] as const)
    .filter(([, { height }]) => height))
}
