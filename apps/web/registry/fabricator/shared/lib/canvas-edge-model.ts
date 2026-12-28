// How an edge is drawn: which sides it joins, its path, what its ends show
// and where its words sit. The website, React Native and the exports all draw
// what this returns, so a line is the same line everywhere. The functions
// that run while something moves are worklets.

import {
  type CanvasEdgeShape,
  type CanvasPoint,
  type CanvasSide,
  getCanvasEdgePath,
} from "./canvas-geometry"
import {
  type CanvasEdge,
  type CanvasEdgeLine,
  type CanvasEdgeMarker,
} from "./canvas-model"
import {
  type CanvasPolygon,
  getOutlineAnchor,
  getOutlineCrossing,
} from "./canvas-outline"
import {
  type CanvasRouteEnd,
  findRoute,
  getDistanceToRun,
  getRouteMiddle,
  getRoutePath,
  ROUTE_STUB,
} from "./canvas-routing"

type Box = { x: number; y: number; width: number; height: number }

/** What an edge joins at one end, in canvas units. */
type CanvasEdgeAnchor = {
  box: Box
  /** The handle it plugs into; unset where the line finds its own place. */
  handle?: (CanvasPoint & { side: CanvasSide }) | null
  /** The shape it attaches to, for a node whose whole edge takes lines. */
  polygon?: CanvasPolygon | null
  /** Where in its box lines aim, when it isn't the middle. */
  center?: CanvasPoint
  /** One side of the shape someone picked; the line slides along it. */
  side?: CanvasSide | null
  /** The line may use the opposite side of the box from its handle's. */
  isTwoSided?: boolean
}

type CanvasEdgeTip = CanvasPoint & {
  /** The way the line runs from here, as a unit vector. */
  dx: number
  dy: number
}

type CanvasEdgeDrawing = {
  path: string
  start: CanvasEdgeTip
  end: CanvasEdgeTip
  /** The places of the label and of the words beside each end. */
  label: CanvasPoint
  startLabel: CanvasPoint
  endLabel: CanvasPoint
  /** Its bends from source to target; empty for a curve nobody has bent. */
  points: CanvasPoint[]
  /** The ends as the router took them, for dragging a run. */
  ends: { source: CanvasRouteEnd; target: CanvasRouteEnd }
}

type CanvasEdgeDrawingOptions = {
  type?: string
  waypoints?: readonly CanvasPoint[]
  startMarker?: CanvasEdgeMarker
  endMarker?: CanvasEdgeMarker
  /** What an orthogonal edge goes round. */
  obstacles?: readonly Box[]
  /** Its place among edges between the same two nodes: 0, or ±0.5, ±1… */
  lane?: number
  /** Skips the search for a way round, while a frame has no time for it. */
  isQuick?: boolean
}

/** How far a line's end stops from a handle, so it meets the dot's edge. */
const PORT_GAP = 5
/** How far a curve runs straight out of a node before it bends. */
const CURVE_LEAD = 8
/** Room between two lines that join the same nodes, in canvas units. */
const LANE_GAP = 22
/** How far a line back to its own node swings out. */
const LOOP_REACH = 72
/** Straight room a crow's foot needs before the first bend. */
const FOOT_STUB = 34
const CORNER_RADIUS = 8

const EDGE_WIDTHS: Record<NonNullable<CanvasEdgeLine["width"]>, number> = {
  thin: 1,
  medium: 1.5,
  thick: 2.5,
}

/** The line's width in canvas units. */
function getEdgeWidth(line: CanvasEdgeLine | undefined) {
  return EDGE_WIDTHS[line?.width ?? "medium"]
}

/** The line's dashes as an SVG `stroke-dasharray`; undefined when solid. */
function getEdgeDashes(line: CanvasEdgeLine | undefined) {
  const width = getEdgeWidth(line)
  if (line?.dash === "dashed") return `${width * 4} ${width * 3}`
  if (line?.dash === "dotted") return `0.1 ${width * 2.6}`
  return undefined
}

