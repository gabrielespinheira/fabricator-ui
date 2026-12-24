// Where the block menu's bubble rests. Pure, so its tests can read it.

export type BubbleSide = "left" | "right"

/** A resting place that survives a rotation: a side and a share of the height. */
export type BubbleSpot = { side: BubbleSide; ratio: number }

type Insets = { top: number; right: number; bottom: number; left: number }

/** The box the bubble's top-left corner may rest in. */
export type BubbleFrame = {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

/** Clear of the edges by this much, past the safe areas. */
export const BUBBLE_MARGIN = 12

export function getBubbleFrame({
  width,
  height,
  insets,
  size,
}: {
  width: number
  height: number
  insets: Insets
  size: number
}): BubbleFrame {
  const minX = insets.left + BUBBLE_MARGIN
  const minY = insets.top + BUBBLE_MARGIN
  return {
    minX,
    maxX: Math.max(minX, width - insets.right - BUBBLE_MARGIN - size),
    minY,
    maxY: Math.max(minY, height - insets.bottom - BUBBLE_MARGIN - size),
  }
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

/** The spot a drag let go at: the nearer side, at that height. */
export function getBubbleSpot(
  frame: BubbleFrame,
  point: { x: number; y: number }
): BubbleSpot {
  const middle = (frame.minX + frame.maxX) / 2
  const span = frame.maxY - frame.minY
  const y = clamp(point.y, frame.minY, frame.maxY)
  return {
    side: point.x < middle ? "left" : "right",
    ratio: span > 0 ? (y - frame.minY) / span : 0,
  }
}

/** Where a spot puts the bubble in this frame. */
export function placeBubble(frame: BubbleFrame, spot: BubbleSpot) {
  return {
    x: spot.side === "left" ? frame.minX : frame.maxX,
    y: frame.minY + clamp(spot.ratio, 0, 1) * (frame.maxY - frame.minY),
  }
}
