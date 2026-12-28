// Snapping while a node moves: to the grid, and to the edges and centres of
// the nodes around it, with the guide lines that show what it snapped to.
// Native calls these from the drag worklet.

import { type CanvasPosition, type CanvasRect } from "./canvas-model"

type CanvasGuide = {
  orientation: "vertical" | "horizontal"
  /** x for a vertical line, y for a horizontal one, on the canvas. */
  position: number
  /** Where the line starts and ends along its length. */
  from: number
  to: number
}

type CanvasSnap = {
  position: CanvasPosition
  guides: CanvasGuide[]
}

function snapToGrid(position: CanvasPosition, grid: number): CanvasPosition {
  "worklet"
  if (grid <= 0) return position
  return {
    x: Math.round(position.x / grid) * grid,
    y: Math.round(position.y / grid) * grid,
  }
}

type AxisMatch = { delta: number; line: number; other: CanvasRect }

function getAxisLines(rect: CanvasRect, axis: "x" | "y") {
  "worklet"
  const start = axis === "x" ? rect.x : rect.y
  const length = axis === "x" ? rect.width : rect.height
  return [start, start + length / 2, start + length]
}

function findAxisMatch(
  moving: CanvasRect,
  others: readonly CanvasRect[],
  axis: "x" | "y",
  threshold: number
): AxisMatch | null {
  "worklet"
  let best: AxisMatch | null = null
  const movingLines = getAxisLines(moving, axis)
  for (const other of others) {
    const otherLines = getAxisLines(other, axis)
    for (const line of movingLines) {
      for (const target of otherLines) {
        const delta = target - line
        if (Math.abs(delta) > threshold) continue
        if (!best || Math.abs(delta) < Math.abs(best.delta)) {
          best = { delta, line: target, other }
        }
      }
    }
  }
  return best
}

type GuideCoordinate = { line: number; order: number; other: CanvasRect }

function indexCanvasGuides(rects: readonly CanvasRect[]) {
  "worklet"
  function coordinates(axis: "x" | "y") {
    const first = new Map<number, GuideCoordinate>()
    rects.forEach((rect, index) => {
      getAxisLines(rect, axis).forEach((line, side) => {
        if (!first.has(line))
          first.set(line, { line, order: index * 3 + side, other: rect })
      })
    })
    return [...first.values()].sort((a, b) => a.line - b.line)
  }
  return { x: coordinates("x"), y: coordinates("y") }
}

function findIndexedMatch(
  moving: CanvasRect,
  coordinates: GuideCoordinate[],
  axis: "x" | "y",
  threshold: number
) {
  "worklet"
  let best: AxisMatch | null = null
  let bestRank = Infinity
  const lines = getAxisLines(moving, axis)
  for (const [side, line] of lines.entries()) {
    let low = 0,
      high = coordinates.length
    while (low < high) {
      const middle = Math.floor((low + high) / 2)
      if ((coordinates[middle]?.line ?? Infinity) < line) low = middle + 1
      else high = middle
    }
    for (const position of [low - 1, low]) {
      const candidate = coordinates[position]
      if (!candidate) continue
      const delta = candidate.line - line
      const distance = Math.abs(delta)
      // Exhaustive search visits the other node, moving side, then target side.
      const rank =
        Math.floor(candidate.order / 3) * 9 + side * 3 + (candidate.order % 3)
      if (
        distance <= threshold &&
        (!best ||
          distance < Math.abs(best.delta) ||
          (distance === Math.abs(best.delta) && rank < bestRank))
      ) {
        best = { delta, line: candidate.line, other: candidate.other }
        bestRank = rank
      }
    }
  }
  return best
}

/**
 * Where a moving rect lands: aligned to a neighbour's edge or centre within
 * `threshold` (canvas units) on each axis, else on the grid when one is set.
 * Only the nearest `others` matter, so pass the nodes in view.
 */
