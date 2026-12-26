import { describe, expect, it } from "vitest"

import {
  type CanvasEdgeAnchor,
  getEdgeDashes,
  getEdgeDrawing,
  getEdgeLabels,
  getEdgeLanes,
  getEdgeMarkers,
  getMarkerParts,
  getMovedWaypoints,
} from "./canvas-edge-model"
import { getCanvasEdgePath } from "./canvas-geometry"
import { type CanvasEdge } from "./canvas-model"
import { getOutlinePolygon } from "./canvas-outline"

const box = (x: number, y: number, width = 120, height = 60) => ({
  x,
  y,
  width,
  height,
})

function edge(
  id: string,
  source: string,
  target: string,
  more = {}
): CanvasEdge {
  return { id, source, target, ...more }
}

describe("an edge between handles", () => {
  it("draws 1.0's path unchanged", () => {
    const source: CanvasEdgeAnchor = {
      box: box(0, 0),
      handle: { x: 60, y: 60, side: "bottom" },
    }
    const target: CanvasEdgeAnchor = {
      box: box(200, 200),
      handle: { x: 260, y: 200, side: "top" },
    }
    for (const type of ["smoothstep", "step", "straight"] as const) {
      const drawing = getEdgeDrawing(source, target, { type })
      const before = getCanvasEdgePath(type, {
        sourceX: 60,
        sourceY: 60,
        sourceSide: "bottom",
        targetX: 260,
        targetY: 200,
        targetSide: "top",
      })
      if (type !== "straight") expect(drawing.path).toBe(before.path)
      expect(drawing.label).toEqual({ x: before.labelX, y: before.labelY })
    }
  })

  it("leans a line whose ends are a hair out of line", () => {
    const draw = (x: number) =>
      getEdgeDrawing(
        { box: box(0, 0), handle: { x: 60, y: 60, side: "bottom" } },
        { box: box(x - 60, 200), handle: { x, y: 200, side: "top" } },
        { type: "orthogonal" }
      ).path
    expect(draw(61.5)).toBe("M60 60L61.5 200")
    expect(draw(70)).toContain("Q")
  })

  it("bends a curve where 1.0 did, joined straight to each dot", () => {
    // 1.0 drew from the edge of each port, 8 out from the node.
    const before = getCanvasEdgePath("bezier", {
      sourceX: 128,
      sourceY: 30,
      sourceSide: "right",
      targetX: 108,
      targetY: 230,
      targetSide: "left",
    })
    const drawing = getEdgeDrawing(
      { box: box(0, 0), handle: { x: 120, y: 30, side: "right" } },
      { box: box(116, 200), handle: { x: 116, y: 230, side: "left" } }
    )
    expect(drawing.path).toBe(`M120,30 L${before.path.slice(1)} L116,230`)
    expect(drawing.label).toEqual({ x: before.labelX, y: before.labelY })
  })

  it("stops an arrow at the port's edge", () => {
    const { end } = getEdgeDrawing(
      { box: box(0, 0), handle: { x: 120, y: 30, side: "right" } },
      { box: box(300, 0), handle: { x: 300, y: 30, side: "left" } },
      { endMarker: "arrow" }
    )
    expect(end).toEqual({ x: 295, y: 30, dx: -1, dy: 0 })
  })
})

describe("a handle on both sides of a row", () => {
  const row = (x: number, y = 0): CanvasEdgeAnchor => ({
    box: box(x, y),
    handle: { x: x + 120, y: y + 30, side: "right" },
    isTwoSided: true,
  })
  const ends = (source: CanvasEdgeAnchor, target: CanvasEdgeAnchor) => {
    const { start, end } = getEdgeDrawing(source, target, {
      type: "smoothstep",
    })
    return [start.x, end.x]
  }

  it("leaves from the side the other end is on", () => {
    expect(ends(row(0), row(300))).toEqual([120, 300])
    expect(ends(row(300), row(0))).toEqual([300, 120])
  })

  it("runs down the side where the two line up", () => {
    expect(ends(row(0), row(0, 200))).toEqual([120, 120])
    expect(ends(row(0), row(-10, 200))).toEqual([120, 110])
  })
})

