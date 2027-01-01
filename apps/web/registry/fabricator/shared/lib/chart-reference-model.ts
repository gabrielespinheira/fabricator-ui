// Reference lines and areas: a line or a band an app draws at a value, cut to
// the plot, and where its label goes: inside the plot, in the corner with the
// least of the data under it.

import {
  type ChartOrientation,
  type ChartRect,
  getLineHeight,
} from "./chart-cartesian-model"
import { type ChartRange } from "./chart-labels"
import { estimateTextWidth } from "./chart-model"

/** A chart's geometry, as its references are placed in it. */
export type ChartFrame = {
  /** Where the values are drawn. */
  plot: ChartRect
  /** Where the index runs, when it is taller: over a volume band too. */
  indexPlot?: ChartRect
  fontSize: number
  /** Values run up the plot, or along it on horizontal bars. */
  orientation: ChartOrientation
  /** From one category to the next, or 0 where the index is a point. */
  step: number
  /** The place of an index value along the index axis, if it has one. */
  toX: (value: unknown) => number | null
  /** The place of a value along the value axis. */
  toY: (value: number) => number
  formatIndex: (value: unknown) => string
  formatValue: (value: number) => string
  /** How much of a rectangle the chart's marks cover. */
  getCover: (rect: ChartRect) => number
}

export type ChartIndexValue = string | number | Date

// A value on the domain's end can miss the edge by a rounding error.
const EDGE_SLACK = 0.01

/** A reference line's ends, or null when it falls outside the plot. */
export function getReferenceLine(
  plot: ChartRect,
  at: number,
  /** Across the plot, or down it. */
  isAcross: boolean
) {
  const low = isAcross ? plot.y : plot.x
  const high = low + (isAcross ? plot.height : plot.width)
  if (!(at >= low - EDGE_SLACK && at <= high + EDGE_SLACK)) return null
  return isAcross
    ? { x1: plot.x, x2: plot.x + plot.width, y1: at, y2: at }
    : { x1: at, x2: at, y1: plot.y, y2: plot.y + plot.height }
}

/** The part of a span inside two limits, or null when none of it is. */
function clipSpan(
  [from, to]: readonly [number, number],
  low: number,
  high: number
) {
  const start = Math.max(Math.min(from, to), low)
  const end = Math.min(Math.max(from, to), high)
  // One row of a line chart is a span with no width; one that only touches
  // the edge is outside.
  const isInside = from === to ? start <= end : start < end
  return isInside ? ([start, end] as const) : null
}

/** A reference area cut to the plot; a side left out runs to both its edges. */
export function getReferenceArea(
  plot: ChartRect,
  {
    across,
    down,
  }: {
    across?: readonly [number, number]
    down?: readonly [number, number]
  }
): ChartRect | null {
  const whole = [-Infinity, Infinity] as const
  const x = clipSpan(across ?? whole, plot.x, plot.x + plot.width)
  const y = clipSpan(down ?? whole, plot.y, plot.y + plot.height)
  if (!x || !y) return null
  return {
    x: x[0],
    y: y[0],
    width: Math.max(1, x[1] - x[0]),
    height: Math.max(1, y[1] - y[0]),
  }
}

export type ChartLabelSpot = {
  text: string
  x: number
  /** The middle of the text. */
  y: number
  anchor: "start" | "end"
}

type LabelSlot = { rect: ChartRect; anchor: "start" | "end" }

/** Between a label and the line or the edge it belongs to. */
const REFERENCE_GAP = 4

/** A label cut to a width, ending in an ellipsis. */
function fitLabel(text: string, width: number, fontSize: number) {
  if (estimateTextWidth(text, fontSize) <= width) return text
  const length = Math.floor(width / estimateTextWidth("…", fontSize)) - 1
  return length > 0
    ? `${Array.from(text).slice(0, length).join("").trimEnd()}…`
    : ""
}

type ReferenceMark =
  { x1: number; x2: number; y1: number; y2: number } | ChartRect

/** The most width a label can have: along a level line, or at an upright
 * line's or an area's roomier side. */
