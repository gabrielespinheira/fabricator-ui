import { describe, expect, it } from "vitest"

import { type CanvasPoint } from "./canvas-geometry"
import {
  findRoute,
  getDraggedWaypoints,
  getRouteMiddle,
  getRoutePath,
  getRouteRuns,
} from "./canvas-routing"

type Box = { x: number; y: number; width: number; height: number }

function box(x: number, y: number, width = 100, height = 60): Box {
  return { x, y, width, height }
}

/** Every box a route passes through, its ends' own edges aside. */
function getCrossed(points: readonly CanvasPoint[], boxes: readonly Box[]) {
  return boxes.filter((item) =>
    points.some((b, index) => {
      const a = points[index - 1]
      return (
        a !== undefined &&
        Math.max(a.x, b.x) > item.x + 1 &&
        Math.min(a.x, b.x) < item.x + item.width - 1 &&
        Math.max(a.y, b.y) > item.y + 1 &&
        Math.min(a.y, b.y) < item.y + item.height - 1
      )
    })
  )
}

/** Runs are level or upright, to within the jog too small to draw. */
function isRightAngled(points: readonly CanvasPoint[]) {
  return points.every((b, index) => {
    const a = points[index - 1]
    return !a || Math.abs(a.x - b.x) < 0.7 || Math.abs(a.y - b.y) < 0.7
  })
}

const right = (item: Box) =>
  ({
    x: item.x + item.width,
    y: item.y + item.height / 2,
    side: "right",
  }) as const
const left = (item: Box) =>
  ({ x: item.x, y: item.y + item.height / 2, side: "left" }) as const
const top = (item: Box) =>
  ({ x: item.x + item.width / 2, y: item.y, side: "top" }) as const
const bottom = (item: Box) =>
  ({
    x: item.x + item.width / 2,
    y: item.y + item.height,
    side: "bottom",
  }) as const