describe("an edge between shapes", () => {
  it("joins the sides that face each other, in line when they can be", () => {
    const { ends } = getEdgeDrawing(
      { box: box(0, 0) },
      { box: box(300, 10) },
      { type: "orthogonal" }
    )
    expect(ends.source).toMatchObject({ x: 120, y: 30, side: "right" })
    expect(ends.target).toMatchObject({ x: 300, y: 30, side: "left" })
    const below = getEdgeDrawing({ box: box(0, 0) }, { box: box(20, 300) })
    expect(below.ends.source.side).toBe("bottom")
    expect(below.ends.target.side).toBe("top")
  })

  it("stays on a picked side and slides along it", () => {
    const { ends } = getEdgeDrawing(
      { box: box(0, 0), side: "bottom" },
      { box: box(300, 10) },
      { type: "orthogonal" }
    )
    expect(ends.source).toMatchObject({ x: 60, y: 60, side: "bottom" })
  })

  it("meets the outline, whichever way a straight line comes", () => {
    const polygon = getOutlinePolygon("M60 0L120 30L60 60L0 30Z")
    const { ends } = getEdgeDrawing(
      { box: box(0, 0), polygon },
      { box: box(300, 0) },
      { type: "straight" }
    )
    expect(ends.source).toMatchObject({ x: 120, y: 30 })
    const slope = getEdgeDrawing(
      { box: box(0, 0), polygon },
      { box: box(300, 300) },
      { type: "straight" }
    ).ends.source
    expect(slope.x).toBeGreaterThan(60)
    expect(slope.x).toBeLessThan(120)
    expect(slope.y).toBeGreaterThan(30)
  })

  it("goes round a shape in the way and keeps the cheapest sides", () => {
    const [a, wall, b] = [box(0, 0), box(200, -80, 100, 220), box(400, 0)]
    const { points } = getEdgeDrawing(
      { box: a },
      { box: b },
      { type: "orthogonal", obstacles: [a, wall, b] }
    )
    // Under it, from the sides that make for the shorter way.
    expect(points[0]).toMatchObject({ x: 60, y: 60 })
    expect(Math.max(...points.map(({ y }) => y))).toBeGreaterThan(140)
    const quick = getEdgeDrawing(
      { box: a },
      { box: b },
      { type: "orthogonal", obstacles: [a, wall, b], isQuick: true }
    )
    expect(quick.points).toHaveLength(2)
  })

  it("loops round its own corner", () => {
    const { points } = getEdgeDrawing(
      { box: box(0, 0) },
      { box: box(0, 0) },
      { type: "orthogonal", obstacles: [box(0, 0)] }
    )
    expect(points[0]).toMatchObject({ x: 120, y: 30 })
    expect(points[points.length - 1]).toMatchObject({ x: 60, y: 0 })
  })

  it("swings a line back to its own node round the corner", () => {
    const own = { box: box(0, 0) }
    const { label, path } = getEdgeDrawing(own, own, { type: "bezier" })
    expect(path).toMatch(/^M120,30 C210,30 60,-90 60,0$/)
    expect(label.y).toBeLessThan(0)
  })

  it("keeps lines between the same nodes apart", () => {
    const edges = [
      edge("1", "a", "b"),
      edge("2", "b", "a"),
      edge("3", "a", "c"),
    ]
    const lanes = getEdgeLanes(edges)
    expect([...lanes]).toEqual([
      ["1", -0.5],
      ["2", 0.5],
    ])
    const [first, second] = [-0.5, 0.5].map((lane) =>
      getEdgeDrawing({ box: box(0, 0) }, { box: box(300, 0) }, { lane })
    )
    expect(first?.ends.source.y).toBe(19)
    expect(second?.ends.source.y).toBe(41)
  })
})

describe("a bent edge", () => {
  it("passes through its points, whatever its shape", () => {
    const waypoints = [{ x: 200, y: 150 }]
    for (const type of ["bezier", "straight", "orthogonal", "smoothstep"]) {
      const { points, path } = getEdgeDrawing(
        { box: box(0, 0) },
        { box: box(300, 0) },
        { type, waypoints }
      )
      expect(points.some(({ x, y }) => x === 200 || y === 150)).toBe(true)
      expect(path).toMatch(/^M/)
    }
  })

  it("moves with its nodes when both do", () => {
    const edges = [
      edge("1", "a", "b", { waypoints: [{ x: 10, y: 10 }] }),
      edge("2", "a", "c", { waypoints: [{ x: 10, y: 10 }] }),
      edge("3", "a", "b"),
    ]
    expect(
      getMovedWaypoints(edges, new Set(["a", "b"]), { x: 5, y: -5 })
    ).toEqual([{ id: "1", waypoints: [{ x: 15, y: 5 }] }])
  })
})

describe("what an edge shows", () => {
  it("reads 1.0's marker and label as the end's and the middle's", () => {
    expect(getEdgeMarkers({ marker: "arrow" })).toEqual({
      start: "none",
      end: "arrow",
    })
    expect(
      getEdgeMarkers({
        marker: "arrow",
        markers: { start: "one", end: "many" },
      })
    ).toEqual({ start: "one", end: "many" })
    expect(getEdgeLabels({ label: "Yes" }).middle).toBe("Yes")
    expect(
      getEdgeLabels({ label: "Yes", labels: { start: "1", middle: "No" } })
    ).toEqual({ start: "1", middle: "No", end: "" })
  })

  it("draws each marker along the line", () => {
    const tip = { x: 100, y: 50, dx: -1, dy: 0 }
    expect(getMarkerParts("none", tip)).toEqual([])
    expect(getMarkerParts("arrow", tip)[0]?.path).toBe("M93 46L99.2 50L93 54")
    expect(getMarkerParts("zero-or-many", tip).map(({ fill }) => fill)).toEqual(
      ["none", "surface"]
    )
  })

  it("scales dashes with the line", () => {
    expect(getEdgeDashes(undefined)).toBeUndefined()
    expect(getEdgeDashes({ dash: "dashed" })).toBe("6 4.5")
    expect(getEdgeDashes({ dash: "dotted", width: "thick" })).toBe("0.1 6.5")
  })
})
