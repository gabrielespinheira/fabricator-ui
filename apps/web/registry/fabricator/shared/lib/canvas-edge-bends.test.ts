import { describe, expect, it } from "vitest"

import {
  getBentWaypoints,
  getEdgeBends,
  getUnbentWaypoints,
} from "./canvas-edge-bends"
import { getEdgeDrawing } from "./canvas-edge-model"

const from = { box: { x: 0, y: 0, width: 100, height: 60 } }
const to = { box: { x: 300, y: 200, width: 100, height: 60 } }

function line(type: string, waypoints: { x: number; y: number }[] = []) {
  const ends = [
    { ...from, handle: { x: 100, y: 30, side: "right" as const } },
    { ...to, handle: { x: 300, y: 230, side: "left" as const } },
  ] as const
  return {
    type,
    waypoints,
    drawing: getEdgeDrawing(...ends, { type, waypoints }),
  }
}

describe("a line of straight runs", () => {
  it("bends by its inner run, across it only", () => {
    const bends = getEdgeBends(line("orthogonal"))
    expect(bends).toEqual([
      { x: 200, y: 130, key: "run-1", axis: "x", isSet: false },
    ])
  })

  it("holds the run where it's dropped, and lets go of it", () => {
    const start = line("orthogonal")
    const [bend] = getEdgeBends(start)
    if (!bend) throw new Error("no bend")
    const waypoints = getBentWaypoints(start, bend, { x: 40, y: 9 })
    expect(waypoints).toEqual([{ x: 240, y: 130 }])
    const bent = line("orthogonal", waypoints)
    const set = getEdgeBends(bent).find(({ isSet }) => isSet)
    expect(set?.x).toBe(240)
    if (set) expect(getUnbentWaypoints(bent, set)).toEqual([])
  })

  it("has no room for a grip between two nodes that nearly touch", () => {
    const close = getEdgeDrawing(
      from,
      { box: { x: 140, y: 0, width: 100, height: 60 } },
      { type: "orthogonal" }
    )
    for (const type of ["orthogonal", "bezier"])
      expect(getEdgeBends({ type, waypoints: [], drawing: close })).toEqual([])
  })

  it("can be bent when it runs straight across", () => {
    const flat = {
      type: "orthogonal",
      waypoints: [],
      drawing: getEdgeDrawing(
        from,
        {
          box: { x: 300, y: 0, width: 100, height: 60 },
        },
        { type: "orthogonal" }
      ),
    }
    const [bend] = getEdgeBends(flat)
    expect(bend).toMatchObject({ x: 200, y: 30, axis: "y" })
  })
})

describe("a curve or a straight line", () => {
  it("bends from its middle, then on either side of the bend", () => {
    for (const type of ["bezier", "straight", "smoothstep"]) {
      const start = line(type)
      const [bend, ...rest] = getEdgeBends(start)
      expect(rest).toEqual([])
      if (!bend) throw new Error("no bend")
      expect(bend).toMatchObject(start.drawing.label)
      const waypoints = getBentWaypoints(start, bend, { x: 0, y: -80 })
      expect(waypoints).toEqual([{ x: bend.x, y: bend.y - 80 }])
    }
    const bent = line("straight", [{ x: 200, y: 50 }])
    expect(getEdgeBends(bent).map(({ key }) => key)).toEqual([
      "gap-0",
      "point-0",
      "gap-1",
    ])
  })

  it("adds a point in its place, moves one and removes one", () => {
    const waypoints = [
      { x: 150, y: 50 },
      { x: 250, y: 150 },
    ]
    const bent = line("bezier", waypoints)
    const bends = new Map(getEdgeBends(bent).map((bend) => [bend.key, bend]))
    const gap = bends.get("gap-1")
    const point = bends.get("point-0")
    if (!gap || !point) throw new Error("no bends")
    const added = getBentWaypoints(bent, gap, { x: 5, y: 5 })
    expect(added).toHaveLength(3)
    expect(added[0]).toBe(waypoints[0])
    expect(added[2]).toBe(waypoints[1])
    expect(getBentWaypoints(bent, point, { x: 10, y: 0 })[0]).toEqual({
      x: 160,
      y: 50,
    })
    expect(getUnbentWaypoints(bent, point)).toEqual([waypoints[1]])
  })
})