/** What each end shows; the older `marker` is the target end's. */
function getEdgeMarkers(edge: Pick<CanvasEdge, "marker" | "markers">): {
  start: CanvasEdgeMarker
  end: CanvasEdgeMarker
} {
  return {
    start: edge.markers?.start ?? "none",
    end: edge.markers?.end ?? edge.marker ?? "none",
  }
}

/** The words at each place; the older `label` is the middle's. */
function getEdgeLabels(edge: Pick<CanvasEdge, "label" | "labels">): {
  start: string
  middle: string
  end: string
} {
  return {
    start: edge.labels?.start ?? "",
    middle: edge.labels?.middle ?? edge.label ?? "",
    end: edge.labels?.end ?? "",
  }
}

function getSideVector(side: CanvasSide): CanvasPoint {
  "worklet"
  if (side === "left") return { x: -1, y: 0 }
  if (side === "right") return { x: 1, y: 0 }
  return side === "top" ? { x: 0, y: -1 } : { x: 0, y: 1 }
}

function getMiddle(box: Box): CanvasPoint {
  "worklet"
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Where a line to a node aims when no handle takes it. */
function getAim({ box, center }: CanvasEdgeAnchor): CanvasPoint {
  "worklet"
  return center ? { x: box.x + center.x, y: box.y + center.y } : getMiddle(box)
}

/** The sides of a box that look toward another, the wider gap first. */
function getFacingSides(own: Box, other: Box): CanvasSide[] {
  "worklet"
  const a = getMiddle(own)
  const b = getMiddle(other)
  const across: CanvasSide = b.x >= a.x ? "right" : "left"
  const down: CanvasSide = b.y >= a.y ? "bottom" : "top"
  const gapX = Math.max(
    other.x - own.x - own.width,
    own.x - other.x - other.width
  )
  const gapY = Math.max(
    other.y - own.y - own.height,
    own.y - other.y - other.height
  )
  return gapX >= gapY ? [across, down] : [down, across]
}

function isAcross(side: CanvasSide) {
  "worklet"
  return side === "left" || side === "right"
}

function isOpposite(a: CanvasSide, b: CanvasSide) {
  "worklet"
  return (
    (a === "left" && b === "right") ||
    (a === "right" && b === "left") ||
    (a === "top" && b === "bottom") ||
    (a === "bottom" && b === "top")
  )
}

/** The part of a side a line may slide along, clear of round corners. */
function getSlide(box: Box, side: CanvasSide): [number, number] {
  "worklet"
  const start = isAcross(side) ? box.y : box.x
  const length = isAcross(side) ? box.height : box.width
  const margin = Math.min(12, length / 4)
  return [start + margin, start + length - margin]
}

function clamp(value: number, low: number, high: number) {
  "worklet"
  return Math.max(low, Math.min(high, value))
}

/**
 * The places two ends take on their sides. Ends that can slide line up when
 * their nodes overlap that way, so shapes side by side join in one straight
 * run instead of a small step.
 */
function getEndPoints(
  source: CanvasEdgeAnchor,
  target: CanvasEdgeAnchor,
  sourceSide: CanvasSide,
  targetSide: CanvasSide,
  lane: number
): [CanvasRouteEnd, CanvasRouteEnd] {
  "worklet"
  const along = (box: Box, side: CanvasSide, level: number) =>
    isAcross(side)
      ? (level - box.y) / (box.height || 1)
      : (level - box.x) / (box.width || 1)
  const middleOf = (anchor: CanvasEdgeAnchor, side: CanvasSide) => {
    const point = anchor.handle ?? getAim(anchor)
    return isAcross(side) ? point.y : point.x
  }
  const sourceRange = getSlide(source.box, sourceSide)
  const targetRange = getSlide(target.box, targetSide)
  let sourceLevel = middleOf(source, sourceSide)
  let targetLevel = middleOf(target, targetSide)
  if (isOpposite(sourceSide, targetSide)) {
    const low = Math.max(
      source.handle ? sourceLevel : sourceRange[0],
      target.handle ? targetLevel : targetRange[0]
    )
    const high = Math.min(
      source.handle ? sourceLevel : sourceRange[1],
      target.handle ? targetLevel : targetRange[1]
    )
    if (low <= high) {
      // Through the middle of the smaller of the two when it can be.
      const sourceLength = sourceRange[1] - sourceRange[0]
      const targetLength = targetRange[1] - targetRange[0]
      const wanted = source.handle
        ? sourceLevel
        : target.handle || targetLength < sourceLength
          ? targetLevel
          : sourceLevel
      const level = clamp(wanted, low, high)
      sourceLevel = level
      targetLevel = level
    }
  }
  const shift = lane * LANE_GAP
  const place = (
    anchor: CanvasEdgeAnchor,
    side: CanvasSide,
    level: number,
    range: [number, number]
  ): CanvasRouteEnd => {
    if (anchor.handle) {
      const { x, y } = anchor.handle
      return { x, y, side }
    }
    const at = clamp(level + shift, range[0], range[1])
    return {
      ...getOutlineAnchor(
        anchor.polygon,
        anchor.box,
        side,
        along(anchor.box, side, at)
      ),
      side,
    }
  }
  return [
    place(source, sourceSide, sourceLevel, sourceRange),
    place(target, targetSide, targetLevel, targetRange),
  ]
}

function needsFoot(marker: CanvasEdgeMarker) {
  "worklet"
  return (
    marker === "one" ||
    marker === "many" ||
    marker === "zero-or-one" ||
    marker === "zero-or-many"
  )
}

/** How much of the line a solid marker covers at its end. */
function getMarkerTrim(marker: CanvasEdgeMarker) {
  "worklet"
  if (marker === "triangle") return 8
  if (marker === "diamond") return 12
  if (marker === "circle") return 4
  return 0
}

type CanvasMarkerPart = {
  path: string
  /** Filled with the line's colour, the page's, or not at all. */
  fill: "line" | "surface" | "none"
}

/** The drawing at a line's end: heads for flows, crow's feet for records. */
function getMarkerParts(
  marker: CanvasEdgeMarker,
  tip: CanvasEdgeTip
): CanvasMarkerPart[] {
  "worklet"
  if (marker === "none") return []
  const round = (value: number) => Math.round(value * 100) / 100
  const at = (along: number, aside: number) =>
    `${round(tip.x + tip.dx * along - tip.dy * aside)} ${round(tip.y + tip.dy * along + tip.dx * aside)}`
  const bar = (along: number) => `M${at(along, 6)}L${at(along, -6)}`
  const ring = (along: number, radius: number) =>
    `M${at(along - radius, 0)}A${radius} ${radius} 0 1 1 ${at(along + radius, 0)}A${radius} ${radius} 0 1 1 ${at(along - radius, 0)}Z`
  if (marker === "arrow")
    return [{ path: `M${at(7, 4)}L${at(0.8, 0)}L${at(7, -4)}`, fill: "none" }]
  if (marker === "triangle")
    return [{ path: `M${at(9, 5)}L${at(0.8, 0)}L${at(9, -5)}Z`, fill: "line" }]
  if (marker === "diamond")
    return [
      {
        path: `M${at(0.8, 0)}L${at(7, 4.5)}L${at(13.2, 0)}L${at(7, -4.5)}Z`,
        fill: "line",
      },
    ]
  if (marker === "circle") return [{ path: ring(4, 3.5), fill: "line" }]
  if (marker === "bar") return [{ path: bar(6), fill: "none" }]
  if (marker === "one") return [{ path: `${bar(7)}${bar(12)}`, fill: "none" }]
  const foot = `M${at(0, 7)}L${at(12, 0)}L${at(0, -7)}`
  if (marker === "many") return [{ path: `${foot}${bar(16)}`, fill: "none" }]
  if (marker === "zero-or-one")
    return [
      { path: bar(7), fill: "none" },
      { path: ring(15, 4), fill: "surface" },
    ]
  return [
    { path: foot, fill: "none" },
    { path: ring(16, 4), fill: "surface" },
  ]
}

/** A smooth curve through a line's waypoints. */
function getCurveThrough(points: readonly CanvasPoint[]) {
  "worklet"
  const round = (value: number) => Math.round(value * 10) / 10
  const first = points[0]
  if (!first) return ""
  let path = `M${round(first.x)} ${round(first.y)}`
  for (let index = 1; index < points.length; index += 1) {
    const before = points[index - 2] ?? points[index - 1]
    const from = points[index - 1]
    const to = points[index]
    const after = points[index + 1] ?? to
    if (!before || !from || !to || !after) continue
    path += `C${round(from.x + (to.x - before.x) / 6)} ${round(from.y + (to.y - before.y) / 6)} ${round(to.x - (after.x - from.x) / 6)} ${round(to.y - (after.y - from.y) / 6)} ${round(to.x)} ${round(to.y)}`
  }
  return path
}

function getUnit(from: CanvasPoint, to: CanvasPoint, side: CanvasSide) {
  "worklet"
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  if (length < 0.01) return getSideVector(side)
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
}

function getTip(point: CanvasPoint, direction: CanvasPoint, gap: number) {
  "worklet"
  return {
    x: point.x + direction.x * gap,
    y: point.y + direction.y * gap,
    dx: direction.x,
    dy: direction.y,
  }
}

/** Where a curve starts: `lead` out from the node, or where its end is if that's further. */
function getLead(
  anchor: CanvasPoint,
  end: CanvasPoint,
  side: CanvasSide,
  lead: number
): CanvasPoint {
  "worklet"
  const away = getSideVector(side)
  const reach = (end.x - anchor.x) * away.x + (end.y - anchor.y) * away.y
  return reach >= lead
    ? end
    : { x: anchor.x + away.x * lead, y: anchor.y + away.y * lead }
}

/** Beside a line near its end, clear of what the end shows. */
function getTipLabel(tip: CanvasEdgeTip): CanvasPoint {
  "worklet"
  const isLevel = Math.abs(tip.dx) >= Math.abs(tip.dy)
  return isLevel
    ? { x: tip.x + tip.dx * 24, y: tip.y + tip.dy * 24 - 12 }
    : { x: tip.x + tip.dx * 20 + 16, y: tip.y + tip.dy * 20 }
}

function getSideOptions(
  own: CanvasEdgeAnchor,
  toward: Box,
  isLoop: boolean,
  isSource: boolean
): CanvasSide[] {
  "worklet"
  if (own.handle) return [own.handle.side]
  if (own.side) return [own.side]
  if (isLoop) return [isSource ? "right" : "top"]
  return getFacingSides(own.box, toward)
}

/**
 * A handle a line may leave on either side, on the one nearer to where the
 * line goes. Boxes above one another both use the side where they line up
 * best, so the line runs down beside them.
 */
function turnHandle(anchor: CanvasEdgeAnchor, toward: Box): CanvasEdgeAnchor {
  "worklet"
  const { box, handle, isTwoSided } = anchor
  if (!handle || !isTwoSided || !isAcross(handle.side)) return anchor
  const right = box.x + box.width
  const otherRight = toward.x + toward.width
  const side: CanvasSide =
    toward.x >= right
      ? "right"
      : otherRight <= box.x
        ? "left"
        : Math.abs(right - otherRight) <= Math.abs(box.x - toward.x)
          ? "right"
          : "left"
  if (side === handle.side) return anchor
  return {
    ...anchor,
    handle: { x: box.x + right - handle.x, y: handle.y, side },
  }
}

/** A sidestep shorter than this is drawn as a line that leans. */
const LEAST_STEP = 4

function toShape(type: string | undefined): CanvasEdgeShape {
  "worklet"
  if (type === "smoothstep" || type === "step" || type === "straight")
    return type
  return type === "orthogonal" ? "smoothstep" : "bezier"
}

/** Whether a line is made of straight runs that a waypoint can hold. */
function isRoutedEdge(
  type: string | undefined,
  waypoints: readonly CanvasPoint[]
) {
  "worklet"
  return (
    type === "orthogonal" ||
    (waypoints.length > 0 && (type === "smoothstep" || type === "step"))
  )
}

/** Everything needed to draw one edge between two nodes. */
function getEdgeDrawing(
  sourceAnchor: CanvasEdgeAnchor,
  targetAnchor: CanvasEdgeAnchor,
  {
    type,
    waypoints = [],
    startMarker = "none",
    endMarker = "none",
    obstacles = [],
    lane = 0,
    isQuick = false,
  }: CanvasEdgeDrawingOptions = {}
): CanvasEdgeDrawing {
  "worklet"
  const firstPoint = waypoints[0]
  const lastPoint = waypoints[waypoints.length - 1]
  const sourceView = firstPoint
    ? { x: firstPoint.x, y: firstPoint.y, width: 0, height: 0 }
    : targetAnchor.box
  const targetView = lastPoint
    ? { x: lastPoint.x, y: lastPoint.y, width: 0, height: 0 }
    : sourceAnchor.box
  const source = turnHandle(sourceAnchor, sourceView)
  const target = turnHandle(targetAnchor, targetView)
  const isLoop =
    waypoints.length === 0 &&
    source.box.x === target.box.x &&
    source.box.y === target.box.y &&
    source.box.width === target.box.width &&
    source.box.height === target.box.height
  const sourceSides = getSideOptions(source, sourceView, isLoop, true)
  const targetSides = getSideOptions(target, targetView, isLoop, false)
  const shape = toShape(type)
  const isRouted = isRoutedEdge(type, waypoints)
  // A handle that lines leave on either side shows no dot to stop at.
  const startGap = source.handle && !source.isTwoSided ? PORT_GAP : 0
  const endGap = target.handle && !target.isTwoSided ? PORT_GAP : 0
  const startRoom = needsFoot(startMarker) ? FOOT_STUB : ROUTE_STUB
  const endRoom = needsFoot(endMarker) ? FOOT_STUB : ROUTE_STUB

  const finish = (
    ends: [CanvasRouteEnd, CanvasRouteEnd],
    startDirection: CanvasPoint,
    endDirection: CanvasPoint,
    draw: (
      from: CanvasPoint,
      to: CanvasPoint
    ) => { path: string; label: CanvasPoint; points: CanvasPoint[] }
  ): CanvasEdgeDrawing => {
    const start = getTip(
      ends[0],
      startDirection,
      startMarker === "none" ? 0 : startGap
    )
    const end = getTip(ends[1], endDirection, endMarker === "none" ? 0 : endGap)
    const startTrim = getMarkerTrim(startMarker)
    const endTrim = getMarkerTrim(endMarker)
    const { path, label, points } = draw(
      {
        x: start.x + start.dx * startTrim,
        y: start.y + start.dy * startTrim,
      },
      { x: end.x + end.dx * endTrim, y: end.y + end.dy * endTrim }
    )
    return {
      path,
      start,
      end,
      label,
      startLabel: getTipLabel(start),
      endLabel: getTipLabel(end),
      points,
      ends: { source: ends[0], target: ends[1] },
    }
  }

  if (shape === "straight") {
    const [sourceSide = "right"] = sourceSides
    const [targetSide = "left"] = targetSides
    const pinned = getEndPoints(source, target, sourceSide, targetSide, 0)
    const sourceAim = firstPoint ?? target.handle ?? getAim(target)
    const targetAim = lastPoint ?? source.handle ?? getAim(source)
    const isFree = !isLoop
    const from =
      source.handle || source.side || !isFree
        ? pinned[0]
        : {
            ...getOutlineCrossing(
              source.polygon,
              source.box,
              sourceAim,
              source.center
            ),
            side: sourceSide,
          }
    const to =
      target.handle || target.side || !isFree
        ? pinned[1]
        : {
            ...getOutlineCrossing(
              target.polygon,
              target.box,
              targetAim,
              target.center
            ),
            side: targetSide,
          }
    // Lines between the same two nodes sit beside each other.
    if (lane !== 0) {
      const aside = getUnit(from, to, sourceSide)
      const shift = lane * LANE_GAP
      if (!source.handle) {
        from.x -= aside.y * shift
        from.y += aside.x * shift
      }
      if (!target.handle) {
        to.x -= aside.y * shift
        to.y += aside.x * shift
      }
    }
    return finish(
      [from, to],
      getUnit(from, firstPoint ?? to, sourceSide),
      getUnit(to, lastPoint ?? from, targetSide),
      (a, b) => {
        const points = [a, ...waypoints, b]
        return {
          path: getRoutePath(points, 0),
          label: getRouteMiddle(points),
          points: [from, ...waypoints, to],
        }
      }
    )
  }

  if (isRouted) {
    // Each pair of sides, the one that could be cheapest first, until what's
    // left can't beat the best found.
    const pairs = sourceSides.flatMap((sourceSide) =>
      targetSides.map((targetSide) => {
        const ends = getEndPoints(source, target, sourceSide, targetSide, lane)
        const from = getSideVector(sourceSide)
        const into = getSideVector(targetSide)
        const dx = ends[1].x - ends[0].x
        const dy = ends[1].y - ends[0].y
        const isFacing =
          isOpposite(sourceSide, targetSide) && from.x * dx + from.y * dy > 0
        const isInLine = isFacing && Math.abs(from.x * dy - from.y * dx) < 0.6
        const isCorner =
          from.x * into.x + from.y * into.y === 0 &&
          from.x * dx + from.y * dy > 0 &&
          into.x * dx + into.y * dy < 0
        const bends = isInLine ? 0 : isCorner ? 1 : 2
        return { ends, least: Math.abs(dx) + Math.abs(dy) + bends * 34 }
      })
    )
    pairs.sort((a, b) => a.least - b.least)
    let best: {
      ends: [CanvasRouteEnd, CanvasRouteEnd]
      points: CanvasPoint[]
    } | null = null
    let bestCost = Infinity
    for (const { ends, least } of pairs) {
      if (least >= bestCost) break
      const [from, to] = ends
      const route = findRoute(
        { ...from, stub: startRoom },
        { ...to, stub: endRoom },
        {
          obstacles: isQuick ? [] : type === "orthogonal" ? obstacles : [],
          waypoints,
          shift: lane * LANE_GAP,
        }
      )
      if (route.cost >= bestCost) continue
      bestCost = route.cost
      best = { ends, points: route.points }
      if (isQuick) break
    }
    if (best) {
      const { ends, points } = best
      return finish(
        ends,
        getSideVector(ends[0].side),
        getSideVector(ends[1].side),
        (a, b) => {
          // Ends a hair out of line: a kink that small looks like a mistake.
          const isKink =
            waypoints.length === 0 &&
            points.every(
              (point) => getDistanceToRun(point, a, b).distance < LEAST_STEP
            )
          const drawn = isKink ? [a, b] : [a, ...points.slice(1, -1), b]
          return {
            path: getRoutePath(drawn, type === "step" ? 0 : CORNER_RADIUS),
            label: getRouteMiddle(points),
            points,
          }
        }
      )
    }
  }

  const [sourceSide = "bottom"] = sourceSides
  // A curve reads best between sides that face each other.
  const facing: CanvasSide =
    sourceSide === "left"
      ? "right"
      : sourceSide === "right"
        ? "left"
        : sourceSide === "top"
          ? "bottom"
          : "top"
  const targetSide =
    targetSides.length > 1 && targetSides.includes(facing) && !isLoop
      ? facing
      : (targetSides[0] ?? "top")
  const ends = getEndPoints(source, target, sourceSide, targetSide, lane)
  if (waypoints.length > 0) {
    return finish(
      ends,
      getUnit(ends[0], firstPoint ?? ends[1], sourceSide),
      getUnit(ends[1], lastPoint ?? ends[0], targetSide),
      (a, b) => {
        const points = [a, ...waypoints, b]
        return {
          path: getCurveThrough(points),
          label: getRouteMiddle(points),
          points: [ends[0], ...waypoints, ends[1]],
        }
      }
    )
  }
  return finish(
    ends,
    getSideVector(sourceSide),
    getSideVector(targetSide),
    (a, b) => {
      // A curve leaves straight for a step, so it clears the node's edge even
      // when the other node is right above or below.
      const lead = shape === "bezier" ? CURVE_LEAD : 0
      if (isLoop && shape === "bezier") {
        // Out of one side and round the corner, far enough to be a loop with
        // room for its words.
        const reach = LOOP_REACH + Math.min(source.box.width, 400) * 0.15
        const out = getSideVector(sourceSide)
        const back = getSideVector(targetSide)
        const c1 = { x: a.x + out.x * reach, y: a.y + out.y * reach }
        const c2 = { x: b.x + back.x * reach, y: b.y + back.y * reach }
        return {
          path: `M${a.x},${a.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${b.x},${b.y}`,
          label: {
            x: (a.x + 3 * c1.x + 3 * c2.x + b.x) / 8,
            y: (a.y + 3 * c1.y + 3 * c2.y + b.y) / 8,
          },
          points: [],
        }
      }
      const from = getLead(ends[0], a, sourceSide, lead)
      const to = getLead(ends[1], b, targetSide, lead)
      const { path, labelX, labelY } = getCanvasEdgePath(shape, {
        sourceX: from.x,
        sourceY: from.y,
        sourceSide,
        targetX: to.x,
        targetY: to.y,
        targetSide,
      })
      return {
        path:
          lead > 0 ? `M${a.x},${a.y} L${path.slice(1)} L${b.x},${b.y}` : path,
        label: { x: labelX, y: labelY },
        points: [],
      }
    }
  )
}

/**
 * Each edge's place among those between the same two nodes, for the ones that
 * have company: centred on 0, a step apart.
 */
function getEdgeLanes(edges: readonly CanvasEdge[]): Map<string, number> {
  const groups = new Map<string, string[]>()
  for (const edge of edges) {
    if (edge.hidden) continue
    const key = [edge.source, edge.target].sort().join("\u0000")
    const group = groups.get(key)
    if (group) group.push(edge.id)
    else groups.set(key, [edge.id])
  }
  const lanes = new Map<string, number>()
  for (const group of groups.values()) {
    if (group.length < 2) continue
    group.forEach((id, index) => lanes.set(id, index - (group.length - 1) / 2))
  }
  return lanes
}

/** The bends of edges carried along when both nodes they join have moved. */
function getMovedWaypoints(
  edges: readonly CanvasEdge[],
  movedIds: ReadonlySet<string>,
  delta: CanvasPoint
): { id: string; waypoints: CanvasPoint[] }[] {
  if (delta.x === 0 && delta.y === 0) return []
  return edges.flatMap(({ id, source, target, waypoints }) =>
    waypoints?.length && movedIds.has(source) && movedIds.has(target)
      ? [
          {
            id,
            waypoints: waypoints.map(({ x, y }) => ({
              x: x + delta.x,
              y: y + delta.y,
            })),
          },
        ]
      : []
  )
}

export {
  getEdgeDashes,
  getEdgeDrawing,
  getEdgeLabels,
  getEdgeLanes,
  getEdgeMarkers,
  getEdgeWidth,
  getFacingSides,
  getMarkerParts,
  getMovedWaypoints,
  isRoutedEdge,
  PORT_GAP,
  type CanvasEdgeAnchor,
  type CanvasEdgeDrawing,
  type CanvasEdgeDrawingOptions,
  type CanvasEdgeTip,
  type CanvasMarkerPart,
}
