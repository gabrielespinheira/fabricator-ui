import { describe, expect, it } from "vitest"

import {
  BUBBLE_MARGIN,
  BUBBLE_SIZE,
  placeBubbleInViewport,
  snapBubbleSpot,
} from "./bubble-model"

describe("full-screen block bubble placement", () => {
  const viewport = { width: 440, height: 894 }

  it("snaps to the nearer horizontal edge and clamps vertical ratio", () => {
    expect(snapBubbleSpot({ x: 80, y: 200 }, viewport).side).toBe("left")
    expect(snapBubbleSpot({ x: 320, y: 200 }, viewport).side).toBe("right")
    expect(snapBubbleSpot({ x: 320, y: -100 }, viewport).ratio).toBe(0)
    expect(snapBubbleSpot({ x: 320, y: 2000 }, viewport).ratio).toBe(1)
  })

  it("keeps the bubble inside the viewport on left and right edges", () => {
    const left = placeBubbleInViewport({ side: "left", ratio: 0.5 }, viewport)
    const right = placeBubbleInViewport({ side: "right", ratio: 0.5 }, viewport)
    expect(left.x).toBe(BUBBLE_MARGIN)
    expect(right.x).toBe(viewport.width - BUBBLE_SIZE - BUBBLE_MARGIN)
    expect(left.y).toBe(right.y)
  })
})
