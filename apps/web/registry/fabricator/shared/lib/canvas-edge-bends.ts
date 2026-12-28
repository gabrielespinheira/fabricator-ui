// Bending a line by hand: where a person can take hold of it, and the points
// it passes through once they've dragged. A line made of straight runs is
// bent by moving a run; a curve or a straight line by pulling it to a point.

import { type CanvasEdgeDrawing, isRoutedEdge } from "./canvas-edge-model"
import { type CanvasPoint } from "./canvas-geometry"
import {
  type CanvasRouteRun,
  getDistanceToRun,
  getDraggedWaypoints,
  getRouteRuns,
} from "./canvas-routing"

type CanvasEdgeBend = CanvasPoint & {
  key: string
  /** The way it drags: across a straight run, or anywhere. */
  axis: "x" | "y" | "both"
  /** A bend someone made; else a place that becomes one when dragged. */
  isSet: boolean
}

type CanvasBentLine = {
  type: string | undefined
  drawing: Pick<CanvasEdgeDrawing, "points" | "label" | "ends">
  waypoints: readonly CanvasPoint[]
}

/** A shorter run has no room for a grip of its own. */
const LEAST_RUN = 24
/** A shorter line has the grips at its ends and nothing between them. */
const LEAST_LINE = 72

function toTenth(value: number) {
  "worklet"
  return Math.round(value * 10) / 10
}

/** The runs to take hold of: the inner ones, or all of a line with no others. */
function getRuns(points: readonly CanvasPoint[]): CanvasRouteRun[] {
  "worklet"
  const inner = getRouteRuns(points)
  if (inner.length > 0) return inner
  const runs: CanvasRouteRun[] = []
  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index]
    const b = points[index + 1]
    if (!a || !b) continue
    runs.push({
      index,
      orientation:
        Math.abs(a.y - b.y) <= Math.abs(a.x - b.x) ? "horizontal" : "vertical",
      middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    })
  }
  return runs
}

function isOnRun(
  point: CanvasPoint,
  points: readonly CanvasPoint[],
  run: CanvasRouteRun
) {
  "worklet"
  const a = points[run.index]
  const b = points[run.index + 1]
  return Boolean(a && b) && getDistanceToRun(point, a!, b!).distance <= 1
}

/** Halfway along the piece of a line between two of its points. */
function getPieceMiddle(
  points: readonly CanvasPoint[],
  index: number,
  isStraight: boolean
): CanvasPoint {
  "worklet"
  const a = points[index] ?? { x: 0, y: 0 }
  const b = points[index + 1] ?? a
  if (isStraight) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  // The curve `getEdgeDrawing` draws through the points, at its halfway mark.
  const before = points[index - 1] ?? a
  const after = points[index + 2] ?? b
  const middle = (axis: "x" | "y") =>
    (a[axis] + b[axis]) / 2 +
    (b[axis] - before[axis] - after[axis] + a[axis]) / 16
  return { x: middle("x"), y: middle("y") }
}

/** The places on a line a person can drag to bend it. */
function getEdgeBends({
  type,
  drawing,
  waypoints,
}: CanvasBentLine): CanvasEdgeBend[] {
  "worklet"
  const { source, target } = drawing.ends
  if (
    waypoints.length === 0 &&
    Math.hypot(target.x - source.x, target.y - source.y) < LEAST_LINE &&
    drawing.points.length <= 2
  )
    return []
  if (isRoutedEdge(type, waypoints)) {
    const { points } = drawing
    return getRuns(points).flatMap((run) => {
      const a = points[run.index]
      const b = points[run.index + 1]
      const isSet = waypoints.some((point) => isOnRun(point, points, run))
      if (!a || !b) return []
      if (!isSet && Math.hypot(b.x - a.x, b.y - a.y) < LEAST_RUN) return []
      return [
        {
          ...run.middle,
          key: `run-${run.index}`,
          axis:
            run.orientation === "horizontal" ? ("y" as const) : ("x" as const),
          isSet,
        },
      ]
    })
  }
  if (waypoints.length === 0)
    return [{ ...drawing.label, key: "gap-0", axis: "both", isSet: false }]
  const points = [drawing.ends.source, ...waypoints, drawing.ends.target]
  const bends: CanvasEdgeBend[] = []
  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index]
    const b = points[index + 1]
    if (!a || !b) continue
    if (Math.hypot(b.x - a.x, b.y - a.y) >= 2 * LEAST_RUN)
      bends.push({
        ...getPieceMiddle(points, index, type === "straight"),
        key: `gap-${index}`,
        axis: "both",
        isSet: false,
      })
    if (index < waypoints.length)
      bends.push({
        x: b.x,
        y: b.y,
        key: `point-${index}`,
        axis: "both",
        isSet: true,
      })
  }
  return bends
}

function getPlace(bend: CanvasEdgeBend) {
  "worklet"
  const [kind = "", index = "0"] = bend.key.split("-")
  return { kind, index: Number(index) }
}

/** The points a line passes through once a bend is dragged by `delta`. */
function getBentWaypoints(
  { drawing, waypoints }: CanvasBentLine,
  bend: CanvasEdgeBend,
  delta: CanvasPoint
): CanvasPoint[] {
  "worklet"
  const { kind, index } = getPlace(bend)
  if (kind === "run") {
    const run = getRuns(drawing.points).find((one) => one.index === index)
    return run
      ? getDraggedWaypoints(drawing.points, waypoints, run, delta)
      : [...waypoints]
  }
  const moved = { x: toTenth(bend.x + delta.x), y: toTenth(bend.y + delta.y) }
  return kind === "point"
    ? waypoints.map((point, other) => (other === index ? moved : point))
    : [...waypoints.slice(0, index), moved, ...waypoints.slice(index)]
}

/** A line's points without the ones that make a bend. */
function getUnbentWaypoints(
  { drawing, waypoints }: CanvasBentLine,
  bend: CanvasEdgeBend
): CanvasPoint[] {
  "worklet"
  const { kind, index } = getPlace(bend)
  if (kind === "gap") return [...waypoints]
  if (kind === "point") return waypoints.filter((_, other) => other !== index)
  const run = getRuns(drawing.points).find((one) => one.index === index)
  return run
    ? waypoints.filter((point) => !isOnRun(point, drawing.points, run))
    : [...waypoints]
}

export {
  getBentWaypoints,
  getEdgeBends,
  getUnbentWaypoints,
  type CanvasBentLine,
  type CanvasEdgeBend,
}
