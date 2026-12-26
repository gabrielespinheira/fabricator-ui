// One tooltip that travels: moving from a trigger to the next, the new tooltip
// starts where the old one is drawn, with its speed, and springs to its own
// place. Only its place moves. Its size is its label's from the start, so the
// flight runs on the compositor and never lays anything out.
import {
  isSpringAtRest,
  type SpringConfig,
  type SpringState,
  stepSpring,
} from "@/registry/bases/__base__/lib/spring-model"

export type TooltipPoint = { x: number; y: number }

type TooltipBox = {
  left: number
  top: number
  width: number
  height: number
}

/** How far the tooltip is from its place, and how fast it moves, per axis. */
export type TooltipFrame = { x: SpringState; y: SpringState }

const FRAME_MS = 1000 / 60
const MAX_FRAMES = 90

// Past this, two triggers aren't neighbours: a tooltip crossing the page
// draws the eye to the flight, so it opens in place.
const MAX_DISTANCE_PX = 240

// The old tooltip leaves the page a frame or so after the new one opens.
const HANDOVER_MS = 100

/**
 * The point of a tooltip that stays with its trigger whatever its label's
 * length: the middle of the edge facing the trigger, or that edge's corner
 * when it is aligned to one. Tooltips travel from point to point, so a column
 * of them keeps its edge and a row its centres.
 */
export function getTooltipPoint(
  box: TooltipBox,
  side: string | undefined,
  align: string | undefined,
  isRtl = false
): TooltipPoint {
  const right = box.left + box.width
  const bottom = box.top + box.height
  const start = isRtl ? "right" : "left"
  const end = isRtl ? "left" : "right"
  const physical =
    side === "inline-start" ? start : side === "inline-end" ? end : side
  const pick = (from: number, to: number, isFlipped = false) => {
    if (align !== "start" && align !== "end") return (from + to) / 2
    return (align === "start") !== isFlipped ? from : to
  }
  if (physical === "left") return { x: right, y: pick(box.top, bottom) }
  if (physical === "right") return { x: box.left, y: pick(box.top, bottom) }
  return {
    x: pick(box.left, right, isRtl),
    y: physical === "bottom" ? box.top : bottom,
  }
}

/**
 * Whether the last tooltip handed over to a new one. A tooltip the pointer
 * left, or one still open beside the new one, didn't: the new one opens in
 * place.
 */
export function didTooltipHandOver(
  last: { isClosed: boolean; isInstant: boolean; removedAt: number | null },
  now: number
) {
  if (!last.isClosed || !last.isInstant) return false
  return last.removedAt === null || now - last.removedAt < HANDOVER_MS
}

/**
 * The flight from the start to rest, a frame every 60th of a second, ending
 * exactly in place. Empty when there is nowhere to travel or it is too far.
 */
export function getTooltipFlight(
  start: TooltipFrame,
  spring: SpringConfig
): TooltipFrame[] {
  const distance = Math.hypot(start.x.value, start.y.value)
  if (distance < 1 || distance > MAX_DISTANCE_PX) return []
  const frames = [start]
  let { x, y } = start
  while (
    frames.length < MAX_FRAMES &&
    !(isSpringAtRest(x, 0) && isSpringAtRest(y, 0))
  ) {
    x = stepSpring(x, 0, spring, FRAME_MS / 1000)
    y = stepSpring(y, 0, spring, FRAME_MS / 1000)
    frames.push({ x, y })
  }
  frames.push(REST)
  return frames
}

const REST: TooltipFrame = {
  x: { value: 0, velocity: 0 },
  y: { value: 0, velocity: 0 },
}

export function getTooltipFlightDuration(frames: TooltipFrame[]) {
  return Math.max(0, frames.length - 1) * FRAME_MS
}

/** Where the tooltip is drawn this long into its flight, and its speed. */
export function readTooltipFlight(
  frames: TooltipFrame[],
  elapsedMs: number
): TooltipFrame {
  const position = Math.max(0, elapsedMs) / FRAME_MS
  const index = Math.floor(position)
  const from = frames[index]
  const to = frames[index + 1]
  if (!from || !to) return REST
  const progress = position - index
  const mix = (a: SpringState, b: SpringState) => ({
    value: a.value + (b.value - a.value) * progress,
    velocity: a.velocity + (b.velocity - a.velocity) * progress,
  })
  return { x: mix(from.x, to.x), y: mix(from.y, to.y) }
}
