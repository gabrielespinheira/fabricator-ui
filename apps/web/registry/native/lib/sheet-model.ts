// What a sheet does under a finger. No React Native imports, so it stays testable
// anywhere; the "worklet" directive lets the gesture run it on the UI thread.

export type SheetSide = "top" | "right" | "bottom" | "left"
export type SwipeDirection = "up" | "right" | "down" | "left"

// The website's drawer dismisses at these: half its size, or a flick of 0.5pt/ms.
const DISMISS_FRACTION = 0.5
const MIN_DISMISS_DISTANCE = 10
const FLICK_VELOCITY = 500

const MIN_RELEASE_SCALE = 0.1

// Pulling a sheet past open gives way less and less, up to this far.
const MAX_OVERDRAG = 40
const OVERDRAG_SOFTNESS = 120

// The shadow ring is drawn outside the panel; this keeps it off screen too.
const CLOSED_MARGIN = 24

const SWIPE_SIDES: Record<SwipeDirection, SheetSide> = {
  up: "top",
  right: "right",
  down: "bottom",
  left: "left",
}

/** The side a Drawer sits on: it swipes away toward its own edge. */
export function getSideForSwipe(direction: SwipeDirection) {
  return SWIPE_SIDES[direction]
}

export function getSwipeAxis(side: SheetSide): "x" | "y" {
  "worklet"
  return side === "top" || side === "bottom" ? "y" : "x"
}

/** The sign of a movement toward the edge the sheet closes against. */
function getClosingSign(side: SheetSide) {
  "worklet"
  return side === "bottom" || side === "right" ? 1 : -1
}

/** Where a sheet of this size rests when it's closed. */
export function getClosedOffset(side: SheetSide, size: number) {
  "worklet"
  return getClosingSign(side) * (size + CLOSED_MARGIN)
}

/** Where the panel sits for a finger this far from where it started. */
export function getDragOffset(side: SheetSide, translation: number) {
  "worklet"
  const sign = getClosingSign(side)
  const distance = translation * sign
  if (distance >= 0) return sign * distance
  return -sign * MAX_OVERDRAG * (1 - 1 / (1 - distance / OVERDRAG_SOFTNESS))
}

/**
 * Whether letting go dismisses the sheet. `translation` and `velocity` are the
 * gesture's own, on the sheet's axis; `size` is the panel's along it.
 */
export function shouldDismissSheet({
  side,
  size,
  translation,
  velocity,
}: {
  side: SheetSide
  size: number
  translation: number
  velocity: number
}) {
  "worklet"
  if (size <= 0) return false
  const sign = getClosingSign(side)
  const distance = translation * sign
  const speed = velocity * sign
  if (distance <= 0 || speed <= -FLICK_VELOCITY) return false
  if (speed >= FLICK_VELOCITY) return true
  return distance >= Math.max(size * DISMISS_FRACTION, MIN_DISMISS_DISTANCE)
}

/**
 * How long a released sheet takes to leave: the harder the flick, the quicker,
 * so it carries the finger's speed. Never longer than the role's own timing.
 */
export function getDismissDuration({
  remaining,
  velocity,
  duration,
}: {
  remaining: number
  velocity: number
  duration: number
}) {
  "worklet"
  if (velocity <= 0) return duration
  const flight = (remaining / velocity) * 1000
  return Math.min(duration, Math.max(flight, duration * MIN_RELEASE_SCALE))
}

export type SnapPoint = number | string

export function getSnapSize(point: SnapPoint, viewport: number) {
  if (typeof point === "number")
    return Math.min(viewport, point <= 1 ? point * viewport : point)
  const match = /^(\d+(?:\.\d+)?)(px|rem)$/.exec(point.trim())
  if (!match) return 0
  return Math.min(viewport, Number(match[1]) * (match[2] === "rem" ? 16 : 1))
}

export function getDrawerSnapSizes(
  points: readonly SnapPoint[],
  viewport: number
) {
  return [
    ...new Set(
      points
        .map((point) => getSnapSize(point, viewport))
        .filter((size) => Number.isFinite(size) && size > 0)
    ),
  ].sort((a, b) => a - b)
}

/** Positive translation and velocity move toward the closing edge. */
export function getNextSnapSize(
  sizes: readonly number[],
  current: number,
  translation: number,
  velocity: number
) {
  "worklet"
  const projected = current - translation
  let nearest = 0
  for (const size of sizes) {
    if (velocity >= FLICK_VELOCITY && size >= current) break
    if (velocity <= -FLICK_VELOCITY && size > current) return size
    if (Math.abs(projected - size) <= Math.abs(projected - nearest))
      nearest = size
  }
  if (velocity >= FLICK_VELOCITY) {
    for (let i = sizes.length - 1; i >= 0; i--) {
      const size = sizes[i]
      if (size !== undefined && size < current) return size
    }
    return 0
  }
  return nearest
}

/** How the page behind a drawer is covered: a scrim that fades, one that doesn't, or none. */
export type DrawerOverlay = "fade" | "static" | "none"

/**
 * The overlay a drawer draws. It only changes the look: a modal drawer without
 * one still closes on an outside press, and a non-modal drawer leaves the page
 * usable under one.
 */
export function getDrawerOverlay(
  overlay: DrawerOverlay | undefined,
  modal: boolean | "trap-focus"
): DrawerOverlay {
  return overlay ?? (modal === true ? "fade" : "none")
}

/**
 * The scrim's opacity. `fade` is the panel's own fade (Reduce Motion animates
 * it), `travelled` how far the panel is toward closed, from 0 to 1, and
 * `shown` whether the sheet is open, as 1 or 0.
 */
export function getOverlayOpacity(
  overlay: DrawerOverlay,
  { fade, travelled, shown }: { fade: number; travelled: number; shown: number }
) {
  "worklet"
  if (overlay === "none") return 0
  if (overlay === "static") return shown
  return fade * (1 - travelled)
}

type Edges = { top: number; right: number; bottom: number; left: number }

/**
 * Margins that float a sheet `inset` from the edges it meets, and the padding
 * that keeps its content out of the safe areas past them. The free edge gets
 * neither: the sheet's size sets where it ends.
 */
export function getFloatingFrame(side: SheetSide, inset: number, safe: Edges) {
  const meets: Record<keyof Edges, boolean> = {
    top: side !== "bottom",
    right: side !== "left",
    bottom: side !== "top",
    left: side !== "right",
  }
  const margin = (edge: keyof Edges) => (meets[edge] ? inset : 0)
  const padding = (edge: keyof Edges) =>
    meets[edge] ? Math.max(0, safe[edge] - inset) : 0
  return {
    marginTop: margin("top"),
    marginRight: margin("right"),
    marginBottom: margin("bottom"),
    marginLeft: margin("left"),
    paddingTop: padding("top"),
    paddingRight: padding("right"),
    paddingBottom: padding("bottom"),
    paddingLeft: padding("left"),
  }
}
