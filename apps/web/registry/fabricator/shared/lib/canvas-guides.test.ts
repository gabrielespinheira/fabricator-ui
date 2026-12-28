import { describe, expect, it } from "vitest"

import {
  getDragSnap,
  getSnap,
  indexCanvasGuides,
  snapToGrid,
} from "./canvas-guides"

describe("snapToGrid", () => {
  it("rounds to the nearest grid point", () => {
    expect(snapToGrid({ x: 13, y: 26 }, 10)).toEqual({ x: 10, y: 30 })
    expect(snapToGrid({ x: 13, y: 26 }, 0)).toEqual({ x: 13, y: 26 })
  })
})

describe("getSnap", () => {
  const other = { x: 200, y: 0, width: 100, height: 40 }

  it("returns identical guides from an index for overlapping, tied and nested-world coordinates", () => {
    const rects = Array.from({ length: 600 }, (_, n) => ({
      x: (n * 17) % 93,
      y: (n * 23) % 117,
      width: 14,
      height: 11,
    }))
    const index = indexCanvasGuides(rects)
    for (let n = -7; n < 128; n++) {
      const moving = { x: n + 0.5, y: n * 2, width: 8, height: 12 }
      expect(getSnap(moving, index)).toEqual(getSnap(moving, rects))
    }
  })
  it("aligns left edges within the threshold and draws the guide", () => {
    const snap = getSnap({ x: 204, y: 120, width: 80, height: 40 }, [other])
    expect(snap.position).toEqual({ x: 200, y: 120 })
    expect(snap.guides).toEqual([
      { orientation: "vertical", position: 200, from: 0, to: 160 },
    ])
  })

  it("aligns centres", () => {
    const snap = getSnap({ x: 400, y: 2, width: 100, height: 40 }, [other])
    expect(snap.position.y).toBe(0)
    expect(snap.guides[0]).toMatchObject({
      orientation: "horizontal",
      position: 0,
    })
  })

  it("falls back to the grid when nothing is close", () => {
    expect(
      getSnap({ x: 607, y: 513, width: 10, height: 10 }, [other], { grid: 20 })
        .position
    ).toEqual({ x: 600, y: 520 })
  })

  it("picks the nearest of several lines", () => {
    const snap = getSnap({ x: 297, y: 300, width: 100, height: 40 }, [
      other,
      { x: 302, y: 600, width: 10, height: 10 },
    ])
    expect(snap.position.x).toBe(300)
  })
})

describe("getDragSnap", () => {
  const other = { x: 200, y: 0, width: 100, height: 40 }

  it("leaves nodes where they are with no grid and nothing near", () => {
    const moving = [{ x: 107, y: 53, width: 100, height: 40 }]
    expect(getDragSnap(moving, []).shift).toEqual({ x: 0, y: 0 })
    expect(getDragSnap(moving, [], { grid: 20 }).shift).toEqual({ x: -7, y: 7 })
  })

  it("lines up the box around several nodes, by an edge neither has alone", () => {
    const moving = [
      { x: 400, y: 3, width: 60, height: 40 },
      { x: 500, y: 90, width: 60, height: 40 },
    ]
    const { shift, guides } = getDragSnap(moving, [other])
    expect(shift).toEqual({ x: 0, y: -3 })
    expect(guides).toEqual([
      { orientation: "horizontal", position: 0, from: 200, to: 560 },
    ])
  })
})
