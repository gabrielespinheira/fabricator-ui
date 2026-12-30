// A shape's edge on the Canvas. A kind of node gives one SVG path in its own
// box, and this turns it into what the rest needs: where a line attaches,
// whether a press hit the shape, and where a line to its middle crosses it.
//
// `getOutlinePolygon` reads the path once per size, in render. Everything
// that runs while something moves takes the polygon it made and is a
// worklet, so native calls it on the UI thread.

import { type CanvasPoint, type CanvasSide } from "./canvas-geometry"

type CanvasShapeOutline = {
  /** The path that fills and strokes the shape, with absolute commands. */
  path: string
  /** Lines drawn on the shape that aren't its edge, such as a cylinder's lid. */
  detail?: string
  /** What lines attach to and presses hit, when it isn't `path`. */
  hit?: string
  /** Where lines aim, when it isn't the middle of the box. */
  center?: CanvasPoint
}

/** Each closed part of an outline, as points in the shape's own box. */
type CanvasPolygon = CanvasPoint[][]

type Box = { x: number; y: number; width: number; height: number }

const COMMANDS = /([MLHVCQAZ])([^MLHVCQAZ]*)/gi
const NUMBERS = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi
const CURVE_STEPS = 12
const ARC_STEP = Math.PI / 36

class CanvasOutlineError extends Error {
  constructor(command: string) {
    super(
      `A Canvas outline can't use "${command}". Use absolute M, L, H, V, C, Q, A and Z.`
    )
    this.name = "CanvasOutlineError"
  }
}

