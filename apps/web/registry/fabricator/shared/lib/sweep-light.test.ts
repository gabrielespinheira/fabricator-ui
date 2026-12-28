import { describe, expect, it } from "vitest"

import { PALETTE_COLORS } from "./palette-model"
import {
  drawSweepLight,
  drawSweepRim,
  getRgbHue,
  getSweepLight,
} from "./sweep-light"
import { getSweepHues, SWEEP_FRONT } from "./sweep-model"

const ocean = getSweepHues([
  PALETTE_COLORS.cyan,
  PALETTE_COLORS.blue,
  PALETTE_COLORS.purple,
])
const gray = getSweepHues([PALETTE_COLORS.gray])

/** The pixel at a place in a square picture, 0 to 1 both ways. */
function getPixel(
  pixels: Uint8ClampedArray,
  size: number,
  x: number,
  y: number
) {
  const index = (Math.floor(y * size) * size + Math.floor(x * size)) * 4
  return [...pixels.subarray(index, index + 4)]
}

describe("getSweepLight", () => {
  it.each([
    { name: "ocean", hues: ocean },
    { name: "gray", hues: gray },
  ])(
    "hides the front and is gone before the square's edge: $name",
    ({ hues }) => {
      for (const isDark of [true, false]) {
        const { angles, radii, data } = getSweepLight(hues, { isDark })
        const getAlpha = (radius: number, column: number) =>
          data[
            (Math.round(radius * (radii - 1)) * angles + column) * 4 + 3
          ] as number
        for (let column = 0; column < angles; column++) {
          // Anything left at the edge would show the square the light sits in.
          expect(getAlpha(1, column)).toBe(0)
          // The new page is cut in a circle here, and nothing else covers it.
          expect(getAlpha(SWEEP_FRONT, column)).toBeGreaterThan(240)
          expect(getAlpha(0, column)).toBeLessThan(12)
        }
      }
    }
  )

  it("has no colour of its own when the theme has none", () => {
    const { data } = getSweepLight(gray, { isDark: true })
    for (let index = 0; index < data.length; index += 4) {
      expect(
        Math.abs((data[index] ?? 0) - (data[index + 1] ?? 0))
      ).toBeLessThan(3)
      expect(
        Math.abs((data[index + 1] ?? 0) - (data[index + 2] ?? 0))
      ).toBeLessThan(3)
    }
  })

  it("meets itself without a seam where the ring closes", () => {
    const { angles, radii, data } = getSweepLight(ocean, { isDark: true })
    const front = Math.round(SWEEP_FRONT * (radii - 1)) * angles
    const getStep = (from: number, to: number) =>
      Math.max(
        ...[0, 1, 2, 3].map((channel) =>
          Math.abs(
            (data[(front + from) * 4 + channel] ?? 0) -
              (data[(front + to) * 4 + channel] ?? 0)
          )
        )
      )
    const steps = Array.from({ length: angles - 1 }, (_, column) =>
      getStep(column, column + 1)
    )
    expect(getStep(angles - 1, 0)).toBeLessThanOrEqual(Math.max(...steps) + 2)
  })
})

describe("drawSweepLight", () => {
  it("draws the ring in the middle of a clear square", () => {
    const size = 96
    const pixels = drawSweepLight(getSweepLight(ocean, { isDark: true }), size)
    expect(getPixel(pixels, size, 0, 0)[3]).toBe(0)
    expect(getPixel(pixels, size, 0.99, 0.5)[3]).toBeLessThan(6)
    expect(getPixel(pixels, size, 0.5, 0.5)[3]).toBeLessThan(16)
    expect(
      getPixel(pixels, size, 0.5 + SWEEP_FRONT / 2, 0.5)[3]
    ).toBeGreaterThan(150)
  })
})

describe("drawSweepRim", () => {
  it("lights the edges and leaves the page clear", () => {
    const size = 96
    const light = getSweepLight(ocean, { isDark: false, isGlow: true })
    const pixels = drawSweepRim(
      light,
      ocean,
      { width: 1280, height: 800 },
      size
    )
    expect(getPixel(pixels, size, 0.5, 0.5)[3]).toBeLessThan(4)
    for (const [x, y] of [
      [0, 0.5],
      [0.999, 0.5],
      [0.5, 0],
      [0.5, 0.999],
    ] as const)
      expect(getPixel(pixels, size, x, y)[3]).toBeGreaterThan(130)
  })
})

describe("getRgbHue", () => {
  it("reads the hue and chroma a theme's colour was written with", () => {
    // oklch(0.48 0.16 260) and oklch(0.74 0.12 150), as a canvas paints them.
    const blue = getRgbHue(20, 86, 175)
    expect(blue.hue).toBeCloseTo(260, -1)
    expect(blue.chroma).toBeCloseTo(0.155, 1)
    const green = getRgbHue(115, 191, 132)
    expect(green.hue).toBeCloseTo(150, -1)
    expect(green.chroma).toBeCloseTo(0.12, 1)
  })

  it("finds no hue in black, white and gray", () => {
    for (const value of [0, 23, 128, 255])
      expect(getRgbHue(value, value, value)).toEqual({ hue: 0, chroma: 0 })
  })
})