function getSnap(
  moving: CanvasRect,
  others: readonly CanvasRect[] | ReturnType<typeof indexCanvasGuides>,
  { threshold = 6, grid = 0 }: { threshold?: number; grid?: number } = {}
): CanvasSnap {
  "worklet"
  const gridded = grid > 0 ? snapToGrid(moving, grid) : moving
  const matchX =
    "x" in others
      ? findIndexedMatch(moving, others.x, "x", threshold)
      : findAxisMatch(moving, others, "x", threshold)
  const matchY =
    "y" in others
      ? findIndexedMatch(moving, others.y, "y", threshold)
      : findAxisMatch(moving, others, "y", threshold)
  const position = {
    x: matchX ? moving.x + matchX.delta : gridded.x,
    y: matchY ? moving.y + matchY.delta : gridded.y,
  }
  const guides: CanvasGuide[] = []
  if (matchX) {
    const top = Math.min(position.y, matchX.other.y)
    const bottom = Math.max(
      position.y + moving.height,
      matchX.other.y + matchX.other.height
    )
    guides.push({
      orientation: "vertical",
      position: matchX.line,
      from: top,
      to: bottom,
    })
  }
  if (matchY) {
    const left = Math.min(position.x, matchY.other.x)
    const right = Math.max(
      position.x + moving.width,
      matchY.other.x + matchY.other.width
    )
    guides.push({
      orientation: "horizontal",
      position: matchY.line,
      from: left,
      to: right,
    })
  }
  return { position, guides }
}

/**
 * How far nodes dragged together shift so the box around them lines up: each
 * keeps its place in the box. Without `others` only the grid counts, and
 * without either nothing shifts.
 */
function getDragSnap(
  moving: readonly CanvasRect[],
  others: readonly CanvasRect[] | ReturnType<typeof indexCanvasGuides>,
  options: { threshold?: number; grid?: number } = {}
): { shift: CanvasPosition; guides: CanvasGuide[] } {
  "worklet"
  const first = moving[0]
  if (!first) return { shift: { x: 0, y: 0 }, guides: [] }
  let left = first.x
  let top = first.y
  let right = first.x + first.width
  let bottom = first.y + first.height
  for (const rect of moving) {
    left = Math.min(left, rect.x)
    top = Math.min(top, rect.y)
    right = Math.max(right, rect.x + rect.width)
    bottom = Math.max(bottom, rect.y + rect.height)
  }
  const snap = getSnap(
    { x: left, y: top, width: right - left, height: bottom - top },
    others,
    options
  )
  return {
    shift: { x: snap.position.x - left, y: snap.position.y - top },
    guides: snap.guides,
  }
}

/** A node being dragged, and the group it can't leave, both on the canvas. */
type CanvasDragBox = CanvasRect & { within?: CanvasRect }

/**
 * How far a drag shifts from where the pointer has it: onto what it lines up
 * with, else onto a whole pixel so text stays sharp, and never out of a group
 * its nodes can't leave.
 */
function getDragShift(
  boxes: readonly CanvasDragBox[],
  others: readonly CanvasRect[] | ReturnType<typeof indexCanvasGuides>,
  options: { threshold?: number; grid?: number } = {}
): { shift: CanvasPosition; guides: CanvasGuide[] } {
  "worklet"
  const { shift, guides } = getDragSnap(boxes, others, options)
  let left = Infinity
  let top = Infinity
  for (const box of boxes) {
    left = Math.min(left, box.x)
    top = Math.min(top, box.y)
  }
  const isHeld = (orientation: CanvasGuide["orientation"]) =>
    guides.some((guide) => guide.orientation === orientation)
  const wanted: CanvasPosition = {
    x: isHeld("vertical") ? shift.x : Math.round(left + shift.x) - left,
    y: isHeld("horizontal") ? shift.y : Math.round(top + shift.y) - top,
  }
  let { x, y } = wanted
  for (const { within, ...box } of boxes) {
    if (!within) continue
    const right = within.x + within.width - box.width
    const bottom = within.y + within.height - box.height
    x = Math.max(within.x - box.x, Math.min(x, right - box.x))
    y = Math.max(within.y - box.y, Math.min(y, bottom - box.y))
  }
  return {
    shift: { x, y },
    // A line it was held back from isn't one it's on.
    guides: guides.filter(({ orientation }) =>
      orientation === "vertical" ? x === wanted.x : y === wanted.y
    ),
  }
}

export {
  getDragShift,
  getDragSnap,
  getSnap,
  indexCanvasGuides,
  snapToGrid,
  type CanvasDragBox,
  type CanvasGuide,
  type CanvasSnap,
}