function getArcPoints(
  from: CanvasPoint,
  [rx, ry, rotation, large, sweep, x, y]: readonly number[]
): CanvasPoint[] {
  "worklet"
  const to = { x: x ?? from.x, y: y ?? from.y }
  let radiusX = Math.abs(rx ?? 0)
  let radiusY = Math.abs(ry ?? 0)
  if (radiusX === 0 || radiusY === 0) return [to]
  // The SVG spec's end point to centre conversion (F.6.5).
  const angle = ((rotation ?? 0) * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const dx = (from.x - to.x) / 2
  const dy = (from.y - to.y) / 2
  const x1 = cos * dx + sin * dy
  const y1 = -sin * dx + cos * dy
  const scale =
    (x1 * x1) / (radiusX * radiusX) + (y1 * y1) / (radiusY * radiusY)
  if (scale > 1) {
    radiusX *= Math.sqrt(scale)
    radiusY *= Math.sqrt(scale)
  }
  const top =
    radiusX * radiusX * radiusY * radiusY -
    radiusX * radiusX * y1 * y1 -
    radiusY * radiusY * x1 * x1
  const bottom = radiusX * radiusX * y1 * y1 + radiusY * radiusY * x1 * x1
  const sign = Boolean(large) === Boolean(sweep) ? -1 : 1
  const factor = bottom === 0 ? 0 : sign * Math.sqrt(Math.max(0, top / bottom))
  const cx1 = (factor * radiusX * y1) / radiusY
  const cy1 = (-factor * radiusY * x1) / radiusX
  const cx = cos * cx1 - sin * cy1 + (from.x + to.x) / 2
  const cy = sin * cx1 + cos * cy1 + (from.y + to.y) / 2
  const start = Math.atan2((y1 - cy1) / radiusY, (x1 - cx1) / radiusX)
  const end = Math.atan2((-y1 - cy1) / radiusY, (-x1 - cx1) / radiusX)
  let turn = end - start
  if (sweep && turn < 0) turn += 2 * Math.PI
  if (!sweep && turn > 0) turn -= 2 * Math.PI
  const steps = Math.max(1, Math.ceil(Math.abs(turn) / ARC_STEP))
  const points: CanvasPoint[] = []
  for (let step = 1; step < steps; step += 1) {
    const at = start + (turn * step) / steps
    const px = radiusX * Math.cos(at)
    const py = radiusY * Math.sin(at)
    points.push({ x: cos * px - sin * py + cx, y: sin * px + cos * py + cy })
  }
  points.push(to)
  return points
}

function getCurvePoints(points: readonly CanvasPoint[]): CanvasPoint[] {
  "worklet"
  const result: CanvasPoint[] = []
  for (let step = 1; step <= CURVE_STEPS; step += 1) {
    const t = step / CURVE_STEPS
    // De Casteljau, for a quadratic or a cubic.
    let level = points
    while (level.length > 1) {
      const next: CanvasPoint[] = []
      level.forEach((point, index) => {
        const after = level[index + 1]
        if (!after) return
        next.push({
          x: point.x + (after.x - point.x) * t,
          y: point.y + (after.y - point.y) * t,
        })
      })
      level = next
    }
    const point = level[0]
    if (point) result.push(point)
  }
  return result
}

/** A part of a path: its points in order, and whether it comes back round. */
type CanvasPathPart = { points: CanvasPoint[]; isClosed: boolean }

/** A path's parts; curves become short straight runs. */
function getPathParts(
  path: string,
  onUnknown?: (command: string) => void
): CanvasPathPart[] {
  "worklet"
  const parts: CanvasPathPart[] = []
  let part: CanvasPoint[] = []
  let at: CanvasPoint = { x: 0, y: 0 }
  const go = (points: readonly CanvasPoint[]) => {
    part.push(...points)
    at = points[points.length - 1] ?? at
  }
  const close = (isClosed: boolean) => {
    if (part.length > 1) parts.push({ points: part, isClosed })
    part = []
  }
  for (const [, command = "", rest = ""] of path.matchAll(COMMANDS)) {
    const values = (rest.match(NUMBERS) ?? []).map((value) => Number(value))
    const pairs: CanvasPoint[] = []
    for (let index = 0; index + 1 < values.length; index += 2)
      pairs.push({ x: values[index] ?? 0, y: values[index + 1] ?? 0 })
    if (command === "M") {
      close(false)
      go(pairs)
    } else if (command === "L") {
      go(pairs)
    } else if (command === "H") {
      go(values.map((x) => ({ x, y: at.y })))
    } else if (command === "V") {
      go(values.map((y) => ({ x: at.x, y })))
    } else if (command === "C" || command === "Q") {
      const size = command === "C" ? 3 : 2
      for (let index = 0; index + size <= pairs.length; index += size)
        go(getCurvePoints([at, ...pairs.slice(index, index + size)]))
    } else if (command === "A") {
      for (let index = 0; index + 7 <= values.length; index += 7)
        go(getArcPoints(at, values.slice(index, index + 7)))
    } else if (command === "Z" || command === "z") {
      const first = part[0]
      close(true)
      if (first) at = first
    } else {
      onUnknown?.(command)
    }
  }
  close(false)
  return parts
}

/** The path's parts as polygons; curves become short straight runs. */
function getOutlinePolygon(path: string): CanvasPolygon {
  return getPathParts(path, (command) => {
    throw new CanvasOutlineError(command)
  }).map(({ points }) => points)
}

/** A plain box's outline, for a node that gives none. */
function getBoxPolygon(width: number, height: number): CanvasPolygon {
  "worklet"
  return [
    [
      { x: 0, y: 0 },
      { x: width, y: 0 },
      { x: width, y: height },
      { x: 0, y: height },
    ],
  ]
}

/**
 * Where a line meets one side of a shape, `along` of the way down or across
 * it: straight in from that side of the box until it touches the edge. In
 * canvas units, for a shape at `box`.
 */
function getOutlineAnchor(
  polygon: CanvasPolygon | null | undefined,
  box: Box,
  side: CanvasSide,
  along = 0.5
): CanvasPoint {
  "worklet"
  const isAcross = side === "left" || side === "right"
  const sign = side === "right" || side === "bottom" ? 1 : -1
  const level = isAcross ? box.height * along : box.width * along
  let best = sign === 1 ? -Infinity : Infinity
  if (polygon) {
    for (const part of polygon) {
      for (let index = 0; index < part.length; index += 1) {
        const a = part[index]
        const b = part[(index + 1) % part.length]
        if (!a || !b) continue
        const a1 = isAcross ? a.y : a.x
        const b1 = isAcross ? b.y : b.x
        if (Math.min(a1, b1) > level || Math.max(a1, b1) < level) continue
        const a2 = isAcross ? a.x : a.y
        const b2 = isAcross ? b.x : b.y
        const reach =
          a1 === b1
            ? sign === 1
              ? Math.max(a2, b2)
              : Math.min(a2, b2)
            : a2 + ((b2 - a2) * (level - a1)) / (b1 - a1)
        best = sign === 1 ? Math.max(best, reach) : Math.min(best, reach)
      }
    }
  }
  if (!Number.isFinite(best))
    best = sign === 1 ? (isAcross ? box.width : box.height) : 0
  return isAcross
    ? { x: box.x + best, y: box.y + level }
    : { x: box.x + level, y: box.y + best }
}

/** Where a straight line from `toward` to the shape's middle, or `center`, meets its edge. */
function getOutlineCrossing(
  polygon: CanvasPolygon | null | undefined,
  box: Box,
  toward: CanvasPoint,
  center?: CanvasPoint
): CanvasPoint {
  "worklet"
  const parts = polygon ?? getBoxPolygon(box.width, box.height)
  const middle = center ?? { x: box.width / 2, y: box.height / 2 }
  const dx = toward.x - box.x - middle.x
  const dy = toward.y - box.y - middle.y
  let best = 0
  for (const part of parts) {
    for (let index = 0; index < part.length; index += 1) {
      const a = part[index]
      const b = part[(index + 1) % part.length]
      if (!a || !b) continue
      const ex = b.x - a.x
      const ey = b.y - a.y
      const across = dx * ey - dy * ex
      if (across === 0) continue
      const t = ((a.x - middle.x) * ey - (a.y - middle.y) * ex) / across
      const u = ((a.x - middle.x) * dy - (a.y - middle.y) * dx) / across
      // The furthest crossing on the way out, so a shape in two parts is met
      // on its outside.
      if (t > best && t <= 1 && u >= 0 && u <= 1) best = t
    }
  }
  return {
    x: box.x + middle.x + dx * best,
    y: box.y + middle.y + dy * best,
  }
}

/** Whether a point, in canvas units, falls on the shape rather than beside it. */
function isInsideOutline(
  polygon: CanvasPolygon | null | undefined,
  box: Box,
  point: CanvasPoint
) {
  "worklet"
  const x = point.x - box.x
  const y = point.y - box.y
  if (x < 0 || y < 0 || x > box.width || y > box.height) return false
  if (!polygon) return true
  for (const part of polygon) {
    let isInside = false
    for (let index = 0; index < part.length; index += 1) {
      const a = part[index]
      const b = part[(index + 1) % part.length]
      if (!a || !b || a.y > y === b.y > y) continue
      if (x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x)
        isInside = !isInside
    }
    if (isInside) return true
  }
  return false
}

/** The path moved and written for another drawing, such as an exported SVG. */
function getPolygonPath(polygon: CanvasPolygon, x = 0, y = 0) {
  return polygon
    .map(
      (part) =>
        `${part
          .map(
            (point, index) =>
              `${index === 0 ? "M" : "L"}${round(point.x + x)} ${round(point.y + y)}`
          )
          .join("")}Z`
    )
    .join("")
}

function round(value: number) {
  return Math.round(value * 100) / 100
}

export {
  CanvasOutlineError,
  getBoxPolygon,
  getOutlineAnchor,
  getOutlineCrossing,
  getOutlinePolygon,
  getPathParts,
  getPolygonPath,
  isInsideOutline,
  type CanvasPathPart,
  type CanvasShapeOutline,
  type CanvasPolygon,
}
