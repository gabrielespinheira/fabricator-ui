import { describe, expect, it } from "vitest"

import { getScrollDuration, getScrollTarget, stepScroll } from "./scroll-model"

describe("smooth wheel scrolling", () => {
  it("reads the local motion role including minified seconds and motion off", () => {
    expect(getScrollDuration(".25s", "0.5")).toBe(125)
    expect(getScrollDuration("250ms", "")).toBe(250)
    expect(getScrollDuration("250ms", "0")).toBe(0)
    expect(getScrollDuration("", "")).toBe(0)
  })

  it("accumulates a burst but responds to reversal immediately", () => {
    expect(getScrollTarget(10, 70, 30, 200)).toBe(100)
    expect(getScrollTarget(10, 70, -5, 200)).toBe(5)
    expect(getScrollTarget(10, 70, -30, 200)).toBe(0)
    expect(getScrollTarget(10, 70, 300, 200)).toBe(200)
  })

  it("covers the same distance at 60 and 120 Hz, even with fractional offsets", () => {
    function after100ms(frames: number) {
      let value = 0
      for (let frame = 0; frame < frames; frame++) {
        value = stepScroll(value, 180.5, 100 / frames, 250)
      }
      return value
    }
    expect(after100ms(6)).toBeCloseTo(after100ms(12))
    expect(after100ms(6)).toBeLessThan(180.5)
    expect(after100ms(6)).toBeGreaterThan(120)
  })

  it("settles exactly and never overshoots, even after a stalled frame", () => {
    expect(stepScroll(1, 0, 1000, 250)).toBe(0)
    expect(stepScroll(1, 1.2, 8, 250)).toBe(1.2)
    expect(stepScroll(1, 100, 8, 0)).toBe(100)
  })
})
