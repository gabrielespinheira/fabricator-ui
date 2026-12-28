// Pen strokes: the few points worth keeping of the many a pointer reports,
// and the smooth line through them. A stylus that reports pressure gives a
// line whose width follows it, drawn as a filled shape; anything else gives
// one even line. Web, React Native and the exports draw the same path.

import { type CanvasPosition, type CanvasRect } from "./canvas-model"
import { type CanvasStrokePoint } from "./canvas-tool-model"

const round = (value: number) => Math.round(value * 100) / 100

function getDistance(a: CanvasPosition, b: CanvasPosition) {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/** How far a point is from the segment between two others. */
function getSegmentDistance(
  point: CanvasPosition,
  from: CanvasPosition,
  to: CanvasPosition
) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = dx * dx + dy * dy
  if (length === 0) return getDistance(point, from)
  const along = Math.min(
    1,
    Math.max(0, ((point.x - from.x) * dx + (point.y - from.y) * dy) / length)
  )
  return Math.hypot(
    point.x - (from.x + along * dx),
    point.y - (from.y + along * dy)
  )
}

/** Points looked at together. A longer run would be read again too often. */
const SPAN = 1000

/**
 * The points that say the most: every one left out is within `tolerance` of
 * the line between the ones that stay (Ramer, Douglas and Peucker). Kept in a
 * list of spans instead of calling itself, so a long stroke can't overflow.
 */
function simplifyStroke(
  points: readonly CanvasStrokePoint[],
  tolerance = 0.75
): CanvasStrokePoint[] {
  if (points.length < 3) return [...points]
  const isKept = new Array<boolean>(points.length).fill(false)
  const spans: [number, number][] = []
  const end = points.length - 1
  for (let first = 0; first < end; first += SPAN) {
    const last = Math.min(end, first + SPAN)
    isKept[first] = true
    isKept[last] = true
    spans.push([first, last])
  }
  for (let span = spans.pop(); span; span = spans.pop()) {
    const [first, last] = span
    const from = points[first]
    const to = points[last]
    if (!from || !to) continue
    let farthest = tolerance
    let index = -1
    for (let at = first + 1; at < last; at++) {
      const point = points[at]
      if (!point) continue
      // A change of pressure is part of the drawing too.
      const share = (at - first) / (last - first)
      const expected =
        (from.pressure ?? 0.5) +
        ((to.pressure ?? 0.5) - (from.pressure ?? 0.5)) * share
      const strain = Math.abs((point.pressure ?? 0.5) - expected) * 4
      const distance = getSegmentDistance(point, from, to) + strain
      if (distance > farthest) {
        farthest = distance
        index = at
      }
    }
    if (index < 0) continue
    isKept[index] = true
    spans.push([first, index], [index, last])
  }
  return points.filter((_, index) => isKept[index])
}

/**
 * One piece of a curve through every point, as a cubic's two control points.
 * The spacing of the points sets the pull of each (a centripetal Catmull-Rom
 * spline), which is what keeps a tight turn from growing a loop.
 */
function getControls(
  before: CanvasPosition,
  from: CanvasPosition,
  to: CanvasPosition,
  after: CanvasPosition
): [CanvasPosition, CanvasPosition] {
  const d1 = Math.sqrt(getDistance(before, from))
  const d2 = Math.sqrt(getDistance(from, to))
  const d3 = Math.sqrt(getDistance(to, after))
  const pull = (
    near: CanvasPosition,
    far: CanvasPosition,
    beyond: CanvasPosition,
    d: number
  ): CanvasPosition => {
    if (d === 0 || d2 === 0) return near
    const own = 2 * d * d + 3 * d * d2 + d2 * d2
    const all = 3 * d * (d + d2)
    return {
      x: (d * d * far.x - d2 * d2 * beyond.x + own * near.x) / all,
      y: (d * d * far.y - d2 * d2 * beyond.y + own * near.y) / all,
    }
  }
  return [pull(from, to, before, d1), pull(to, from, after, d3)]
}

