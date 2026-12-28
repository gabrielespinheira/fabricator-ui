/**
 * Reading an icon's outline units as shapes: straight strokes, ticks, and the
 * takes that name them in a rig.
 */
import svgpath from "svgpath"

import type { Unit } from "./compile"
import { samplePoints } from "./reach"
import type { Point } from "./spec"

export const takeOf = (unit: Unit) =>
  unit.sub === undefined ? String(unit.element) : `${unit.element}:${unit.sub}`

export const round = (value: number) => Math.round(value * 1000) / 1000

export function isSame(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** The end points of a unit drawn as one straight stroke. */
export function getSegment(
  unit: Unit
): [number, number, number, number] | undefined {
  const [tag, attributes] = unit.shape
  if (tag === "line")
    return [attributes.x1, attributes.y1, attributes.x2, attributes.y2].map(
      Number
    ) as [number, number, number, number]
  if (tag !== "path" || !attributes.d) return
  const points: [number, number][] = []
  let isStraight = true
  svgpath(attributes.d)
    .abs()
    .iterate((segment, _index, x, y) => {
      const [command] = segment
      if (command === "M" && points.length === 0)
        points.push([Number(segment[1]), Number(segment[2])])
      else if (command === "L")
        points.push([Number(segment[1]), Number(segment[2])])
      else if (command === "H") points.push([Number(segment[1]), y])
      else if (command === "V") points.push([x, Number(segment[1])])
      else isStraight = false
    })
  if (!isStraight || points.length !== 2) return
  const [[x1, y1], [x2, y2]] = points as [[number, number], [number, number]]
  return [x1, y1, x2, y2]
}

export type Stroke = {
  unit: Unit
  dx: number
  dy: number
  length: number
  middle: Point
}

export function getStrokes(units: Unit[]): Stroke[] {
  return units.flatMap((unit) => {
    const segment = getSegment(unit)
    if (!segment) return []
    const [x1, y1, x2, y2] = segment
    const dx = x2 - x1
    const dy = y2 - y1
    return [
      {
        unit,
        dx,
        dy,
        length: Math.hypot(dx, dy),
        middle: [(x1 + x2) / 2, (y1 + y2) / 2] as const,
      },
    ]
  })
}

const toSegment = ([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) => {
  const dx = bx - ax
  const dy = by - ay
  const along = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)
  const t = Math.min(Math.max(along, 0), 1)
  return Math.hypot(x - ax - t * dx, y - ay - t * dy)
}

const turn = (o: Point, a: Point, b: Point) =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

/** How near a unit's ink centreline comes to a straight stroke's. */
export function gapTo(stroke: Stroke, unit: Unit) {
  const a: Point = [
    stroke.middle[0] - stroke.dx / 2,
    stroke.middle[1] - stroke.dy / 2,
  ]
  const b: Point = [
    stroke.middle[0] + stroke.dx / 2,
    stroke.middle[1] + stroke.dy / 2,
  ]
  const [tag, attributes] = unit.shape
  const points = samplePoints(unit.shape)
  // A rect's corners go round; a closed outline returns to its start.
  if (tag === "rect") points.splice(2, 2, points[3]!, points[2]!)
  if (tag !== "line" && tag !== "path") points.push(points[0]!)
  if (tag === "path" && /z/i.test(attributes.d ?? "")) points.push(points[0]!)
  let gap = points.length === 1 ? toSegment(points[0]!, a, b) : Infinity
  for (let index = 1; index < points.length; index++) {
    const c = points[index - 1]!
    const d = points[index]!
    if (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0)
      return 0
    gap = Math.min(
      gap,
      toSegment(a, c, d),
      toSegment(b, c, d),
      toSegment(c, a, b),
      toSegment(d, a, b)
    )
  }
  return gap
}

export const fromCentre = ([x, y]: Point) => Math.hypot(x - 12, y - 12)
export const near = (a: Point, b: Point, distance = 0.7) =>
  Math.hypot(a[0] - b[0], a[1] - b[1]) < distance

/** Two strokes of a badge crossing at their middles, farthest from the centre. */
export function findCross(
  strokes: Stroke[],
  isFirst: (stroke: Stroke) => boolean,
  isSecond: (stroke: Stroke, first: Stroke) => boolean
) {
  let best: Stroke[] | undefined
  for (const first of strokes) {
    if (!isFirst(first) || first.length < 3.2 || first.length > 10) continue
    for (const second of strokes) {
      if (second === first || !isSecond(second, first)) continue
      if (Math.abs(second.length - first.length) > 1.2) continue
      if (!near(first.middle, second.middle)) continue
      if (!best || fromCentre(first.middle) > fromCentre(best[0]!.middle))
        best = [first, second]
    }
  }
  return best?.map(({ unit }) => unit)
}

/** The corner points of an open stroke, joining short rounded turns. */
export function getCorners(unit: Unit): Point[] | undefined {
  const [tag, attributes] = unit.shape
  if (tag !== "path" || !attributes.d || /z/i.test(attributes.d)) return
  const points: Point[] = []
  let isLines = true
  svgpath(attributes.d)
    .abs()
    .unshort()
    .iterate((segment, _index, x, y) => {
      const [command] = segment
      const end: Point =
        command === "H"
          ? [Number(segment[1]), y]
          : command === "V"
            ? [x, Number(segment[1])]
            : [Number(segment.at(-2)), Number(segment.at(-1))]
      if (command === "C" || command === "Q") {
        // A rounded corner, not a curve: short.
        if (Math.hypot(end[0] - x, end[1] - y) > 2.6) isLines = false
      } else if (command === "A") isLines = false
      points.push(end)
    })
  if (!isLines) return
  const corners: Point[] = []
  for (const point of points)
    if (!corners.length || !near(corners.at(-1)!, point, 2.2))
      corners.push(point)
  return corners
}

/** A tick: down to its lowest point and up again, the second arm longer. */
export function isTick(unit: Unit) {
  const corners = getCorners(unit)
  if (corners?.length !== 3) return false
  const [first, low, last] = corners as [Point, Point, Point]
  const width = unit.bounds.maxX - unit.bounds.minX
  if (width < 3 || width > 12) return false
  if (low[1] < first[1] + 0.8 || low[1] < last[1] + 0.8) return false
  if ((first[0] - low[0]) * (last[0] - low[0]) >= 0) return false
  const arms = [first, last].map((point) =>
    Math.hypot(point[0] - low[0], point[1] - low[1])
  )
  return Math.abs(arms[0]! - arms[1]!) > 0.6
}

export const isHorizontal = (stroke: Stroke) => Math.abs(stroke.dy) < 0.3
export const isVertical = (stroke: Stroke) => Math.abs(stroke.dx) < 0.3
export const isDiagonal = (stroke: Stroke) =>
  Math.abs(Math.abs(stroke.dx) - Math.abs(stroke.dy)) < 0.5

export function boundsOf(units: Unit[]) {
  return {
    minX: Math.min(...units.map(({ bounds }) => bounds.minX)),
    minY: Math.min(...units.map(({ bounds }) => bounds.minY)),
    maxX: Math.max(...units.map(({ bounds }) => bounds.maxX)),
    maxY: Math.max(...units.map(({ bounds }) => bounds.maxY)),
  }
}
