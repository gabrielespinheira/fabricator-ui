import { describe, expect, it } from "vitest"

import {
  CLICK_AFTER_MS,
  CLICK_MS,
  easeCursor,
  expandSteps,
  getCursorPoint,
  getFormat,
  getFramesBetween,
  getMoveDuration,
  LEAD_MS,
  parseTake,
  planMove,
  SETTLE_MS,
} from "./motion"

const take = {
  url: "http://localhost:4000/examples/base-fabricator/switch-demo?stage",
  name: "switch",
  steps: [{ do: "click", target: "[role=switch]" }],
}

describe("parseTake", () => {
  it("fills in the default page and scale", () => {
    expect(parseTake(take)).toMatchObject({
      size: { width: 540, height: 540 },
      scale: 2,
      hide: [],
    })
  })

  it("rejects an unknown step", () => {
    expect(() =>
      parseTake({ ...take, steps: [{ do: "jump", target: "a" }] })
    ).toThrow()
  })

  it("rejects a name that isn't a file name", () => {
    expect(() => parseTake({ ...take, name: "../switch" })).toThrow()
  })

  it("allows one cut at most", () => {
    expect(() => parseTake({ ...take, steps: [] })).not.toThrow()
    expect(() =>
      parseTake({
        ...take,
        steps: [
          { do: "theme", to: "dark" },
          { do: "theme", to: "dark" },
        ],
      })
    ).toThrow(/one cut/)
  })
})

describe("getFormat", () => {
  it("names the film's frame from the page and scale", () => {
    expect(getFormat({ width: 540, height: 540 }, 2)).toEqual({
      name: "1:1",
      width: 1080,
      height: 1080,
    })
    expect(getFormat({ width: 360, height: 450 }, 3).name).toBe("4:5")
    expect(getFormat({ width: 960, height: 540 }, 2).name).toBe("16:9")
  })

  it("rejects any other frame", () => {
    expect(() => getFormat({ width: 500, height: 300 }, 2)).toThrow()
    expect(() => getFormat({ width: 540, height: 540 }, 1)).toThrow(/1080/)
  })
})

describe("expandSteps", () => {
  it("opens on a still lead", () => {
    expect(expandSteps([{ do: "wait", seconds: 0.5 }])).toEqual([
      { kind: "rest", ms: LEAD_MS },
      { kind: "rest", ms: 500 },
    ])
  })

  it("settles on a click's target, presses briefly and holds on the result", () => {
    expect(expandSteps([{ do: "click", target: "#a" }]).slice(1)).toEqual([
      { kind: "move", target: "#a" },
      { kind: "rest", ms: SETTLE_MS },
      { kind: "down" },
      { kind: "rest", ms: CLICK_MS },
      { kind: "up" },
      { kind: "rest", ms: CLICK_AFTER_MS },
    ])
  })

  it("presses, glides to the drop point and lets go there", () => {
    expect(
      expandSteps([
        { do: "drag", target: "#from", to: "#to", duration: 0.8, seconds: 0.4 },
      ]).slice(1)
    ).toEqual([
      { kind: "move", target: "#from" },
      { kind: "rest", ms: 200 },
      { kind: "down" },
      { kind: "rest", ms: 120 },
      { kind: "move", target: "#to", duration: 800 },
      { kind: "rest", ms: 120 },
      { kind: "up" },
      { kind: "rest", ms: 400 },
    ])
  })

  it("keeps the button down for a hold's seconds", () => {
    expect(
      expandSteps([{ do: "hold", target: "#b", seconds: 1.5, after: 0.3 }])
        .slice(1)
        .slice(2)
    ).toEqual([
      { kind: "down" },
      { kind: "rest", ms: 1500 },
      { kind: "up" },
      { kind: "rest", ms: 300 },
    ])
  })

  it("clicks a field before typing into it", () => {
    const actions = expandSteps([
      { do: "type", target: "input", text: "hi" },
    ]).slice(1)
    expect(actions[0]).toEqual({ kind: "move", target: "input" })
    expect(actions.at(-2)).toEqual({ kind: "type", text: "hi", interval: 70 })
  })

  it("cuts the theme on the spot", () => {
    expect(
      expandSteps([{ do: "theme", to: "dark", seconds: 0.5 }]).slice(1)
    ).toEqual([
      { kind: "theme", to: "dark" },
      { kind: "rest", ms: 500 },
    ])
  })
})

describe("getMoveDuration", () => {
  it("keeps short and long moves near the reference's 400 ms", () => {
    expect(getMoveDuration({ x: 0, y: 0 }, { x: 10, y: 0 })).toBe(360)
    expect(getMoveDuration({ x: 0, y: 0 }, { x: 300, y: 400 })).toBe(390)
    expect(getMoveDuration({ x: 0, y: 0 }, { x: 5000, y: 0 })).toBe(560)
  })
})

describe("easeCursor", () => {
  it("starts and ends at rest and leans late", () => {
    expect(easeCursor(0)).toBe(0)
    expect(easeCursor(1)).toBe(1)
    expect(easeCursor(0.5)).toBeGreaterThan(0.5)
    expect(easeCursor(0.1)).toBeLessThan(0.05)
    expect(easeCursor(-1)).toBe(0)
    expect(easeCursor(2)).toBe(1)
  })
})

describe("getCursorPoint", () => {
  const move = planMove({ x: 0, y: 0 }, { x: 200, y: 0 }, 1000, 400)

  it("holds the start before the move and the target after it", () => {
    expect(getCursorPoint(move, 500)).toEqual({ x: 0, y: 0 })
    expect(getCursorPoint(move, 1400)).toEqual({ x: 200, y: 0 })
  })

  it("bows the path off the straight line mid-move", () => {
    const middle = getCursorPoint(move, 1200)
    expect(middle.x).toBeGreaterThan(0)
    expect(middle.x).toBeLessThan(200)
    expect(Math.abs(middle.y)).toBeGreaterThan(1)
  })
})

describe("getFramesBetween", () => {
  it("returns each frame once across back-to-back windows", () => {
    expect(getFramesBetween(0, 100, 60)).toEqual([0, 1, 2, 3, 4, 5])
    expect(getFramesBetween(100, 200, 60)).toEqual([6, 7, 8, 9, 10, 11])
    expect(getFramesBetween(50, 50, 60)).toEqual([])
  })
})
