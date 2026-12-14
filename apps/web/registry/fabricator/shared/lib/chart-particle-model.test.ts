import { describe, expect, it } from "vitest"

import {
  burstGrains,
  createGrainMotion,
  createParticleFrameBuffer,
  getGrainCommand,
  getGrainShape,
  getParticleBarAt,
  getParticleCounts,
  getParticleFrame,
  getParticleGrainPath,
  getParticleLayout,
  getParticleParts,
  getParticleTable,
  getParticleTransition,
  getParticleValueAt,
  isGrainMotionAtRest,
  packParticleFlights,
  pushGrains,
  readPackedParticleFrame,
  stepGrainMotion,
} from "./chart-particle-model"

const data = [
  { channel: "Search", visits: 48 },
  { channel: "Social", visits: 24 },
  { channel: "Direct", visits: 12 },
  { channel: "Email", visits: null },
]
const size = { width: 400, height: 240 }

function layout(
  options: Partial<Parameters<typeof getParticleLayout>[0]> = {}
) {
  const parts = getParticleParts({
    data,
    nameKey: "channel",
    valueKey: "visits",
  })
  return getParticleLayout({ parts, size, spacing: 4, ...options })
}

describe("getParticleParts", () => {
  it("reads one bar per row in one hue unless config says otherwise", () => {
    const parts = getParticleParts({
      data,
      nameKey: "channel",
      valueKey: "visits",
      config: { Social: { label: "Social media", color: "chart-series-3" } },
    })
    expect(parts.map((part) => part.value)).toEqual([48, 24, 12, null])
    expect(parts[0].paint).toEqual({ token: "chart-series-1" })
    expect(parts[1]).toMatchObject({
      label: "Social media",
      paint: { token: "chart-series-3" },
    })
  })
})

describe("getParticleLayout", () => {
  const model = layout()

  it("gives every bar a band, centred, with room for labels", () => {
    expect(model.bars).toHaveLength(4)
    const centres = model.bars.map((bar) => bar.x + bar.width / 2)
    expect(centres).toEqual([50, 150, 250, 350])
    expect(model.baseline).toBeLessThan(size.height)
    expect(model.top).toBeGreaterThan(0)
  })

  it("packs slots inside the glass, bottom first", () => {
    const bar = model.bars[0]
    expect(bar.capacity).toBeGreaterThan(200)
    for (let index = 0; index < bar.capacity; index++) {
      const x = bar.slots[index * 2]
      const y = bar.slots[index * 2 + 1]
      expect(x).toBeGreaterThanOrEqual(bar.x - 2)
      expect(x).toBeLessThanOrEqual(bar.x + bar.width + 2)
      expect(y).toBeLessThanOrEqual(model.baseline)
      expect(y).toBeGreaterThanOrEqual(model.top - 2)
    }
    expect(bar.slots[1]).toBeGreaterThan(bar.slots[(bar.capacity - 1) * 2 + 1])
  })

  it("heaps the top: a half-full pile is higher in the middle", () => {
    const bar = model.bars[0]
    const half = Math.round(bar.capacity / 2)
    let middle = Infinity
    let edge = Infinity
    for (let index = 0; index < half; index++) {
      const x = bar.slots[index * 2]
      const y = bar.slots[index * 2 + 1]
      const offset = Math.abs(x - (bar.x + bar.width / 2))
      if (offset < bar.width * 0.1) middle = Math.min(middle, y)
      if (offset > bar.width * 0.4) edge = Math.min(edge, y)
    }
    expect(middle).toBeLessThan(edge)
  })

  it("lays out the same slots every time", () => {
    expect(layout().bars[1].slots).toEqual(model.bars[1].slots)
  })

  it("fills each bar to its share of the max", () => {
    const counts = getParticleCounts(model)
    expect(counts[0]).toBe(model.bars[0].capacity)
    expect(counts[1]).toBe(Math.round(model.bars[1].capacity / 2))
    expect(counts[3]).toBe(0)
    const scaled = getParticleCounts(layout({ max: 96 }))
    expect(scaled[0]).toBe(Math.round(model.bars[0].capacity / 2))
  })

  it("marks each pile's crest for its value", () => {
    const bar = model.bars[1]
    expect(bar.crest[0]).toBe(model.baseline)
    expect(bar.crest[bar.capacity]).toBeLessThan(bar.crest[10])
  })
})

