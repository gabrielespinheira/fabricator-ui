import { describe, expect, it } from "vitest"

import { type CanvasRect } from "./canvas-model"
import { createRouteIndex, FIRST_BUDGET } from "./canvas-route-index"

const box = (x: number, y: number): CanvasRect => ({
  x,
  y,
  width: 100,
  height: 60,
})

const port = (id: string, rect: CanvasRect, side: "left" | "right") => ({
  id,
  anchor: {
    box: rect,
    handle: {
      x: side === "left" ? rect.x : rect.x + rect.width,
      y: rect.y + rect.height / 2,
      side,
    },
  },
})

// Time moves when a search asks for it, and frames when the test says so.
function setup({ cost = 0 } = {}) {
  let time = 0
  let queued: (() => void)[] = []
  const index = createRouteIndex({
    now: () => (time += cost),
    schedule: (run) => queued.push(run),
  })
  const runFrame = () => {
    const runs = queued
    queued = []
    for (const run of runs) run()
  }
  return { index, runFrame }
}

const a = box(0, 0)
const b = box(400, 0)
const routed = { type: "orthogonal" } as const

const boxes = (extra: Record<string, CanvasRect> = {}) =>
  new Map(Object.entries({ a, b, ...extra }))

function isBent(drawing: { points: { y: number }[] }) {
  return new Set(drawing.points.map(({ y }) => y)).size > 1
}

/** Whether a line leaves the row both its ends are on. */
function isRound(drawing: { points: { y: number }[] }) {
  return drawing.points.some(({ y }) => y < -10 || y > 70)
}

describe("a routed line", () => {
  it("goes round what stands between its ends", () => {
    const { index } = setup()
    index.update(boxes())
    const draw = () =>
      index.draw("e", port("a", a, "right"), port("b", b, "left"), routed)
    expect(isBent(draw())).toBe(false)
    index.update(boxes({ wall: box(200, 0) }))
    expect(isBent(draw())).toBe(true)
  })

  it("hears back only when something lands in its way or leaves it", () => {
    const { index } = setup()
    index.update(boxes({ far: box(2000, 2000) }))
    index.draw("e", port("a", a, "right"), port("b", b, "left"), routed)
    let calls = 0
    index.subscribe("e", () => (calls += 1))
    index.update(boxes({ far: box(2100, 2000) }))
    expect(calls).toBe(0)
    index.update(boxes({ far: box(200, 0) }))
    expect(calls).toBe(1)
    expect(index.getVersion("e")).toBe(1)
    index.update(boxes({ far: box(2000, 2000) }))
    expect(calls).toBe(2)
  })

  it("stays put while another node moves, and settles when it lands", () => {
    const { index } = setup()
    index.update(boxes({ mover: box(2000, 0) }))
    index.draw("e", port("a", a, "right"), port("b", b, "left"), routed)
    let calls = 0
    index.subscribe("e", () => (calls += 1))
    index.update(boxes({ mover: box(1000, 0) }), new Set(["mover"]))
    index.update(boxes({ mover: box(200, 0) }), new Set(["mover"]))
    expect(calls).toBe(0)
    index.update(boxes({ mover: box(200, 0) }))
    expect(calls).toBe(1)
  })

  it("follows its own node past where it was", () => {
    const { index } = setup()
    index.update(boxes())
    const moved = box(0, 300)
    index.update(new Map([...boxes(), ["a", moved]]), new Set(["a"]))
    const drawing = index.draw(
      "e",
      port("a", moved, "right"),
      port("b", b, "left"),
      routed
    )
    // The place it left is free, so nothing makes the line bend twice more.
    expect(drawing.points.length).toBeLessThanOrEqual(4)
  })
})

describe("the time a frame has", () => {
  it("draws the rest simply and finishes them in the next frames", () => {
    const { index, runFrame } = setup({ cost: FIRST_BUDGET })
    index.update(boxes({ wall: box(200, 0) }))
    const ends = [port("a", a, "right"), port("b", b, "left")] as const
    expect(isBent(index.draw("first", ...ends, routed))).toBe(true)
    expect(isBent(index.draw("second", ...ends, routed))).toBe(false)
    let calls = 0
    index.subscribe("second", () => (calls += 1))
    runFrame()
    expect(calls).toBe(1)
    expect(isBent(index.draw("second", ...ends, routed))).toBe(true)
  })

  it("keeps a slow drag's lines simple until it ends, so they don't flicker", () => {
    const { index, runFrame } = setup({ cost: 20 })
    index.update(boxes({ wall: box(200, 0) }))
    index.update(boxes({ wall: box(200, 0) }), new Set(["a"]))
    // Each frame of the drag moves the node a little.
    const drawAt = (y: number) =>
      index.draw("e", port("a", box(0, y), "right"), port("b", b, "left"), {
        type: "orthogonal",
      })
    drawAt(0)
    let calls = 0
    index.subscribe("e", () => (calls += 1))
    runFrame()
    expect(isRound(drawAt(1))).toBe(false)
    runFrame()
    expect(isRound(drawAt(2))).toBe(false)
    expect(calls).toBe(0)
    index.update(new Map([...boxes({ wall: box(200, 0) }), ["a", box(0, 2)]]))
    expect(calls).toBe(1)
    expect(isRound(drawAt(2))).toBe(true)
  })
})

describe("asking twice", () => {
  it("gives the same drawing until something changes it", () => {
    const { index } = setup()
    index.update(boxes())
    const waypoints = [{ x: 250, y: 90 }]
    const draw = (options: Parameters<typeof index.draw>[3]) =>
      index.draw("e", port("a", a, "right"), port("b", b, "left"), options)
    const first = draw({ type: "orthogonal" })
    expect(draw({ type: "orthogonal" })).toBe(first)
    const bent = draw({ type: "orthogonal", waypoints })
    expect(bent).not.toBe(first)
    index.update(boxes({ wall: box(200, 0) }))
    expect(draw({ type: "orthogonal", waypoints })).not.toBe(bent)
  })
})

describe("a drag of a line that has ended", () => {
  it("drops the bends that change nothing", () => {
    const { index } = setup()
    const low = box(400, 200)
    index.update(new Map(Object.entries({ a, b: low })))
    const ends = [port("a", a, "right"), port("b", low, "left")] as const
    const prune = (waypoints: { x: number; y: number }[]) =>
      index.prune(...ends, { type: "orthogonal", waypoints })
    expect(prune([{ x: 250, y: 130 }])).toEqual([])
    const held = [{ x: 330, y: 130 }]
    expect(prune(held)).toEqual(held)
  })
})

describe("leaving", () => {
  it("forgets an edge once it's gone, and not one that comes straight back", async () => {
    const { index } = setup()
    index.update(boxes())
    index.draw("e", port("a", a, "right"), port("b", b, "left"), routed)
    const stop = index.subscribe("e", () => {})
    stop()
    let calls = 0
    const again = index.subscribe("e", () => (calls += 1))
    await Promise.resolve()
    index.update(boxes({ wall: box(200, 0) }))
    expect(calls).toBe(1)
    again()
    await Promise.resolve()
    index.update(boxes())
    expect(index.getVersion("e")).toBe(0)
  })
})
