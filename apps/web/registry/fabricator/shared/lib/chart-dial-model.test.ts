import { describe, expect, it } from "vitest"

import {
  getAwaitedDialParts,
  getDialColumnWidth,
  getDialFraction,
  getDialLayout,
  getDialNeedle,
  getDialParts,
  getDialReading,
  getDialReadout,
  getDialShapeDefaults,
  getDialTable,
  getDialTickPaths,
  getDialValueText,
  getLiveDialValue,
  getSteppedDialFraction,
} from "./chart-dial-model"

const data = [
  { name: "Uptime", value: 99.2 },
  { name: "Latency", value: 182, max: 400 },
  { name: "Requests", value: null },
]

describe("getAwaitedDialParts", () => {
  it("holds a dial, with no reading, for each one the config names", () => {
    const config = {
      Uptime: { label: "Uptime" },
      Latency: { label: "p95 latency" },
    }
    const parts = getAwaitedDialParts({ config, max: 400 })
    expect(parts.map((part) => [part.label, part.value, part.max])).toEqual([
      ["Uptime", null, 400],
      ["p95 latency", null, 400],
    ])
  })

  it("holds one dial when none is named", () => {
    expect(getAwaitedDialParts({})).toHaveLength(1)
  })
})

describe("getDialParts", () => {
  it("reads one dial per row with its scale", () => {
    const parts = getDialParts({ data, maxKey: "max", max: 100 })
    expect(
      parts.map((part) => [part.id, part.value, part.min, part.max])
    ).toEqual([
      ["Uptime", 99.2, 0, 100],
      ["Latency", 182, 0, 400],
      ["Requests", null, 0, 100],
    ])
  })

  it("takes labels and colours from config, else the first series", () => {
    const parts = getDialParts({
      data,
      config: { Latency: { label: "p95 latency", color: "warning" } },
    })
    expect(parts[0].paint).toEqual({ token: "chart-series-1" })
    expect(parts[1].label).toBe("p95 latency")
    expect(parts[1].paint).toEqual({ token: "warning" })
  })

  it("keeps duplicate names apart", () => {
    const parts = getDialParts({
      data: [
        { name: "CPU", value: 1 },
        { name: "CPU", value: 2 },
      ],
    })
    expect(parts.map((part) => part.id)).toEqual(["CPU", "CPU#1"])
  })
})

describe("getDialShapeDefaults", () => {
  it("gives each shape its scale", () => {
    expect(getDialShapeDefaults("arc")).toMatchObject({
      ticks: 101,
      majorEvery: 10,
    })
    expect(getDialShapeDefaults("full")).toMatchObject({
      ticks: 60,
      majorEvery: 5,
    })
    expect(getDialShapeDefaults("half")).toMatchObject({
      ticks: 51,
      majorEvery: 10,
    })
  })
})

describe("getDialFraction", () => {
  it("places a value on its scale, pinned at the ends", () => {
    expect(getDialFraction(50, 0, 200)).toBe(0.25)
    expect(getDialFraction(-10, 0, 100)).toBe(0)
    expect(getDialFraction(140, 0, 100)).toBe(1)
    expect(getDialFraction(5, 5, 5)).toBe(0)
  })
})

