// Where a new node goes when nobody pointed at a place: the nearest spot to
// the middle of the view that covers nothing.

import {
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
} from "./canvas-model"

/** Room kept around a new node, in canvas units. */
const SPACE_GAP = 16
/** How far apart the spots tried are. */
const STEP = 24
/** How many rings of spots to try before settling for the middle. */
const RINGS = 48

function isFree(rect: CanvasRect, taken: readonly CanvasRect[], gap: number) {
  return taken.every(
    (other) =>
      rect.x + rect.width + gap <= other.x ||
      rect.x - gap >= other.x + other.width ||
      rect.y + rect.height + gap <= other.y ||
      rect.y - gap >= other.y + other.height
  )
}

/**
 * The top start corner for something of `size`, as near to being centred on
 * `near` as it can be without covering `taken`. Spots below and beside come
 * before spots above at the same distance, since work grows down. Inside
 * `view` first; past it only when the view is full.
 */
function getFreePosition(
  size: CanvasSize,
  near: CanvasPosition,
  taken: readonly CanvasRect[],
  view?: CanvasRect,
  gap = SPACE_GAP
): CanvasPosition {
  const reach = STEP * RINGS
  const close = taken.filter(
    (rect) =>
      rect.x < near.x + reach + size.width &&
      rect.x + rect.width > near.x - reach - size.width &&
      rect.y < near.y + reach + size.height &&
      rect.y + rect.height > near.y - reach - size.height
  )
  const at = (x: number, y: number) => ({
    x: Math.round(x - size.width / 2),
    y: Math.round(y - size.height / 2),
    ...size,
  })
  let outside: CanvasPosition | null = null
  for (let ring = 0; ring < RINGS; ring += 1) {
    const count = Math.max(1, ring * 8)
    for (let index = 0; index < count; index += 1) {
      const angle = Math.PI / 2 + (index / count) * 2 * Math.PI
      const rect = at(
        near.x + Math.cos(angle) * ring * STEP,
        near.y + Math.sin(angle) * ring * STEP
      )
      if (!isFree(rect, close, gap)) continue
      const isInView =
        !view ||
        (rect.x >= view.x &&
          rect.y >= view.y &&
          rect.x + rect.width <= view.x + view.width &&
          rect.y + rect.height <= view.y + view.height)
      if (isInView) return { x: rect.x, y: rect.y }
      outside ??= { x: rect.x, y: rect.y }
    }
  }
  if (outside) return outside
  const { x, y } = at(near.x, near.y)
  return { x, y }
}

export { getFreePosition, SPACE_GAP }
