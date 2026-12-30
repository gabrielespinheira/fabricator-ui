// The hand-drawn look: a shape's edge and a line drawn again the way a hand
// would, twice over and never quite straight, and hatched insides. What it
// draws is worked out from a path and an id alone, so the same thing wobbles
// the same way on the web, in React Native and in an exported file, and again
// after it's moved, saved and opened.
//
// Shapes are drawn once per size and kept. Lines are worklets: React Native
// draws one again on the UI thread as its ends move.

import { type CanvasPoint } from "./canvas-geometry"
import { type CanvasLook, type CanvasLookShape } from "./canvas-look"
import { type CanvasData } from "./canvas-model"
import {
  type CanvasPathPart,
  type CanvasPolygon,
  type CanvasShapeOutline,
  getPathParts,
} from "./canvas-outline"

const SKETCH_FILLS = ["none", "hatch", "cross", "solid"] as const
const SKETCH_WIDTHS = { thin: 1.25, medium: 2, thick: 3.5 } as const

type SketchFill = (typeof SKETCH_FILLS)[number]
type SketchWidth = keyof typeof SKETCH_WIDTHS

function readSketchFill(value: unknown): SketchFill {
  return SKETCH_FILLS.find((fill) => fill === value) ?? "none"
}

function readSketchWidth(value: unknown): SketchWidth {
  return value === "thin" || value === "thick" ? value : "medium"
}

// MARK: Chance that repeats

/** A number from a node's or a line's id, the same one every time (FNV-1a). */
function getSeed(id: string) {
  "worklet"
  let seed = 0x811c9dc5
  for (let index = 0; index < id.length; index += 1)
    seed = Math.imul(seed ^ id.charCodeAt(index), 0x01000193)
  return seed >>> 0
}

/** Numbers from 0 to 1 that follow from the seed (mulberry32). */
function createChance(seed: number) {
  "worklet"
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

// MARK: A hand's line

type Run = { points: CanvasPoint[]; isStraight: boolean; isJoined: boolean }

/** A turn sharper than this lifts the pen: about 30 degrees. */
const CORNER = 0.52

function getLength(a: CanvasPoint, b: CanvasPoint) {
  "worklet"
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/**
 * How far a hand strays on a line of a length. A short line has no room to,
 * and a long one is drawn with an eye on its end.
 */
function getStray(length: number) {
  "worklet"
  const care = length < 200 ? 1 : length > 500 ? 0.45 : 1.367 - length / 545
  return Math.min(2.1, length / 13) * care
}

/** A part as the strokes a hand makes of it: straight sides and curves. */
function getRuns({ points, isClosed }: CanvasPathPart): Run[] {
  "worklet"
  const kept: CanvasPoint[] = []
  for (const point of points) {
    const last = kept[kept.length - 1]
    if (!last || getLength(last, point) > 0.05) kept.push(point)
  }
  const first = kept[0]
  const end = kept[kept.length - 1]
  if (!first || !end || kept.length < 2) return []
  if (isClosed && getLength(first, end) > 0.05) kept.push(first)
  const count = kept.length - 1
  const at = (index: number) =>
    kept[isClosed ? ((index % count) + count) % count : index]
  const sizes: number[] = []
  for (let index = 0; index < count; index += 1) {
    const a = kept[index]
    const b = kept[index + 1]
    sizes.push(a && b ? getLength(a, b) : 0)
  }
  /** Whether the path carries on smoothly through a point. */
  const isSmooth = (index: number) => {
    if (!isClosed && (index <= 0 || index >= count)) return false
    const before = at(index - 1)
    const here = at(index)
    const after = at(index + 1)
    if (!before || !here || !after) return false
    const turn =
      Math.atan2(after.y - here.y, after.x - here.x) -
      Math.atan2(here.y - before.y, here.x - before.x)
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < CORNER
  }
  const sizeAt = (index: number) => sizes[((index % count) + count) % count]
  /** A side among a curve's short steps: much longer than those beside it. */
  const isSide = (index: number) => {
    const own = sizes[index] ?? 0
    const beside = [
      ...(isSmooth(index) ? [sizeAt(index - 1) ?? 0] : []),
      ...(isSmooth(index + 1) ? [sizeAt(index + 1) ?? 0] : []),
    ]
    return own > 6 && beside.every((size) => own > size * 3)
  }
  // Starts where the pen would: at a corner, or where a side begins.
  let start = 0
  if (isClosed) {
    while (start < count && isSmooth(start) && !isSide(start)) start += 1
    if (start === count)
      return [{ points: kept, isStraight: false, isJoined: true }]
  }
  const runs: Run[] = []
  for (let step = 0; step < count; step += 1) {
    const index = (start + step) % count
    const from = kept[index]
    const to = kept[index + 1]
    if (!from || !to) continue
    const isStraight = isSide(index)
    const isJoined = step > 0 && isSmooth(index)
    const last = runs[runs.length - 1]
    if (last && isJoined && !isStraight && !last.isStraight)
      last.points.push(to)
    else runs.push({ points: [from, to], isStraight, isJoined })
  }
  return runs
}

/** The points of a curve at even steps along it. */
function getSteps(points: readonly CanvasPoint[], length: number) {
  "worklet"
  const step =
    length /
    Math.max(2, Math.round(length / Math.min(34, Math.max(9, length / 6))))
  const found: CanvasPoint[] = []
  let walked = 0
  let next = step
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1]
    const to = points[index]
    if (!from || !to) continue
    const size = getLength(from, to)
    while (next <= walked + size && next < length - step / 2) {
      const share = (next - walked) / size
      found.push({
        x: from.x + (to.x - from.x) * share,
        y: from.y + (to.y - from.y) * share,
      })
      next += step
    }
    walked += size
  }
  return found
}

