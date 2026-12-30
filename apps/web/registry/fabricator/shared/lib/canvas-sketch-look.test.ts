import { describe, expect, it } from "vitest"

import { getPathParts } from "./canvas-outline"
import { drawByHand, sketchLook } from "./canvas-sketch-look"

const BOX = "M0 0L160 0L160 100L0 100Z"
const LINE = "M0 0L300 40"

const draw = (id: string, data = {}, path = BOX) =>
  sketchLook.drawShape({ path }, { id, data })

const getPoints = (path: string) =>
  getPathParts(path).flatMap(({ points }) => points)

describe("a line drawn by hand", () => {
  it("is the same every time for one id, and another for the next", () => {
    expect(drawByHand(LINE, "a")).toBe(drawByHand(LINE, "a"))
    expect(drawByHand(LINE, "a")).not.toBe(drawByHand(LINE, "b"))
  })

  it("is gone over twice, or once when gaps have to show", () => {
    expect(getPathParts(drawByHand(LINE, "a"))).toHaveLength(2)
    expect(getPathParts(drawByHand(LINE, "a", true))).toHaveLength(1)
  })

  it("keeps within a few pixels of where it was asked to go", () => {
    for (const id of ["a", "b", "c", "d"])
      for (const { x, y } of getPoints(drawByHand(LINE, id)))
        expect(Math.abs(y - (x * 40) / 300)).toBeLessThan(4)
  })

  it("draws nothing of nothing", () => {
    expect(drawByHand("", "a")).toBe("")
    expect(drawByHand("M5 5L5 5", "a")).toBe("")
  })
})

describe("a shape drawn by hand", () => {
  it("is worked out once for a size, so a pan draws nothing again", () => {
    expect(draw("a")).toBe(draw("a"))
    expect(draw("a", {}, "M0 0L161 0L161 100L0 100Z")).not.toBe(draw("a"))
  })

  it("hatches its inside, and stays inside it", () => {
    const { hatch, isTinted } = draw("a", { fill: "hatch" })
    expect(isTinted).toBe(false)
    expect(getPathParts(hatch).length).toBeGreaterThan(8)
    for (const { x, y } of getPoints(hatch)) {
      expect(x).toBeGreaterThan(-2)
      expect(x).toBeLessThan(162)
      expect(y).toBeGreaterThan(-2)
      expect(y).toBeLessThan(102)
    }
    const crossed = draw("a", { fill: "cross" }).hatch
    expect(crossed.length).toBeGreaterThan(hatch.length * 1.5)
  })

  it("reads whatever its data holds", () => {
    expect(draw("a", { fill: "solid" })).toMatchObject({
      hatch: "",
      isTinted: true,
    })
    const odd = draw("a", { fill: 7, line: { width: "wide", dash: null } })
    expect(odd).toMatchObject({ hatch: "", lineWidth: 2 })
    expect(odd.dashes).toBeUndefined()
    expect(draw("a", { line: { dash: "dashed" } }).dashes).toBeTruthy()
  })
})