/** The curve through the points after the first, to follow a `M` or an `L`. */
function getCurve(points: readonly CanvasPosition[]): string {
  let path = ""
  for (let index = 0; index < points.length - 1; index++) {
    const from = points[index]
    const to = points[index + 1]
    if (!from || !to) continue
    const [near, far] = getControls(
      points[index - 1] ?? from,
      from,
      to,
      points[index + 2] ?? to
    )
    path += `C${round(near.x)} ${round(near.y)} ${round(far.x)} ${round(far.y)} ${round(to.x)} ${round(to.y)}`
  }
  return path
}

/** A stroke pressed at 0.5 is as wide as asked; the lightest 0.4 of it, the hardest 1.6. */
function getHalfWidth(point: CanvasStrokePoint, width: number) {
  return (width * (0.4 + 1.2 * (point.pressure ?? 0.5))) / 2
}

/** The shape a stroke of changing width covers. */
function getPressedPath(points: readonly CanvasStrokePoint[], width: number) {
  const left: CanvasPosition[] = []
  const right: CanvasPosition[] = []
  for (const [index, point] of points.entries()) {
    const before = points[index - 1] ?? point
    const after = points[index + 1] ?? point
    const length = getDistance(before, after) || 1
    const half = getHalfWidth(point, width)
    const x = (-(after.y - before.y) / length) * half
    const y = ((after.x - before.x) / length) * half
    left.push({ x: point.x + x, y: point.y + y })
    right.push({ x: point.x - x, y: point.y - y })
  }
  const first = points[0]
  const last = points[points.length - 1]
  const start = left[0]
  const back = [...right].reverse()
  const turn = back[0]
  if (!first || !last || !start || !turn) return ""
  const cap = (point: CanvasStrokePoint, to: CanvasPosition) => {
    const half = round(getHalfWidth(point, width))
    return `A${half} ${half} 0 0 0 ${round(to.x)} ${round(to.y)}`
  }
  return [
    `M${round(start.x)} ${round(start.y)}`,
    getCurve(left),
    cap(last, turn),
    getCurve(back),
    cap(first, start),
    "Z",
  ].join("")
}

type CanvasStrokeDrawing = {
  path: string
  /** A shape to fill, for a stroke of changing width; else a line to stroke. */
  isFilled: boolean
}

function hasPressure(points: readonly CanvasStrokePoint[]) {
  return points.some(({ pressure }) => pressure !== undefined)
}

/** A stroke as it's drawn, with round ends. A single point is a dot. */
function getStrokeDrawing(
  points: readonly CanvasStrokePoint[],
  width: number
): CanvasStrokeDrawing {
  const [first] = points
  if (!first) return { path: "", isFilled: false }
  const start = `M${round(first.x)} ${round(first.y)}`
  // A line this short is all round end.
  if (points.length === 1) return { path: `${start}h0.01`, isFilled: false }
  if (hasPressure(points))
    return { path: getPressedPath(points, width), isFilled: true }
  return { path: `${start}${getCurve(points)}`, isFilled: false }
}

/** The box a stroke covers, its width included. */
function getStrokeBounds(
  points: readonly CanvasStrokePoint[],
  width = 0
): CanvasRect {
  if (points.length === 0) return { x: 0, y: 0, width: 0, height: 0 }
  const scale = hasPressure(points) ? 1.6 : 1
  const reach = (width * scale) / 2
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const { x, y } of points) {
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x)
    bottom = Math.max(bottom, y)
  }
  return {
    x: left - reach,
    y: top - reach,
    width: right - left + reach * 2,
    height: bottom - top + reach * 2,
  }
}

/** How far a point is from a stroke's middle line, for picking and erasing it. */
function getStrokeDistance(
  points: readonly CanvasPosition[],
  point: CanvasPosition
): number {
  const [first] = points
  if (!first) return Infinity
  let nearest = getDistance(first, point)
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1]
    const to = points[index]
    if (from && to)
      nearest = Math.min(nearest, getSegmentDistance(point, from, to))
  }
  return nearest
}

export {
  getStrokeBounds,
  getStrokeDistance,
  getStrokeDrawing,
  simplifyStroke,
  type CanvasStrokeDrawing,
}