describe("getDialLayout", () => {
  const size = { width: 200, height: 200 }

  it("spreads a 270° arc from 7:30 to 4:30 with every tenth tick major", () => {
    const layout = getDialLayout({ size, shape: "arc" })
    expect(layout.ticks).toHaveLength(101)
    expect(layout.ticks[0].angle).toBeCloseTo((-3 * Math.PI) / 4)
    expect(layout.ticks[100].angle).toBeCloseTo((3 * Math.PI) / 4)
    expect(layout.ticks.filter((tick) => tick.isMajor)).toHaveLength(11)
    expect(layout.center.x).toBe(100)
  })

  it("hangs an arc from the top of a box cut to its open foot", () => {
    const layout = getDialLayout({
      size: { width: 200, height: 174 },
      shape: "arc",
    })
    expect(layout.center.x).toBe(100)
    expect(layout.center.y - layout.radius).toBeGreaterThan(0)
    expect(layout.center.y - layout.radius).toBeLessThan(3)
    const lowest = layout.center.y + layout.radius * Math.SQRT1_2
    expect(lowest).toBeLessThanOrEqual(174)
  })

  it("closes a full circle without drawing 12 o'clock twice", () => {
    const layout = getDialLayout({ size, shape: "full" })
    expect(layout.ticks).toHaveLength(60)
    expect(layout.ticks.at(-1)?.fraction).toBeCloseTo(59 / 60)
  })

  it("sits a half dial on its baseline", () => {
    const layout = getDialLayout({
      size: { width: 200, height: 110 },
      shape: "half",
    })
    expect(layout.ticks[0].angle).toBeCloseTo(-Math.PI / 2)
    expect(layout.ticks.at(-1)?.angle).toBeCloseTo(Math.PI / 2)
    expect(layout.center.y).toBeGreaterThan(70)
    expect(layout.radius).toBeLessThanOrEqual(100)
  })

  it("puts the readout in the arc's open foot and under a half dial", () => {
    const arc = getDialLayout({ size, shape: "arc" })
    expect(arc.readout.position.y).toBeGreaterThan(arc.center.y)
    expect(arc.readout.position.y).toBeLessThan(arc.center.y + arc.radius)
    const half = getDialLayout({
      size: { width: 200, height: 130 },
      shape: "half",
    })
    expect(half.readout.position.y).toBeGreaterThan(half.center.y)
    expect(half.readout.position.y).toBeLessThan(130)
  })

  it("leaves room outside the ticks for numerals", () => {
    const plain = getDialLayout({ size, shape: "arc" })
    const withNumerals = getDialLayout({
      size,
      shape: "arc",
      numerals: true,
      fontSize: 11,
    })
    expect(withNumerals.radius).toBeLessThan(plain.radius)
    expect(withNumerals.numerals).toHaveLength(11)
    expect(withNumerals.numerals[0].fraction).toBe(0)
    expect(withNumerals.numerals.at(-1)?.fraction).toBe(1)
  })

  it("honours custom tick counts", () => {
    const layout = getDialLayout({
      size,
      shape: "arc",
      ticks: 21,
      majorEvery: 5,
    })
    expect(layout.ticks).toHaveLength(21)
    expect(layout.ticks.filter((tick) => tick.isMajor)).toHaveLength(5)
  })
})

describe("getDialTickPaths", () => {
  const layout = getDialLayout({
    size: { width: 200, height: 200 },
    shape: "arc",
    ticks: 11,
    majorEvery: 5,
  })

  it("lights every tick up to the needle, the rest on the track", () => {
    const paths = getDialTickPaths(layout, 0.5, 0)
    const lit = paths.lit.reduce(
      (count, layer) => count + (layer.d.match(/M/g)?.length ?? 0),
      0
    )
    expect(lit).toBe(6)
    expect(paths.track.match(/M/g)).toHaveLength(5)
    expect(paths.lit.every((layer) => layer.opacity === 1)).toBe(true)
  })

  it("fades lit ticks toward the start by the trail", () => {
    const paths = getDialTickPaths(layout, 1, 0.6)
    const opacities = paths.lit.map((layer) => layer.opacity)
    expect(Math.min(...opacities)).toBeCloseTo(0.4, 1)
    expect(Math.max(...opacities)).toBe(1)
  })

  it("lights nothing at zero", () => {
    const paths = getDialTickPaths(layout, 0, 0.5)
    expect(paths.lit).toEqual([])
    expect(paths.track.match(/M/g)).toHaveLength(11)
  })
})

describe("getSteppedDialFraction", () => {
  it("snaps to the tick at or under the needle", () => {
    expect(getSteppedDialFraction(0.47, 11, "arc")).toBeCloseTo(0.4)
    expect(getSteppedDialFraction(1, 11, "arc")).toBe(1)
    expect(getSteppedDialFraction(0.5, 60, "full")).toBeCloseTo(30 / 60)
  })
})

describe("getDialNeedle", () => {
  it("points an arc's needle from just behind the hub", () => {
    const layout = getDialLayout({
      size: { width: 200, height: 174 },
      shape: "arc",
    })
    const needle = getDialNeedle(layout, 0.5)
    expect(needle.tip.x).toBeCloseTo(100)
    expect(needle.tip.y).toBeLessThan(layout.center.y)
    expect(needle.tail.y).toBeGreaterThan(layout.center.y)
  })

  it("keeps a circle's pointer out by its ticks, clear of the readout", () => {
    const layout = getDialLayout({
      size: { width: 200, height: 200 },
      shape: "full",
    })
    const needle = getDialNeedle(layout, 0.5)
    expect(layout.readout.position).toEqual(layout.center)
    expect(layout.hubRadius).toBe(0)
    expect(needle.tail.y - layout.center.y).toBeGreaterThan(layout.radius * 0.5)
  })

  it("gives a half dial's needle no tail over its readout", () => {
    const layout = getDialLayout({
      size: { width: 200, height: 140 },
      shape: "half",
    })
    const needle = getDialNeedle(layout, 0.5)
    expect(needle.tail).toEqual(layout.center)
    expect(layout.readout.position.y).toBeGreaterThan(layout.center.y + 10)
  })
})

