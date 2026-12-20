import { describe, expect, it } from "vitest"

import {
  BUBBLE_MARGIN,
  getBubbleFrame,
  getBubbleSpot,
  placeBubble,
} from "./bubble-model"

const insets = { top: 59, right: 0, bottom: 34, left: 0 }
const portrait = getBubbleFrame({ width: 402, height: 874, insets, size: 48 })
const landscape = getBubbleFrame({
  width: 874,
  height: 402,
  insets: { top: 0, right: 59, bottom: 21, left: 59 },
  size: 48,
})

describe("the block menu's bubble", () => {
  it("rests inside the safe areas, clear of the edges", () => {
    expect(portrait).toEqual({
      minX: BUBBLE_MARGIN,
      maxX: 402 - BUBBLE_MARGIN - 48,
      minY: 59 + BUBBLE_MARGIN,
      maxY: 874 - 34 - BUBBLE_MARGIN - 48,
    })
  })

  it("snaps to the nearer side where it was let go", () => {
    expect(getBubbleSpot(portrait, { x: 120, y: 400 }).side).toBe("left")
    expect(getBubbleSpot(portrait, { x: 260, y: 400 }).side).toBe("right")
    expect(placeBubble(portrait, { side: "left", ratio: 0 })).toEqual({
      x: portrait.minX,
      y: portrait.minY,
    })
  })

  it("can't be dropped past the top or the bottom", () => {
    expect(getBubbleSpot(portrait, { x: 300, y: -40 }).ratio).toBe(0)
    expect(getBubbleSpot(portrait, { x: 300, y: 2000 }).ratio).toBe(1)
  })

  it("keeps its side and its share of the height through a rotation", () => {
    const spot = getBubbleSpot(portrait, { x: 380, y: 500 })
    const turned = placeBubble(landscape, spot)
    expect(turned.x).toBe(landscape.maxX)
    expect(
      (turned.y - landscape.minY) / (landscape.maxY - landscape.minY)
    ).toBeCloseTo(spot.ratio)
  })
})
