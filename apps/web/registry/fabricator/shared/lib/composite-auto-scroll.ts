// Scrolls what is under a dragged piece while the pointer rests near an edge:
// the list under it, the board around that, then the page.
import {
  type Axis,
  getEdgePull,
  type Point,
} from "@/registry/bases/__base__/lib/composite-model"

type Scroller = Record<Axis, boolean> & {
  element: HTMLElement
  isPage: boolean
  isSnapping: boolean
}

// Pixels a millisecond, with the pointer right at the edge.
const SPEED = 1
// Brushing an edge on the way past doesn't throw the list.
const EASE_IN = 400

// Test environments may not know the property.
const isSnap = (type?: string) => Boolean(type) && type !== "none"

function getScrollers(under: Element) {
  const { documentElement, body } = under.ownerDocument
  const page = under.ownerDocument.scrollingElement as HTMLElement | null
  const scrollers: Scroller[] = []
  for (
    let element = under as HTMLElement | null;
    element && element !== body && element !== documentElement;
    element = element.parentElement
  ) {
    const { overflowX, overflowY, scrollSnapType } = getComputedStyle(element)
    const x = /auto|scroll/.test(overflowX)
    const y = /auto|scroll/.test(overflowY)
    const isSnapping = isSnap(scrollSnapType)
    if (x || y) scrollers.push({ element, isPage: false, isSnapping, x, y })
  }
  if (page) {
    // A dialog locks the page behind it by hiding its overflow.
    const styles = [documentElement, body].map((node) => getComputedStyle(node))
    scrollers.push({
      element: page,
      isPage: true,
      isSnapping: isSnap(getComputedStyle(page).scrollSnapType),
      x: !styles.some(({ overflowX }) => /hidden|clip/.test(overflowX)),
      y: !styles.some(({ overflowY }) => /hidden|clip/.test(overflowY)),
    })
  }
  return scrollers
}

function getPull({ element, isPage }: Scroller, axis: Axis, point: Point) {
  const box = isPage ? { left: 0, top: 0 } : element.getBoundingClientRect()
  return axis === "x"
    ? getEdgePull(point.x - box.left, element.clientWidth)
    : getEdgePull(point.y - box.top, element.clientHeight)
}

export function createAutoScroll() {
  let under: Element | undefined
  let scrollers: Scroller[] = []
  let last = 0
  let pulledFor = 0
  // Scroll snapping would undo each small step.
  const snapping = new Map<HTMLElement, string>()

  function scroll(
    { element, isSnapping }: Scroller,
    axis: Axis,
    distance: number
  ) {
    if (isSnapping && !snapping.has(element)) {
      snapping.set(element, element.style.scrollSnapType)
      element.style.scrollSnapType = "none"
    }
    // Less than a pixel may round to none.
    const step = Math.sign(distance) * Math.max(1, Math.abs(distance))
    const side = axis === "x" ? "scrollLeft" : "scrollTop"
    const before = element[side]
    element.scrollBy({
      [axis === "x" ? "left" : "top"]: step,
      behavior: "instant",
    })
    return element[side] !== before
  }

  return {
    /** Scrolls for one frame. The scroll event asks the gesture for the next. */
    step(point: Point, element: Element | undefined) {
      if (element !== under) {
        under = element
        scrollers = element ? getScrollers(element) : []
      }
      const now = performance.now()
      const elapsed = Math.min(32, now - last)
      last = now
      const pulls = scrollers.flatMap((scroller) =>
        (["x", "y"] as const).flatMap((axis) => {
          const pull = scroller[axis] ? getPull(scroller, axis, point) : 0
          return pull ? [{ scroller, axis, pull }] : []
        })
      )
      if (pulls.length === 0) {
        pulledFor = 0
        return
      }
      pulledFor += elapsed
      const speed = SPEED * Math.min(1, pulledFor / EASE_IN) * elapsed
      // The innermost one that still has somewhere to go, in each direction.
      const done = new Set<Axis>()
      for (const { scroller, axis, pull } of pulls)
        if (!done.has(axis) && scroll(scroller, axis, pull * speed))
          done.add(axis)
    },
    stop() {
      under = undefined
      scrollers = []
      pulledFor = 0
      for (const [element, value] of snapping)
        element.style.scrollSnapType = value
      snapping.clear()
    },
  }
}
