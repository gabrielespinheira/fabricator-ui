import { describe, expect, it } from "vitest"

import { getFreePosition } from "./canvas-space"

const size = { width: 100, height: 40 }

function isClear(
  spot: { x: number; y: number },
  taken: { x: number; y: number; width: number; height: number }[]
) {
  return taken.every(
    (rect) =>
      spot.x + size.width <= rect.x ||
      spot.x >= rect.x + rect.width ||
      spot.y + size.height <= rect.y ||
      spot.y >= rect.y + rect.height
  )
}

describe("getFreePosition", () => {
  it("centres on the point when nothing is there", () => {
    expect(getFreePosition(size, { x: 200, y: 100 }, [])).toEqual({
      x: 150,
      y: 80,
    })
  })

  it("covers nothing, and stays in view while there is room", () => {
    const taken = [
      { x: 100, y: 50, width: 200, height: 100 },
      { x: 100, y: 200, width: 200, height: 40 },
    ]
    const view = { x: 0, y: 0, width: 400, height: 400 }
    const spot = getFreePosition(size, { x: 200, y: 100 }, taken, view)
    expect(isClear(spot, taken)).toBe(true)
    expect(spot.x).toBeGreaterThanOrEqual(0)
    expect(spot.y + size.height).toBeLessThanOrEqual(400)
  })

  it("goes past the view once it's full", () => {
    const taken = [{ x: 0, y: 0, width: 400, height: 400 }]
    const view = { x: 0, y: 0, width: 400, height: 400 }
    const spot = getFreePosition(size, { x: 200, y: 200 }, taken, view)
    expect(isClear(spot, taken)).toBe(true)
  })
})