function getLabelRoom(mark: ReferenceMark, plot: ChartRect) {
  const isLine = "x1" in mark
  if (isLine && mark.y1 === mark.y2) return plot.width
  const left = isLine ? mark.x1 : mark.x
  const width = isLine ? 0 : mark.width
  const before = left - plot.x
  const after = plot.x + plot.width - left - width
  return Math.max(before, after, width - REFERENCE_GAP) - REFERENCE_GAP
}

/** Where a label can sit beside a line, in the order it is tried. */
function getLineSlots(
  line: { x1: number; x2: number; y1: number; y2: number },
  width: number,
  height: number
): LabelSlot[] {
  const isAcross = line.y1 === line.y2
  const before = line.x1 - REFERENCE_GAP - width
  const after = line.x1 + REFERENCE_GAP
  const above = line.y1 - REFERENCE_GAP / 2 - height
  const below = line.y1 + REFERENCE_GAP / 2
  const slots: [number, number, "start" | "end"][] = isAcross
    ? [
        [line.x2 - width, above, "end"],
        [line.x2 - width, below, "end"],
        [line.x1, above, "start"],
        [line.x1, below, "start"],
      ]
    : [
        [after, line.y1, "start"],
        [before, line.y1, "end"],
        [after, line.y2 - height, "start"],
        [before, line.y2 - height, "end"],
      ]
  return slots.map(([x, y, anchor]) => ({
    rect: { x, y, width, height },
    anchor,
  }))
}

/** Where a label can sit in an area, or beside one too small to hold it. */
function getAreaSlots(
  area: ChartRect,
  width: number,
  height: number
): LabelSlot[] {
  const right = area.x + area.width
  const bottom = area.y + area.height
  const isWide = area.width >= width + REFERENCE_GAP * 2
  const isTall = area.height >= height + REFERENCE_GAP
  const columns: [number, "start" | "end"][] = isWide
    ? [
        [area.x + REFERENCE_GAP, "start"],
        [right - REFERENCE_GAP - width, "end"],
      ]
    : [
        [right + REFERENCE_GAP, "start"],
        [area.x - REFERENCE_GAP - width, "end"],
      ]
  const rows = isTall
    ? [area.y + REFERENCE_GAP / 2, bottom - REFERENCE_GAP / 2 - height]
    : [area.y - REFERENCE_GAP / 2 - height, bottom + REFERENCE_GAP / 2]
  return rows.flatMap((y) =>
    columns.map(([x, anchor]) => ({ rect: { x, y, width, height }, anchor }))
  )
}

/**
 * Where a reference's label goes: the first place inside the plot, unless a
 * later one covers less of the data. A label too long for its place is cut,
 * and one with no place of its own is held inside the edges.
 */
export function getReferenceLabel({
  text,
  mark,
  plot,
  fontSize,
  getCover,
}: {
  text: string
  mark: ReferenceMark
  plot: ChartRect
  fontSize: number
  /** How much of a rectangle the chart's marks cover. */
  getCover: (rect: ChartRect) => number
}): ChartLabelSpot | null {
  const room = getLabelRoom(mark, plot)
  const label = fitLabel(text, room, fontSize)
  if (!label) return null
  const width = Math.min(estimateTextWidth(label, fontSize), room)
  const height = getLineHeight(fontSize)
  const slots =
    "x1" in mark
      ? getLineSlots(mark, width, height)
      : getAreaSlots(mark, width, height)
  const right = plot.x + plot.width - width
  const bottom = plot.y + plot.height - height
  const isInside = ({ rect }: LabelSlot) =>
    rect.x >= plot.x - EDGE_SLACK &&
    rect.x <= right + EDGE_SLACK &&
    rect.y >= plot.y - EDGE_SLACK &&
    rect.y <= bottom + EDGE_SLACK
  const inside = slots.filter(isInside)
  const candidates = inside.length > 0 ? inside : slots.slice(0, 1)
  let best: LabelSlot | undefined
  let least = Infinity
  for (const slot of candidates) {
    const cover = getCover(slot.rect)
    if (cover >= least) continue
    best = slot
    least = cover
  }
  if (!best) return null
  const x = Math.max(plot.x, Math.min(best.rect.x, right))
  const y = Math.max(plot.y, Math.min(best.rect.y, bottom))
  return {
    text: label,
    x: best.anchor === "start" ? x : x + width,
    y: y + height / 2,
    anchor: best.anchor,
  }
}

