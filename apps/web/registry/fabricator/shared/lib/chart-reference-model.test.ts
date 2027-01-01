import { describe, expect, it } from "vitest"

import { CHART_LABELS } from "./chart-labels"
import {
  type ChartFrame,
  getAreaReference,
  getLineReference,
  getRectsCover,
  getReferenceArea,
  getReferenceLabel,
  getReferenceLine,
} from "./chart-reference-model"

describe("references", () => {
  const plot = { x: 40, y: 10, width: 300, height: 150 }

  it("draws a line across the plot or down it", () => {
    expect(getReferenceLine(plot, 60, true)).toEqual({
      x1: 40,
      x2: 340,
      y1: 60,
      y2: 60,
    })
    expect(getReferenceLine(plot, 60, false)).toEqual({
      x1: 60,
      x2: 60,
      y1: 10,
      y2: 160,
    })
  })

  it("draws no line outside the plot, and one on its edge", () => {
    expect(getReferenceLine(plot, 9, true)).toBeNull()
    expect(getReferenceLine(plot, 161, true)).toBeNull()
    expect(getReferenceLine(plot, 10, true)).not.toBeNull()
    expect(getReferenceLine(plot, Number.NaN, true)).toBeNull()
  })

  it("cuts an area to the plot, whichever way round its ends are", () => {
    expect(getReferenceArea(plot, { down: [200, 100] })).toEqual({
      x: 40,
      y: 100,
      width: 300,
      height: 60,
    })
    expect(
      getReferenceArea(plot, { across: [50, 90], down: [-Infinity, 60] })
    ).toEqual({ x: 50, y: 10, width: 40, height: 50 })
  })

  it("draws no area outside the plot", () => {
    expect(getReferenceArea(plot, { across: [350, 400] })).toBeNull()
  })

  const label = (
    mark: Parameters<typeof getReferenceLabel>[0]["mark"],
    getCover: (rect: { x: number; y: number }) => number = () => 0,
    text = "Target"
  ) => getReferenceLabel({ text, mark, plot, fontSize: 12, getCover })

  it("starts a level line's label above its end", () => {
    const spot = label({ x1: 40, x2: 340, y1: 80, y2: 80 })
    expect(spot).toMatchObject({ text: "Target", x: 340, anchor: "end" })
    expect(spot?.y).toBeLessThan(80)
  })

  it("moves under the line near the plot's top", () => {
    expect(label({ x1: 40, x2: 340, y1: 12, y2: 12 })?.y).toBeGreaterThan(12)
  })

  it("moves to the other end when the data covers the first", () => {
    const spot = label({ x1: 40, x2: 340, y1: 80, y2: 80 }, (rect) =>
      rect.x > 200 ? 20 : 0
    )
    expect(spot).toMatchObject({ x: 40, anchor: "start" })
  })

  it("flips before an upright line near the plot's end", () => {
    expect(label({ x1: 80, x2: 80, y1: 10, y2: 160 })?.anchor).toBe("start")
    const spot = label({ x1: 330, x2: 330, y1: 10, y2: 160 })
    expect(spot?.anchor).toBe("end")
    expect(spot?.x).toBeLessThan(330)
  })

  it("cuts a long label to the wider side of an upright mark", () => {
    const long = "A label far too long to fit beside the line that it names"
    const line = label({ x1: 140, x2: 140, y1: 10, y2: 160 }, () => 0, long)
    expect(line?.anchor).toBe("start")
    expect(line?.x).toBeGreaterThan(140)
    expect(line?.text).toMatch(/^A label.*…$/)
    const area = label({ x: 220, y: 10, width: 20, height: 150 }, () => 0, long)
    expect(area?.anchor).toBe("end")
    expect(area?.x).toBeLessThan(220)
  })

  it("puts an area's label inside it, or beside a narrow one", () => {
    const inside = label({ x: 40, y: 50, width: 300, height: 60 })
    expect(inside?.x).toBe(44)
    expect(inside?.y).toBeGreaterThan(50)
    const beside = label({ x: 100, y: 10, width: 6, height: 150 })
    expect(beside?.x).toBeGreaterThan(106)
  })

  it("stays inside the plot however long it is", () => {
    const text = "A threshold with a very long name that no small card can hold"
    const spot = label({ x1: 40, x2: 340, y1: 80, y2: 80 }, undefined, text)
    expect(spot?.text.endsWith("…")).toBe(true)
    expect(spot?.x).toBeLessThanOrEqual(340)
  })

  it("adds up how much of a rectangle the bars cover", () => {
    const rect = { x: 0, y: 0, width: 50, height: 10 }
    expect(
      getRectsCover(rect, [
        { x: 10, y: 5, width: 10, height: 40 },
        { x: 40, y: 5, width: 30, height: 40 },
        { x: 20, y: 20, width: 10, height: 40 },
      ])
    ).toBe(20)
  })
})