describe("getLiveDialValue", () => {
  it("drifts within the amount of the scale and returns at no time", () => {
    for (let second = 0; second < 30; second += 0.7) {
      const value = getLiveDialValue({
        value: 50,
        min: 0,
        max: 100,
        seconds: second,
        seed: 2,
      })
      expect(Math.abs(value - 50)).toBeLessThanOrEqual(2.0001)
    }
    expect(
      getLiveDialValue({ value: 50, min: 0, max: 100, seconds: 0, seed: 2 })
    ).toBeCloseTo(50)
  })

  it("moves each dial on its own", () => {
    const at = (seed: number) =>
      getLiveDialValue({ value: 50, min: 0, max: 100, seconds: 3.3, seed })
    expect(at(0)).not.toBeCloseTo(at(1))
  })
})

describe("getDialReading", () => {
  const part = { value: 60, min: 0, max: 200 }

  it("counts with the needle and stops at the reading as it overshoots", () => {
    expect(getDialReading({ part, needle: 0.1, origin: 0, live: false })).toBe(
      20
    )
    expect(getDialReading({ part, needle: 0.34, origin: 0, live: false })).toBe(
      60
    )
  })

  it("stops at the reading on the way down too", () => {
    expect(
      getDialReading({ part, needle: 0.5, origin: 0.8, live: false })
    ).toBe(100)
    expect(
      getDialReading({ part, needle: 0.25, origin: 0.8, live: false })
    ).toBe(60)
  })

  it("shows the exact reading at rest, even out of range", () => {
    const over = { value: 260, min: 0, max: 200 }
    expect(
      getDialReading({ part: over, needle: 1, origin: 0, live: false })
    ).toBe(260)
  })

  it("drifts with a live needle and is null without a value", () => {
    expect(getDialReading({ part, needle: 0.31, origin: 0, live: true })).toBe(
      62
    )
    expect(
      getDialReading({
        part: { ...part, value: null },
        needle: 0,
        origin: 0,
        live: false,
      })
    ).toBeNull()
  })
})

describe("readouts", () => {
  const parts = getDialParts({ data, maxKey: "max", max: 100 })

  it("formats the readout and leaves a dash without a value", () => {
    expect(getDialReadout(parts[1], 182.4)).toBe("182.4")
    expect(getDialReadout(parts[2], null)).toBe("–")
  })

  it("reads the value against the scale for screen readers", () => {
    expect(getDialValueText(parts[1])).toBe("182 of 400")
    expect(getDialValueText(parts[2])).toBe("No value")
  })

  it("tables every dial", () => {
    expect(getDialTable(parts)).toEqual({
      columns: ["Value", "Min", "Max"],
      rows: [
        { header: "Uptime", cells: ["99.2", "0", "100"] },
        { header: "Latency", cells: ["182", "0", "400"] },
        { header: "Requests", cells: ["–", "0", "100"] },
      ],
    })
  })
})

describe("getDialColumnWidth", () => {
  it("fits as many equal columns as the narrowest dial allows", () => {
    // 360 wide, 144 at least, 16 apart: two columns of 172.
    expect(
      getDialColumnWidth({ width: 360, count: 3, min: 144, max: 240, gap: 16 })
    ).toBe(172)
  })

  it("never makes more columns than dials", () => {
    expect(
      getDialColumnWidth({ width: 900, count: 2, min: 144, max: 240, gap: 16 })
    ).toBe(240)
  })

  it("caps a lone dial at its widest", () => {
    expect(
      getDialColumnWidth({ width: 600, count: 1, min: 144, max: 240, gap: 16 })
    ).toBe(240)
  })

  it("rounds down to whole points so exact fits don't wrap", () => {
    expect(
      getDialColumnWidth({
        width: 367.67,
        count: 2,
        min: 144,
        max: 240,
        gap: 16,
      })
    ).toBe(175)
  })

  it("lets one dial fill a container narrower than its minimum", () => {
    expect(
      getDialColumnWidth({ width: 120, count: 2, min: 144, max: 240, gap: 16 })
    ).toBe(120)
  })
})