/** How much of the width of `rect` a list of rectangles covers. */
export function getRectsCover(rect: ChartRect, marks: Iterable<ChartRect>) {
  let cover = 0
  for (const mark of marks) {
    if (mark.y > rect.y + rect.height || mark.y + mark.height < rect.y) continue
    cover += Math.max(
      0,
      Math.min(mark.x + mark.width, rect.x + rect.width) -
        Math.max(mark.x, rect.x)
    )
  }
  return cover
}

function toLabelSpot(
  { fontSize, getCover }: ChartFrame,
  plot: ChartRect,
  mark: ReferenceMark,
  text: string | undefined
) {
  return text
    ? getReferenceLabel({ text, mark, plot, fontSize, getCover })
    : null
}

/** A line at a value or an index, its label and what it reads as. */
export function getLineReference(
  frame: ChartFrame,
  { x, y, label }: { x?: ChartIndexValue; y?: number; label?: string }
) {
  const isValue = y !== undefined
  const at = isValue ? frame.toY(y) : frame.toX(x)
  if (at === null) return null
  const plot = isValue ? frame.plot : (frame.indexPlot ?? frame.plot)
  const isVertical = frame.orientation === "vertical"
  const line = getReferenceLine(plot, at, isValue === isVertical)
  if (!line) return null
  return {
    line,
    label: toLabelSpot(frame, plot, line, label),
    value: isValue ? frame.formatValue(y) : frame.formatIndex(x),
  }
}

/** Whether a label sits on its area, not beside one too small to hold it. */
function isOnArea({ x, y }: ChartLabelSpot, area: ChartRect) {
  return (
    x >= area.x &&
    x <= area.x + area.width &&
    y >= area.y &&
    y <= area.y + area.height
  )
}

type Span = { ends: readonly [number, number]; range: ChartRange }

/** Two values of one axis as pixels, in order, with the open ends left out. */
function getSpan<TValue extends ChartIndexValue>(
  [first, second]: readonly [TValue, TValue],
  toPixel: (value: TValue) => number | null,
  format: (value: TValue) => string,
  isReversed: boolean
): Span | null {
  const place = (value: TValue) =>
    value === Infinity || value === -Infinity
      ? Number(value) * (isReversed ? -1 : 1)
      : toPixel(value)
  const start = place(first)
  const end = place(second)
  if (start === null || end === null) return null
  const isInOrder = isReversed ? start >= end : start <= end
  const [low, high]: readonly [TValue, TValue] = isInOrder
    ? [first, second]
    : [second, first]
  const name = (value: TValue) =>
    typeof value === "number" && !Number.isFinite(value)
      ? undefined
      : format(value)
  return { ends: [start, end], range: { from: name(low), to: name(high) } }
}

/** A band between two values, two places on the index, or both. */
export function getAreaReference(
  frame: ChartFrame,
  {
    x,
    y,
    label,
  }: {
    x?: readonly [ChartIndexValue, ChartIndexValue]
    y?: readonly [number, number]
    label?: string
  }
) {
  const isVertical = frame.orientation === "vertical"
  const index = x && getSpan(x, frame.toX, frame.formatIndex, false)
  // Values grow up the plot, against the pixels.
  const values = y && getSpan(y, frame.toY, frame.formatValue, isVertical)
  if (index === null || values === null) return null
  // A category is a band, so an area over some covers the whole of each.
  const half = frame.step / 2
  const along: readonly [number, number] | undefined = index && [
    Math.min(...index.ends) - half,
    Math.max(...index.ends) + half,
  ]
  const plot = values ? frame.plot : (frame.indexPlot ?? frame.plot)
  const area = getReferenceArea(
    plot,
    isVertical
      ? { across: along, down: values?.ends }
      : { across: values?.ends, down: along }
  )
  if (!area) return null
  const spot = toLabelSpot(frame, plot, area, label)
  return {
    area,
    label: spot,
    isLabelOnArea: spot !== null && isOnArea(spot, area),
    ranges: [index?.range, values?.range].filter(
      (range): range is ChartRange =>
        range?.from !== undefined || range?.to !== undefined
    ),
  }
}
