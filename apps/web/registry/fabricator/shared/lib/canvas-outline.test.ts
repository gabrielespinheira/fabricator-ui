import { describe, expect, it } from "vitest"

import {
  getOutlineAnchor,
  getOutlineCrossing,
  getOutlinePolygon,
  isInsideOutline,
} from "./canvas-outline"

const box = { x: 100, y: 50, width: 200, height: 100 }
const diamond = getOutlinePolygon("M100 0L200 50L100 100L0 50Z")
const ellipse = getOutlinePolygon(
  "M0 50A100 50 0 1 1 200 50A100 50 0 1 1 0 50Z"
)

describe("getOutlinePolygon", () => {
  it("reads every command and packed numbers", () => {
    const [part = []] = getOutlinePolygon(
      "M10-5H20V.5L-3-4Q0 0 10 10C1 1 2 2 3 3Z"
    )
    expect(part.slice(0, 4)).toEqual([
      { x: 10, y: -5 },
      { x: 20, y: -5 },
      { x: 20, y: 0.5 },
      { x: -3, y: -4 },
    ])
    expect(part[part.length - 1]).toEqual({ x: 3, y: 3 })
  })

  it("follows arcs round the right way", () => {
    const points = ellipse.flat()
    expect(Math.max(...points.map(({ y }) => y))).toBeCloseTo(100, 0)
    expect(Math.min(...points.map(({ y }) => y))).toBeCloseTo(0, 0)
    for (const { x, y } of points)
      expect(((x - 100) / 100) ** 2 + ((y - 50) / 50) ** 2).toBeCloseTo(1, 5)
  })

  it("keeps the parts of a shape apart and refuses relative commands", () => {
    expect(getOutlinePolygon("M0 0H10V10ZM20 20H30V30Z")).toHaveLength(2)
    expect(() => getOutlinePolygon("m0 0l10 10")).toThrow("absolute")
  })
})

describe("attaching a line", () => {
  it("meets the shape, not its box", () => {
    expect(getOutlineAnchor(diamond, box, "right")).toEqual({ x: 300, y: 100 })
    const slope = getOutlineAnchor(diamond, box, "right", 0.25)
    expect(slope).toEqual({ x: 250, y: 75 })
    expect(getOutlineAnchor(null, box, "bottom", 0.25)).toEqual({
      x: 150,
      y: 150,
    })
  })

  it("falls back to the box where the shape isn't", () => {
    const low = getOutlinePolygon("M0 80H200V100H0Z")
    expect(getOutlineAnchor(low, box, "left", 0.2)).toEqual({ x: 100, y: 70 })
  })

  it("crosses the edge on the way to the middle", () => {
    const point = getOutlineCrossing(diamond, box, { x: 400, y: 100 })
    expect(point).toEqual({ x: 300, y: 100 })
    const corner = getOutlineCrossing(null, box, { x: 400, y: 200 })
    expect(corner.y).toBeCloseTo(150)
    expect(corner.x).toBeCloseTo(300)
    const slope = getOutlineCrossing(ellipse, box, { x: 400, y: 300 })
    expect(
      ((slope.x - 200) / 100) ** 2 + ((slope.y - 100) / 50) ** 2
    ).toBeCloseTo(1, 2)
  })
})

describe("pressing a shape", () => {
  it("misses the corners of its box", () => {
    expect(isInsideOutline(diamond, box, { x: 200, y: 100 })).toBe(true)
    expect(isInsideOutline(diamond, box, { x: 105, y: 55 })).toBe(false)
    expect(isInsideOutline(null, box, { x: 105, y: 55 })).toBe(true)
    expect(isInsideOutline(null, box, { x: 95, y: 55 })).toBe(false)
  })
})
