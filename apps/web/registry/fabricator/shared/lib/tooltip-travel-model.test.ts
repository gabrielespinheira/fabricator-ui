import { describe, expect, it } from "vitest"

import {
  didTooltipHandOver,
  getTooltipFlight,
  getTooltipPoint,
  readTooltipFlight,
} from "./tooltip-travel-model"

const FOLLOW = { stiffness: 900, damping: 50 }
const at = (x: number, y = 0, speed = 0) => ({
  x: { value: x, velocity: speed },
  y: { value: y, velocity: 0 },
})

describe("didTooltipHandOver", () => {
  const closed = { isClosed: true, isInstant: true, removedAt: null }

  it("travels from a tooltip that closed because this one opened", () => {
    expect(didTooltipHandOver(closed, 1000)).toBe(true)
    expect(didTooltipHandOver({ ...closed, removedAt: 980 }, 1000)).toBe(true)
  })

  it("opens in place beside an open one, after a left one or later on", () => {
    expect(didTooltipHandOver({ ...closed, isClosed: false }, 1000)).toBe(false)
    expect(didTooltipHandOver({ ...closed, isInstant: false }, 1000)).toBe(
      false
    )
    expect(didTooltipHandOver({ ...closed, removedAt: 500 }, 1000)).toBe(false)
  })
})

describe("getTooltipPoint", () => {
  const box = { left: 10, top: 20, width: 60, height: 24 }

  it("is the middle of the edge facing the trigger", () => {
    expect(getTooltipPoint(box, "top", "center")).toEqual({ x: 40, y: 44 })
    expect(getTooltipPoint(box, "bottom", "center")).toEqual({ x: 40, y: 20 })
    expect(getTooltipPoint(box, "right", "center")).toEqual({ x: 10, y: 32 })
    expect(getTooltipPoint(box, "left", "center")).toEqual({ x: 70, y: 32 })
  })

  it("follows the alignment and the reading direction", () => {
    expect(getTooltipPoint(box, "top", "start").x).toBe(10)
    expect(getTooltipPoint(box, "top", "start", true).x).toBe(70)
    expect(getTooltipPoint(box, "right", "end").y).toBe(44)
    expect(getTooltipPoint(box, "inline-end", "center", true).x).toBe(70)
  })
})

describe("getTooltipFlight", () => {
  it("goes from the start to its place", () => {
    const flight = getTooltipFlight(at(-40), FOLLOW)
    expect(flight[0]).toEqual(at(-40))
    expect(flight.at(-1)).toEqual(at(0))
    expect(flight.length).toBeLessThan(25)
  })

  it("keeps place and speed when another tooltip takes over mid-flight", () => {
    const first = getTooltipFlight(at(-40), FOLLOW)
    const drawn = readTooltipFlight(first, 50)
    expect(drawn.x.value).toBeGreaterThan(-40)
    expect(drawn.x.value).toBeLessThan(0)
    expect(drawn.x.velocity).toBeGreaterThan(0)
    // The next trigger is 40px further on.
    const next = getTooltipFlight(
      { ...drawn, x: { ...drawn.x, value: drawn.x.value - 40 } },
      FOLLOW
    )
    const still = getTooltipFlight(at(drawn.x.value - 40), FOLLOW)
    expect(next[0]?.x.velocity).toBe(drawn.x.velocity)
    expect(next[1]!.x.value).toBeGreaterThan(still[1]!.x.value)
  })

  it("opens in place when it is there already or too far", () => {
    expect(getTooltipFlight(at(0.4), FOLLOW)).toEqual([])
    expect(getTooltipFlight(at(-600), FOLLOW)).toEqual([])
  })

  it("rests once the flight is over", () => {
    expect(readTooltipFlight([], 0)).toEqual(at(0))
    expect(readTooltipFlight(getTooltipFlight(at(-40), FOLLOW), 9999)).toEqual(
      at(0)
    )
  })
})
