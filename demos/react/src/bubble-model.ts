export const BUBBLE_SIZE = 44
export const BUBBLE_MARGIN = 12

export type BubbleSpot = { side: "left" | "right"; ratio: number }

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function placeBubbleInViewport(
  spot: BubbleSpot,
  viewport: { width: number; height: number }
) {
  const minX = BUBBLE_MARGIN
  const maxX = Math.max(minX, viewport.width - BUBBLE_SIZE - BUBBLE_MARGIN)
  const minY = BUBBLE_MARGIN
  const maxY = Math.max(
    minY,
    viewport.height - BUBBLE_SIZE - BUBBLE_MARGIN - 24
  )
  return {
    x: spot.side === "left" ? minX : maxX,
    y: minY + clamp(spot.ratio, 0, 1) * (maxY - minY),
  }
}

export function snapBubbleSpot(
  point: { x: number; y: number },
  viewport: { width: number; height: number }
): BubbleSpot {
  const minX = BUBBLE_MARGIN
  const maxX = Math.max(minX, viewport.width - BUBBLE_SIZE - BUBBLE_MARGIN)
  const minY = BUBBLE_MARGIN
  const maxY = Math.max(
    minY,
    viewport.height - BUBBLE_SIZE - BUBBLE_MARGIN - 24
  )
  const middle = (minX + maxX) / 2
  const span = maxY - minY
  return {
    side: point.x < middle ? "left" : "right",
    ratio: span > 0 ? clamp((point.y - minY) / span, 0, 1) : 0,
  }
}