/** A smooth curve on from the first point, through the rest. */
function getSmoothPath(points: readonly CanvasPoint[]) {
  "worklet"
  const n = (value: number) => Math.round(value * 10) / 10
  let path = ""
  for (let index = 0; index < points.length - 1; index += 1) {
    const from = points[index]
    const to = points[index + 1]
    if (!from || !to) continue
    const before = points[index - 1] ?? from
    const after = points[index + 2] ?? to
    path += `C${n(from.x + (to.x - before.x) / 6)} ${n(from.y + (to.y - before.y) / 6)} ${n(to.x - (after.x - from.x) / 6)} ${n(to.y - (after.y - from.y) / 6)} ${n(to.x)} ${n(to.y)}`
  }
  return path
}

/** One go over a part of a path. `care` is how closely it follows it: 0 to 1. */
function drawPass(runs: readonly Run[], chance: () => number, care: number) {
  "worklet"
  const n = (value: number) => Math.round(value * 10) / 10
  const stray = (reach: number) => (chance() * 2 - 1) * reach
  const move = ({ x, y }: CanvasPoint, reach: number): CanvasPoint => ({
    x: x + stray(reach),
    y: y + stray(reach),
  })
  let path = ""
  let at: CanvasPoint | null = null
  for (const { points, isStraight, isJoined } of runs) {
    const from = points[0]
    const to = points[points.length - 1]
    if (!from || !to) continue
    let length = 0
    for (let index = 1; index < points.length; index += 1) {
      const a = points[index - 1]
      const b = points[index]
      if (a && b) length += getLength(a, b)
    }
    const reach = getStray(length) * (1 - care)
    if (isStraight) {
      if (!at || !isJoined) {
        at = move(from, reach * 0.75)
        path += `M${n(at.x)} ${n(at.y)}`
      }
      // It leans to one side on the way, further the longer it is.
      const lean = stray(reach * Math.min(1, length / 160))
      const x = ((to.y - from.y) / (length || 1)) * lean
      const y = ((from.x - to.x) / (length || 1)) * lean
      const share = 0.2 + chance() * 0.2
      const one = move(
        {
          x: from.x + (to.x - from.x) * share + x,
          y: from.y + (to.y - from.y) * share + y,
        },
        reach * 0.5
      )
      const two = move(
        {
          x: from.x + (to.x - from.x) * share * 2 + x,
          y: from.y + (to.y - from.y) * share * 2 + y,
        },
        reach * 0.5
      )
      at = move(to, reach * 0.75)
      path += `C${n(one.x)} ${n(one.y)} ${n(two.x)} ${n(two.y)} ${n(at.x)} ${n(at.y)}`
      continue
    }
    const isLoop = isJoined && runs.length === 1
    let along = points
    if (isLoop) {
      // Round and a little further, from anywhere on it: a loop drawn by hand
      // never meets its own start.
      const turn = Math.floor(chance() * (points.length - 1))
      const over = Math.ceil((points.length - 1) * (0.04 + chance() * 0.05))
      const round = [...points.slice(turn, -1), ...points.slice(0, turn)]
      along = [...round, ...round.slice(0, over + 1)]
      length *= 1 + over / (points.length - 1)
    }
    const start: CanvasPoint =
      at && isJoined && !isLoop ? at : move(along[0] ?? from, reach)
    if (start !== at) path += `M${n(start.x)} ${n(start.y)}`
    const last = move(along[along.length - 1] ?? to, reach)
    path += getSmoothPath([
      start,
      ...getSteps(along, length).map((point) => move(point, reach * 0.7)),
      last,
    ])
    at = last
  }
  return path
}

/**
 * A path drawn by hand: gone over twice, the second time closer to it, or
 * once when it's dashed, where two would fill each other's gaps.
 */
