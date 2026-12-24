import { afterEach, expect, it, vi } from "vitest"

import { createSpeedometer } from "./composite-spring"

afterEach(() => vi.restoreAllMocks())

/** Moves something along x, one `[milliseconds, x]` at a time. */
function measure(...path: [at: number, x: number][]) {
  const clock = vi.spyOn(performance, "now").mockReturnValue(0)
  const getSpeed = createSpeedometer({ x: 0, y: 0 })
  let speed = { x: 0, y: 0 }
  for (const [at, x] of path) {
    clock.mockReturnValue(at)
    speed = getSpeed({ x, y: 0 })
  }
  return Math.round(speed.x)
}

it("measures the end of a movement, not all of it", () => {
  const slow = [16, 32, 48, 64, 80, 96].map((at) => [at, 0] as [number, number])
  expect(measure(...slow, [112, 16], [128, 32], [144, 48], [160, 64])).toBe(
    1000
  )
})

it("says that something that came to rest doesn't move", () => {
  expect(measure([16, 40], [32, 80], [400, 80])).toBe(0)
})

it("keeps the speed of a page that draws a few frames a second", () => {
  expect(measure([100, 50], [200, 100], [300, 150])).toBe(500)
})

it("takes a movement shorter than a frame for one frame", () => {
  expect(measure([1, 25])).toBe(1500)
})

it("throws nothing out of sight, and keeps its direction", () => {
  vi.spyOn(performance, "now").mockReturnValue(0)
  const speed = createSpeedometer({ x: 0, y: 0 })({ x: 300, y: 400 })
  expect(speed).toEqual({ x: 1500, y: 2000 })
})
