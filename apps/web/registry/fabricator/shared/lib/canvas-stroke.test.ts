import { describe, expect, it } from "vitest"

import {
  getStrokeBounds,
  getStrokeDistance,
  getStrokeDrawing,
  simplifyStroke,
} from "./canvas-stroke"
import { type CanvasStrokePoint } from "./canvas-tool-model"

/** A half circle, as a pointer would report it. */
const arc = Array.from({ length: 181 }, (_, degree): CanvasStrokePoint => {
  const angle = (degree * Math.PI) / 180
  return { x: Math.cos(angle) * 100, y: Math.sin(angle) * 100 }
})

/** Every number a path is made of. */
const getNumbers = (path: string) =>
  (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)

describe("simplifying a stroke", () => {
  it("keeps the ends of a straight one", () => {
    const line = Array.from({ length: 50 }, (_, x) => ({ x, y: x * 2 }))
    expect(simplifyStroke(line)).toEqual([line[0], line[49]])
  })

  it("stays within the tolerance of a curved one", () => {
    const kept = simplifyStroke(arc, 0.75)
    expect(kept.length).toBeLessThan(arc.length / 5)
    for (const point of arc)
      expect(getStrokeDistance(kept, point)).toBeLessThanOrEqual(0.75)
  })

  it("keeps a point where only the pressure changes", () => {
    const line = [0, 1, 2, 3, 4].map((x) => ({
      x: x * 10,
      y: 0,
      pressure: x === 2 ? 1 : 0.2,
    }))
    expect(simplifyStroke(line)).toHaveLength(5)
  })

  it("leaves a dot and a pair alone, and takes a long one", () => {
    expect(simplifyStroke([{ x: 1, y: 2 }])).toEqual([{ x: 1, y: 2 }])
    const long = Array.from({ length: 50_000 }, (_, x) => ({
      x,
      y: Math.sin(x / 20) * 40,
    }))
    expect(simplifyStroke(long).length).toBeLessThan(long.length)
  })
})

describe("drawing a stroke", () => {
  it("draws nothing, a dot, then a line through every point", () => {
    expect(getStrokeDrawing([], 4).path).toBe("")
    expect(getStrokeDrawing([{ x: 5, y: 6 }], 4)).toEqual({
      path: "M5 6h0.01",
      isFilled: false,
    })
    const { path, isFilled } = getStrokeDrawing(
      [
        { x: 0, y: 0 },
        { x: 10, y: 10 },
        { x: 20, y: 0 },
      ],
      4
    )
    expect(isFilled).toBe(false)
    expect(path).toMatch(/^M0 0C/)
    expect(path).toContain("10 10C")
    expect(path).toMatch(/20 0$/)
  })

  it("has no broken numbers where points repeat", () => {
    const { path } = getStrokeDrawing(
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 8, y: 0 },
        { x: 8, y: 0 },
      ],
      4
    )
    expect(path).not.toMatch(/NaN|Infinity/)
  })

  it("doesn't overshoot a sharp turn", () => {
    const { path } = getStrokeDrawing(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 101, y: 1 },
        { x: 0, y: 2 },
      ],
      4
    )
    expect(Math.max(...getNumbers(path))).toBeLessThan(103)
  })

  it("follows the pressure with its width", () => {
    const at = (pressure: number) =>
      [0, 50, 100].map((x) => ({ x, y: 0, pressure }))
    const getHeight = (pressure: number) => {
      const { path, isFilled } = getStrokeDrawing(at(pressure), 10)
      expect(isFilled).toBe(true)
      const [, y = 0] = getNumbers(path)
      return Math.abs(y) * 2
    }
    expect(getHeight(0.5)).toBeCloseTo(10)
    expect(getHeight(0)).toBeCloseTo(4)
    expect(getHeight(1)).toBeCloseTo(16)
  })
})

describe("where a stroke is", () => {
  it("gives its box, with room for its width", () => {
    expect(
      getStrokeBounds(
        [
          { x: 10, y: 10 },
          { x: 30, y: 20 },
        ],
        4
      )
    ).toEqual({ x: 8, y: 8, width: 24, height: 14 })
    expect(getStrokeBounds([])).toEqual({ x: 0, y: 0, width: 0, height: 0 })
  })

  it("measures from the line, not only its points", () => {
    const line = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ]
    expect(getStrokeDistance(line, { x: 50, y: 7 })).toBe(7)
    expect(getStrokeDistance([{ x: 0, y: 0 }], { x: 3, y: 4 })).toBe(5)
    expect(getStrokeDistance([], { x: 0, y: 0 })).toBe(Infinity)
  })
})