// Values 0 to 100 up 200px, categories a to d in bands of 75px.
const centers: Record<string, number> = {
  a: 77.5,
  b: 152.5,
  c: 227.5,
  d: 302.5,
}
const frame: ChartFrame = {
  plot: { x: 40, y: 0, width: 300, height: 200 },
  fontSize: 12,
  orientation: "vertical",
  step: 0,
  toX: (value) => centers[String(value)] ?? null,
  toY: (value) => 200 - value * 2,
  formatIndex: (value) => String(value).toUpperCase(),
  formatValue: (value) => `${value} ms`,
  getCover: () => 0,
}
const rows: ChartFrame = {
  ...frame,
  orientation: "horizontal",
  plot: { x: 40, y: 0, width: 200, height: 300 },
  step: 75,
  toX: (value) => (value === "a" ? 37.5 : 112.5),
  toY: (value) => 40 + value * 2,
}

describe("getLineReference", () => {
  it("places a value and an index, and reads them", () => {
    const target = getLineReference(frame, { y: 80, label: "Target" })
    expect(target?.line).toMatchObject({ y1: 40, y2: 40 })
    expect(target?.value).toBe("80 ms")
    const deploy = getLineReference(frame, { x: "b" })
    expect(deploy?.line).toMatchObject({ x1: 152.5, x2: 152.5 })
    expect(deploy?.value).toBe("B")
    expect(deploy?.label).toBeNull()
  })

  it("is nothing past the domain or off the index", () => {
    expect(getLineReference(frame, { y: 120 })).toBeNull()
    expect(getLineReference(frame, { x: "z" })).toBeNull()
  })

  it("turns with horizontal bars", () => {
    expect(getLineReference(rows, { y: 50 })?.line).toMatchObject({
      x1: 140,
      x2: 140,
    })
  })

  it("runs an index line over the volume band, a value only over prices", () => {
    const candles = {
      ...frame,
      indexPlot: { ...frame.plot, height: 260 },
    }
    expect(getLineReference(candles, { x: "b" })?.line.y2).toBe(260)
    expect(getLineReference(candles, { y: -20 })).toBeNull()
  })
})

describe("getAreaReference", () => {
  it("runs the whole plot on the axis it leaves out", () => {
    const band = getAreaReference(frame, { y: [60, 20], label: "Healthy" })
    expect(band?.area).toEqual({ x: 40, y: 80, width: 300, height: 80 })
    expect(band?.ranges).toEqual([{ from: "20 ms", to: "60 ms" }])
  })

  it("is open at an infinite end", () => {
    const high = getAreaReference(frame, { y: [80, Infinity] })
    expect(high?.area).toEqual({ x: 40, y: 0, width: 300, height: 40 })
    expect(high?.ranges).toEqual([{ from: "80 ms", to: undefined }])
  })

  it("covers whole categories where the index has bands", () => {
    const bars = { ...frame, step: 75 }
    expect(getAreaReference(bars, { x: ["b", "c"] })?.area).toEqual({
      x: 115,
      y: 0,
      width: 150,
      height: 200,
    })
    expect(getAreaReference(rows, { x: ["a", "a"] })?.area).toEqual({
      x: 40,
      y: 0,
      width: 200,
      height: 75,
    })
  })

  it("tells a label on the area from one beside an area too narrow", () => {
    const wide = getAreaReference(frame, { y: [20, 60], label: "Healthy" })
    expect(wide?.isLabelOnArea).toBe(true)
    const narrow = getAreaReference(frame, { x: ["b", "b"], label: "Incident" })
    expect(narrow?.label).toBeTruthy()
    expect(narrow?.isLabelOnArea).toBe(false)
  })

  it("is nothing when one end has no place", () => {
    expect(getAreaReference(frame, { x: ["b", "z"] })).toBeNull()
  })

  it("reads both of its spans", () => {
    const area = getAreaReference(frame, { x: ["c", "b"], y: [0, 50] })
    expect(CHART_LABELS.referenceArea(area?.ranges ?? [], "Incident")).toBe(
      "Incident: B to C, 0 ms to 50 ms"
    )
    const high = getAreaReference(frame, { y: [80, Infinity] })
    expect(CHART_LABELS.referenceArea(high?.ranges ?? [])).toBe(
      "Area: from 80 ms"
    )
    const one = getAreaReference({ ...frame, step: 75 }, { x: ["b", "b"] })
    expect(CHART_LABELS.referenceArea(one?.ranges ?? [], "Sale")).toBe(
      "Sale: B"
    )
  })
})
