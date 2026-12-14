// Carousel navigation the website and React Native share: which edges fade,
// the dots' window and keys, and how long a glide between slides takes.

// Past this much of the travel, content has left the edge.
const EDGE_EPSILON = 0.001

/**
 * Which edges have content past them, so only those fade. Progress is how far
 * through its travel the carousel is (0 at the start, 1 at the end); a loop
 * has content past both edges wherever it is.
 */
function getCarouselEdges({
  progress,
  canScrollPrev,
  canScrollNext,
  loop = false,
}: {
  progress: number
  canScrollPrev: boolean
  canScrollNext: boolean
  loop?: boolean
}) {
  if (!canScrollPrev && !canScrollNext) return { start: false, end: false }
  if (loop) return { start: canScrollPrev, end: canScrollNext }
  if (!Number.isFinite(progress)) {
    return { start: canScrollPrev, end: canScrollNext }
  }
  return {
    start: progress > EDGE_EPSILON,
    end: progress < 1 - EDGE_EPSILON,
  }
}

// Dots shown at once before the row windows, and the steps its edges shrink by.
const MAX_DOTS = 7
const EDGE_SCALES = [0.5, 0.75] as const

/**
 * The dots in view: past `max` the row windows around the selected dot, and
 * the dots at an edge with more beyond it shrink, as a phone's page control
 * does. `offset` is how many dots the row has moved by, `visible` how many
 * show, and each scale is 1 in full, smaller at an edge, 0 out of view.
 */
function getCarouselDots({
  count,
  selected,
  max = MAX_DOTS,
}: {
  count: number
  selected: number
  max?: number
}) {
  if (count <= 0) return { offset: 0, visible: 0, scales: [] as number[] }
  const current = Math.min(Math.max(selected, 0), count - 1)
  if (count <= max) {
    return { offset: 0, visible: count, scales: Array<number>(count).fill(1) }
  }
  const offset = Math.min(
    Math.max(current - Math.floor(max / 2), 0),
    count - max
  )
  const end = offset + max
  const scales = Array.from({ length: count }, (_, index): number =>
    index >= offset && index < end ? 1 : 0
  )
  EDGE_SCALES.forEach((scale, step) => {
    if (offset > 0) scales[offset + step] = scale
    if (end < count) scales[end - 1 - step] = scale
  })
  scales[current] = 1
  return { offset, visible: max, scales }
}

/**
 * The dot an arrow, Home or End key moves to, or null to leave the key alone.
 * The arrows follow the carousel's axis and mirror in right-to-left text.
 */
function getCarouselDotKey({
  key,
  index,
  count,
  orientation,
  direction,
  loop = false,
}: {
  key: string
  index: number
  count: number
  orientation: "horizontal" | "vertical"
  direction: "ltr" | "rtl"
  loop?: boolean
}): number | null {
  if (count <= 0) return null
  if (key === "Home") return 0
  if (key === "End") return count - 1
  const isRtl = direction === "rtl"
  const keys =
    orientation === "vertical"
      ? { previous: "ArrowUp", next: "ArrowDown" }
      : {
          previous: isRtl ? "ArrowRight" : "ArrowLeft",
          next: isRtl ? "ArrowLeft" : "ArrowRight",
        }
  const step = key === keys.next ? 1 : key === keys.previous ? -1 : 0
  if (step === 0) return null
  const target = index + step
  if (loop) return (target + count) % count
  return Math.min(Math.max(target, 0), count - 1)
}

// Embla's `duration` at the default speed: a little longer than its own 25,
// so a slide eases in instead of snapping. Embla draws 10 to 60 well.
const BASE_DURATION = 28
const MIN_DURATION = 10
const MAX_DURATION = 60

/** Embla's `duration` for the region's motion speed (`--motion-scale`). */
function getCarouselDuration(motionScale: number) {
  const scale = Number.isFinite(motionScale) ? motionScale : 1
  return Math.min(
    MAX_DURATION,
    Math.max(MIN_DURATION, Math.round(BASE_DURATION * scale))
  )
}

/**
 * How far the fade's gutter may reach past a horizontal carousel without
 * passing the window's edge, where it would scroll the page sideways. From
 * the carousel's box in viewport coordinates.
 */
function getCarouselFadeRoom({
  left,
  right,
  width,
}: {
  left: number
  right: number
  width: number
}) {
  return Math.max(0, Math.floor(Math.min(left, width - right)))
}

export {
  getCarouselDotKey,
  getCarouselFadeRoom,
  getCarouselDots,
  getCarouselDuration,
  getCarouselEdges,
}
