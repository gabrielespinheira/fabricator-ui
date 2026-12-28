import { describe, expect, it } from "vitest"

import {
  clampEasing,
  EASING_PRESETS,
  formatEasing,
  getEasingName,
  getEasingPath,
  getSpringCurve,
  getTransitionLabel,
  parseEasing,
} from "./control-motion-model"

describe("easing curves", () => {
  it("draws from the bottom left to the top right", () => {
    expect(getEasingPath([0.25, 0.1, 0.25, 1])).toBe("M0,100 C25,90 25,0 100,0")
  })

  it("names a preset, and calls anything else custom", () => {
    const easeOut = EASING_PRESETS.find(({ id }) => id === "ease-out")!
    expect(getEasingName([...easeOut.value])).toBe("Ease out")
    expect(getEasingName([0.1, 0.2, 0.3, 0.4])).toBe("Custom")
  })

  it("reads what it writes, and presets by name", () => {
    expect(formatEasing([0.25, 0.1, 0.25, 1])).toBe(
      "cubic-bezier(0.25, 0.1, 0.25, 1)"
    )
    expect(parseEasing("cubic-bezier(.25, .1, .25, 1)")).toEqual([
      0.25, 0.1, 0.25, 1,
    ])
    expect(parseEasing("0.25, 0.1, 0.25, 1")).toEqual([0.25, 0.1, 0.25, 1])
    expect(parseEasing("ease-out")).toEqual([0, 0, 0.58, 1])
    expect(parseEasing("cubic-bezier(1, 2)")).toBeNull()
  })

  it("keeps time from running backwards", () => {
    expect(clampEasing([-1, 5, 2, -5])).toEqual([0, 2, 1, -1])
  })
})

describe("springs", () => {
  it("starts at rest, ends on the target and says how long it takes", () => {
    const { points, seconds } = getSpringCurve({
      stiffness: 200,
      damping: 20,
      mass: 1,
    })
    expect(points[0]).toBe(0)
    expect(points.at(-1)).toBeCloseTo(1, 1)
    expect(seconds).toBeGreaterThan(0.3)
    expect(seconds).toBeLessThan(1.2)
  })

  it("overshoots when damping is low", () => {
    const bouncy = getSpringCurve({ stiffness: 200, damping: 6, mass: 1 })
    expect(Math.max(...bouncy.points)).toBeGreaterThan(1.2)
  })

  it("never settles without damping, and still returns", () => {
    const { points, seconds } = getSpringCurve({
      stiffness: 100,
      damping: 0,
      mass: 1,
    })
    expect(points.every(Number.isFinite)).toBe(true)
    expect(seconds).toBe(4)
  })
})

describe("transitions", () => {
  it("sums itself up in a few words", () => {
    expect(
      getTransitionLabel({
        type: "ease",
        duration: 0.3,
        delay: 0,
        ease: [0, 0, 0.58, 1],
      })
    ).toBe("Ease out, 0.3s")
    expect(
      getTransitionLabel({
        type: "spring",
        delay: 0.1,
        spring: { stiffness: 400, damping: 30, mass: 1 },
      })
    ).toBe("Spring, 400 / 30")
  })
})