function drawByHand(path: string, id: string, isSingle = false): string {
  "worklet"
  const chance = createChance(getSeed(id))
  let drawn = ""
  for (const part of getPathParts(path)) {
    const runs = getRuns(part)
    drawn += drawPass(runs, chance, 0)
    if (!isSingle) drawn += drawPass(runs, chance, 0.3)
  }
  return drawn
}

// MARK: Insides

const HATCH_ANGLE = -Math.PI / 4.4

/** Lines at an angle across a shape, each stopping about where the shape does. */
function drawHatch(
  polygon: CanvasPolygon,
  { angle, gap, chance }: { angle: number; gap: number; chance: () => number }
) {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  // Turned so the lines are level, which makes each a crossing of edges.
  const turned = polygon.map((part) =>
    part.map(({ x, y }) => ({ x: x * cos + y * sin, y: y * cos - x * sin }))
  )
  const heights = turned.flat().map(({ y }) => y)
  // `Math.max(...)` would hold every point of the shape as an argument.
  const top = heights.reduce((least, y) => Math.min(least, y), Infinity)
  const bottom = heights.reduce((most, y) => Math.max(most, y), -Infinity)
  const n = (value: number) => Math.round(value * 10) / 10
  const place = (x: number, y: number) =>
    `${n(x * cos - y * sin)} ${n(x * sin + y * cos)}`
  let path = ""
  for (
    let level = top + gap * (0.4 + chance() * 0.4);
    level < bottom;
    level += gap
  ) {
    const crossings: number[] = []
    for (const part of turned)
      part.forEach((a, index) => {
        const b = part[(index + 1) % part.length]
        if (!b || a.y > level === b.y > level) return
        crossings.push(a.x + ((b.x - a.x) * (level - a.y)) / (b.y - a.y))
      })
    crossings.sort((a, b) => a - b)
    for (let index = 0; index + 1 < crossings.length; index += 2) {
      const from = (crossings[index] ?? 0) + 1 + chance() * 2
      const to = (crossings[index + 1] ?? 0) - 1 - chance() * 2
      if (to - from < 2) continue
      const lean = () => (chance() * 2 - 1) * gap * 0.14
      path += `M${place(from, level + lean())}Q${place((from + to) / 2, level + lean() * 2)} ${place(to, level + lean())}`
    }
  }
  return path
}

// MARK: The look

/** Enough for a big board at one size, and a while of resizing. */
const MOST_KEPT = 1500
const shapes = new Map<string, CanvasLookShape>()

function readLine(data: CanvasData) {
  const line =
    typeof data.line === "object" && data.line !== null
      ? (data.line as Record<string, unknown>)
      : {}
  return {
    width: SKETCH_WIDTHS[readSketchWidth(line.width)],
    dash:
      line.dash === "dashed" || line.dash === "dotted" ? line.dash : "solid",
  }
}

function drawSketchShape(
  { path, detail }: CanvasShapeOutline,
  { id, data }: { id: string; data: CanvasData }
): CanvasLookShape {
  const fill = readSketchFill(data.fill)
  const { width, dash } = readLine(data)
  const key = [id, fill, width, dash, path].join("|")
  const known = shapes.get(key)
  if (known) return known
  if (shapes.size >= MOST_KEPT) shapes.clear()
  const isSingle = dash !== "solid"
  const polygon = getPathParts(path).map(({ points }) => points)
  const chance = createChance(getSeed(`${id}-inside`))
  const gap = 5 + width * 1.75
  const shape: CanvasLookShape = {
    line:
      drawByHand(path, id, isSingle) +
      (detail ? drawByHand(detail, `${id}-detail`, true) : ""),
    lineWidth: width,
    dashes:
      dash === "dashed"
        ? `${width * 4} ${width * 3.5}`
        : dash === "dotted"
          ? `0.1 ${width * 2.8}`
          : undefined,
    isTinted: fill === "solid",
    hatch:
      fill === "hatch" || fill === "cross"
        ? drawHatch(polygon, { angle: HATCH_ANGLE, gap, chance }) +
          (fill === "cross"
            ? drawHatch(polygon, { angle: -HATCH_ANGLE, gap, chance })
            : "")
        : "",
    hatchWidth: Math.max(1, width * 0.6),
  }
  shapes.set(key, shape)
  return shape
}

/** Shapes, lines and arrows drawn by hand: `createWhiteboardKit({ look: "sketch" })`. */
const sketchLook: CanvasLook = {
  name: "sketch",
  font: "hand",
  drawShape: drawSketchShape,
  drawLine: (path, id, isDashed) => {
    "worklet"
    return drawByHand(path, id, isDashed)
  },
}

export {
  drawByHand,
  getSeed,
  readSketchFill,
  readSketchWidth,
  SKETCH_FILLS,
  SKETCH_WIDTHS,
  sketchLook,
  type SketchFill,
  type SketchWidth,
}