describe("transitions", () => {
  const model = layout()

  it("pours every grain in from above on the first draw", () => {
    const counts = getParticleCounts(model)
    const transition = getParticleTransition({
      layout: model,
      from: [0, 0, 0, 0],
      to: counts,
      pour: "stream",
    })
    expect(transition.flights).toHaveLength(counts.reduce((a, b) => a + b, 0))
    const start = getParticleFrame(model, transition, 0)
    expect(start.counts).toEqual([0, 0, 0, 0])
    const end = getParticleFrame(model, transition, 1)
    expect(end.counts).toEqual(counts)
    expect(end.flying).toEqual([])
    const middle = getParticleFrame(model, transition, 0.5)
    expect(middle.flying.length).toBeGreaterThan(0)
    for (const grain of middle.flying.slice(0, 20)) {
      expect(grain.y).toBeLessThanOrEqual(model.baseline + 1)
    }
  })

  it("moves grains from shrinking piles to growing ones", () => {
    const transition = getParticleTransition({
      layout: model,
      from: [100, 50, 0, 0],
      to: [40, 50, 60, 0],
      pour: "stream",
    })
    expect(transition.flights.every((flight) => flight.kind === "move")).toBe(
      true
    )
    expect(transition.flights).toHaveLength(60)
    const middle = getParticleFrame(model, transition, 0.5)
    expect(middle.counts[0]).toBeLessThan(100)
    expect(middle.counts[2]).toBeGreaterThan(0)
    expect(middle.counts[2]).toBeLessThan(60)
    expect(getParticleFrame(model, transition, 1).counts).toEqual([
      40, 50, 60, 0,
    ])
  })

  it("lifts away grains no pile needs, and pours what's missing", () => {
    const shrink = getParticleTransition({
      layout: model,
      from: [100, 0, 0, 0],
      to: [20, 0, 0, 0],
      pour: "rain",
    })
    expect(shrink.flights.every((flight) => flight.kind === "leave")).toBe(true)
    const grow = getParticleTransition({
      layout: model,
      from: [0, 0, 0, 0],
      to: [0, 30, 0, 0],
      pour: "rain",
    })
    expect(grow.flights.every((flight) => flight.kind === "pour")).toBe(true)
  })

  it("counts the value up with the grains", () => {
    expect(
      getParticleValueAt({
        from: 10,
        to: 30,
        fromCount: 0,
        toCount: 100,
        count: 50,
      })
    ).toBe(20)
    expect(
      getParticleValueAt({
        from: 10,
        to: 30,
        fromCount: 40,
        toCount: 40,
        count: 40,
      })
    ).toBe(30)
  })
})

describe("packed frames", () => {
  const model = layout()
  const capacities = model.bars.map((bar) => bar.capacity)

  function readBoth(
    from: number[],
    to: number[],
    pour: "stream" | "rain",
    progress: number
  ) {
    const transition = getParticleTransition({ layout: model, from, to, pour })
    const expected = getParticleFrame(model, transition, progress)
    const buffer = readPackedParticleFrame(
      packParticleFlights(transition),
      from,
      capacities,
      progress,
      createParticleFrameBuffer()
    )
    const flying = Array.from({ length: buffer.flying }, (_, index) => ({
      x: buffer.x[index],
      y: buffer.y[index],
      bar: buffer.bar[index],
      opacity: buffer.opacity[index],
    }))
    return { expected, buffer, flying }
  }

  it("plays a pour the same as getParticleFrame", () => {
    const to = getParticleCounts(model)
    for (const progress of [0, 0.2, 0.5, 0.83, 1]) {
      const { expected, buffer, flying } = readBoth(
        [0, 0, 0, 0],
        to,
        "stream",
        progress
      )
      expect(buffer.counts).toEqual(expected.counts)
      expect(flying).toEqual(expected.flying)
    }
  })

  it("plays moves and lifts the same as getParticleFrame", () => {
    for (const progress of [0.1, 0.4, 0.7]) {
      const { expected, buffer, flying } = readBoth(
        [100, 50, 0, 0],
        [20, 50, 60, 0],
        "rain",
        progress
      )
      expect(buffer.counts).toEqual(expected.counts)
      expect(flying).toEqual(expected.flying)
    }
  })

  it("reuses its buffer, so a later frame with fewer grains reads only its own", () => {
    const transition = getParticleTransition({
      layout: model,
      from: [0, 0, 0, 0],
      to: getParticleCounts(model),
      pour: "stream",
    })
    const packed = packParticleFlights(transition)
    const buffer = createParticleFrameBuffer()
    readPackedParticleFrame(packed, transition.from, capacities, 0.5, buffer)
    expect(buffer.flying).toBeGreaterThan(0)
    // Each grain in the air knows its flight.
    const flight = buffer.flight[0] ?? -1
    expect(transition.flights[flight]?.kind).toBe("pour")
    readPackedParticleFrame(packed, transition.from, capacities, 1, buffer)
    expect(buffer.flying).toBe(0)
  })
})