describe("findRoute", () => {
  it("draws one straight run between facing sides in line", () => {
    const [a, b] = [box(0, 0), box(300, 0)]
    const { points } = findRoute(right(a), left(b), { obstacles: [a, b] })
    expect(points).toEqual([
      { x: 100, y: 30 },
      { x: 300, y: 30 },
    ])
  })

  it("bends in the middle of the gap, however short", () => {
    const [a, b] = [box(0, 0), box(300, 100)]
    const wide = findRoute(right(a), left(b), { obstacles: [a, b] }).points
    expect(wide.map(({ x }) => x)).toEqual([100, 200, 200, 300])
    const near = box(108, 100)
    const short = findRoute(right(a), left(near), {
      obstacles: [a, near],
    }).points
    expect(short.map(({ x }) => x)).toEqual([100, 104, 104, 108])
  })

  it("goes round what stands between", () => {
    const [a, wall, b] = [box(0, 0), box(200, -100, 100, 260), box(400, 0)]
    const { points } = findRoute(right(a), left(b), { obstacles: [a, wall, b] })
    expect(getCrossed(points, [a, wall, b])).toEqual([])
    expect(isRightAngled(points)).toBe(true)
    // Over the shorter end, with room to spare.
    expect(Math.min(...points.map(({ y }) => y))).toBeLessThan(-100)
  })

  it("leaves a node's back without crossing it", () => {
    const [a, b] = [box(0, 0), box(300, 0)]
    const { points } = findRoute(left(a), right(b), { obstacles: [a, b] })
    expect(getCrossed(points, [a, b])).toEqual([])
    expect(points[1]?.x).toBeLessThan(0)
    expect(points[points.length - 2]?.x).toBeGreaterThan(400)
  })

  it("loops from a node back to itself", () => {
    const a = box(0, 0)
    const { points } = findRoute(right(a), top(a), { obstacles: [a] })
    expect(points).toHaveLength(5)
    expect(getCrossed(points, [a])).toEqual([])
  })

  it("still draws a line when nodes overlap or box an end in", () => {
    const [a, over] = [box(0, 0), box(50, 20)]
    expect(
      findRoute(right(a), left(over), { obstacles: [a, over] }).points.length
    ).toBeGreaterThan(1)
    const b = box(300, 0)
    const cage = [
      box(240, -80, 20, 220),
      box(240, -80, 260, 20),
      box(480, -80, 20, 220),
      box(240, 120, 260, 20),
    ]
    const { points, cost } = findRoute(right(a), left(b), {
      obstacles: [a, b, ...cage],
    })
    expect(points[0]).toEqual({ x: 100, y: 30 })
    expect(points[points.length - 1]).toEqual({ x: 300, y: 30 })
    expect(cost).toBeGreaterThan(100000)
  })

  it("passes close to a neighbour that stands beside the end", () => {
    const [a, beside, b] = [box(0, 0), box(108, 0, 40, 60), box(300, 0)]
    const { points } = findRoute(right(a), left(b), {
      obstacles: [a, beside, b],
    })
    expect(isRightAngled(points)).toBe(true)
    expect(points[points.length - 1]).toEqual({ x: 300, y: 30 })
  })

  it("keeps two lines between the same nodes apart", () => {
    const [a, b] = [box(0, 0), box(300, 200)]
    const first = findRoute(right(a), left(b), { obstacles: [a, b], shift: -8 })
    const second = findRoute(right(a), left(b), { obstacles: [a, b], shift: 8 })
    expect(first.points[1]?.x).toBe(192)
    expect(second.points[1]?.x).toBe(208)
  })

  it("gives a longer straight run to an end that asks for one", () => {
    const [a, b] = [box(0, 0), box(40, 300)]
    const { points } = findRoute(
      { ...right(a), stub: 32 },
      { ...left(b), stub: 32 },
      { obstacles: [a, b] }
    )
    expect(points[1]?.x).toBe(132)
    expect(points[points.length - 2]?.x).toBe(8)
  })

  it("finds a way through a crowd", () => {
    let seed = 11
    const random = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    for (let round = 0; round < 60; round += 1) {
      const crowd: Box[] = []
      for (let column = 0; column < 10; column += 1) {
        for (let row = 0; row < 10; row += 1) {
          crowd.push(
            box(
              column * 200 + random() * 50,
              row * 130 + random() * 30,
              60 + random() * 60,
              40 + random() * 30
            )
          )
        }
      }
      const a = crowd[Math.floor(random() * 100)]
      const b = crowd[Math.floor(random() * 100)]
      if (!a || !b || a === b) continue
      const { points, cost } = findRoute(bottom(a), top(b), {
        obstacles: crowd,
      })
      expect(cost).toBeLessThan(100000)
      expect(isRightAngled(points)).toBe(true)
      expect(getCrossed(points, crowd)).toEqual([])
    }
  })
})

describe("dragging a run", () => {
  const [a, b] = [box(0, 0), box(300, 100)]
  const ends = [right(a), left(b)] as const
  const options = { obstacles: [a, b] }

  it("holds the run where it's put and leaves the rest to the router", () => {
    const { points } = findRoute(...ends, options)
    const [run] = getRouteRuns(points)
    if (!run) throw new Error("no run")
    expect(run).toMatchObject({ orientation: "vertical", index: 1 })
    const waypoints = getDraggedWaypoints(points, [], run, { x: 50, y: 7 })
    expect(waypoints).toEqual([{ x: 250, y: 80 }])
    const moved = findRoute(...ends, { ...options, waypoints }).points
    expect(moved.map(({ x }) => x)).toEqual([100, 250, 250, 300])

    const [again] = getRouteRuns(moved)
    if (!again) throw new Error("no run")
    const back = getDraggedWaypoints(moved, waypoints, again, { x: -50, y: 0 })
    expect(back).toEqual([{ x: 200, y: 80 }])
  })
})

describe("drawing a route", () => {
  it("rounds its bends and puts its label on the longest run", () => {
    const points = [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 100 },
      { x: 60, y: 100 },
    ]
    expect(getRoutePath(points)).toBe(
      "M0 0L32 0Q40 0 40 8L40 92Q40 100 48 100L60 100"
    )
    expect(getRouteMiddle(points)).toEqual({ x: 40, y: 50 })
  })
})