describe("getParticleGrainPath", () => {
  it("draws each grain as its shape's command", () => {
    const model = layout()
    const bar = model.bars[0]
    for (const grain of ["circle", "square"] as const) {
      const shape = getGrainShape(1.5, grain)
      const path = getParticleGrainPath(bar, 1.5, grain)
      expect(path.d.slice(path.offsets[3], path.offsets[4])).toBe(
        getGrainCommand(bar.slots[6], bar.slots[7], shape)
      )
    }
  })

  it("draws any pile as a slice of one path, the glass as the rest", () => {
    const model = layout()
    const bar = model.bars[2]
    const path = getParticleGrainPath(bar, 1.5, "square")
    expect(path.offsets).toHaveLength(bar.capacity + 1)
    const pile = path.d.slice(0, path.offsets[40])
    const glass = path.d.slice(path.offsets[40])
    expect(pile.match(/M/g)).toHaveLength(40)
    expect(glass.match(/M/g)).toHaveLength(bar.capacity - 40)
  })

  it("draws circles as octagons, round at a grain's size", () => {
    const model = layout()
    const path = getParticleGrainPath(model.bars[0], 1.5, "circle")
    const grain = path.d.slice(0, path.offsets[1])
    expect(grain.endsWith("z")).toBe(true)
    // Walk the outline: every corner sits on the circle.
    const shape = getGrainShape(1.5, "circle")
    const corners = [{ x: shape.dx, y: shape.dy }]
    for (const [, command, numbers] of shape.outline.matchAll(
      /([lhv])([^lhvz]+)/g
    )) {
      const [first = 0, second = 0] = (
        numbers.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []
      ).map(Number)
      const last = corners[corners.length - 1] ?? { x: 0, y: 0 }
      corners.push(
        command === "l"
          ? { x: last.x + first, y: last.y + second }
          : command === "h"
            ? { x: last.x + first, y: last.y }
            : { x: last.x, y: last.y + first }
      )
    }
    expect(corners).toHaveLength(8)
    for (const corner of corners) {
      expect(Math.hypot(corner.x, corner.y)).toBeCloseTo(1.5, 1)
    }
  })
})

describe("grain motion", () => {
  it("pushes grains near the pointer away and settles them back", () => {
    const model = layout()
    const bar = model.bars[0]
    const motion = createGrainMotion(bar.capacity)
    const centre = { x: bar.x + bar.width / 2, y: model.baseline - 10 }
    pushGrains({
      motion,
      bar,
      count: bar.capacity,
      pointer: centre,
      velocity: { x: 600, y: 0 },
      reach: 20,
    })
    expect(isGrainMotionAtRest(motion)).toBe(false)
    for (let frame = 0; frame < 600; frame++) stepGrainMotion(motion, 1 / 60)
    expect(isGrainMotionAtRest(motion)).toBe(true)
  })

  it("bursts the top layer upward", () => {
    const model = layout()
    const bar = model.bars[1]
    const motion = createGrainMotion(bar.capacity)
    const count = 120
    burstGrains({ motion, count, layer: 30, random: () => 0.5 })
    expect(motion.velocityY[count - 1]).toBeLessThan(0)
    expect(motion.velocityY[0]).toBe(0)
  })
})

describe("inspection", () => {
  const model = layout()

  it("finds the bar under the pointer", () => {
    expect(getParticleBarAt(model, { x: 160, y: 100 })).toBe(1)
    expect(getParticleBarAt(model, { x: -5, y: 100 })).toBe(-1)
  })

  it("tables every bar", () => {
    expect(getParticleTable(model.parts).rows).toEqual([
      { header: "Search", cells: ["48"] },
      { header: "Social", cells: ["24"] },
      { header: "Direct", cells: ["12"] },
      { header: "Email", cells: ["–"] },
    ])
  })
})
