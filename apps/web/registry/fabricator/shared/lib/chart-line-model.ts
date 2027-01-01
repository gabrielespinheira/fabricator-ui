// Line and area charts: the plot's points joined into paths. What places the
// points is chart-plot-model, which a plot of an app's own marks shares.

import { area, curveLinear, curveMonotoneX, curveStep, line } from "d3-shape"

export type ChartCurve = "smooth" | "linear" | "step"

export {
  type ChartRows,
  type ChartScale,
  type ChartStack,
  getChartRows,
  getLineChartModel,
  getLineTable,
  getLineTooltip,
  interpolateLineSeries,
  type LineChartModel,
  type LineSeriesGeometry,
} from "./chart-plot-model"

const CURVES = {
  smooth: curveMonotoneX,
  linear: curveLinear,
  step: curveStep,
} as const

/** The lowest, the highest and the first missing point of one pixel column. */
type ColumnMarks = { low: number; high: number; gap: number }

/**
 * Which points to join when there are more than the plot has pixels: in each
 * column of a pixel, the lowest and the highest of every edge, so no peak or
 * trough is lost, and a missing one, so a gap stays a gap. Null when every
 * point has a pixel of its own.
 */
export function getThinnedIndices(
  positions: readonly number[],
  edges: readonly (readonly (number | null)[])[]
): number[] | null {
  const count = positions.length
  const start = positions[0] ?? 0
  if (count <= Math.max(2, (positions[count - 1] ?? 0) - start)) return null

  const kept: number[] = []
  const keep = (marks: readonly ColumnMarks[]) => {
    const column = new Set<number>()
    for (const { low, high, gap } of marks) {
      if (low >= 0) column.add(low).add(high)
      if (gap >= 0) column.add(gap)
    }
    kept.push(...[...column].sort((a, b) => a - b))
  }
  let column = -1
  let marks: ColumnMarks[] = []
  for (let position = 0; position < count; position++) {
    const next = Math.floor((positions[position] ?? 0) - start)
    if (next !== column) {
      keep(marks)
      column = next
      marks = edges.map(() => ({ low: -1, high: -1, gap: -1 }))
    }
    for (let edge = 0; edge < edges.length; edge++) {
      const mark = marks[edge]
      const points = edges[edge]
      if (!mark || !points) continue
      const value = points[position]
      if (value === null || value === undefined) {
        if (mark.gap < 0) mark.gap = position
        continue
      }
      if (mark.low < 0 || value < (points[mark.low] ?? 0)) mark.low = position
      if (mark.high < 0 || value > (points[mark.high] ?? 0)) {
        mark.high = position
      }
    }
  }
  keep(marks)
  // The line still starts at the first point and ends at the last.
  if (kept[0] !== 0) kept.unshift(0)
  if (kept[kept.length - 1] !== count - 1) kept.push(count - 1)
  return kept
}

/** The line through a series' points, broken at gaps. */
export function getLinePath(
  positions: readonly number[],
  top: readonly (number | null)[],
  curve: ChartCurve
) {
  const indices = getThinnedIndices(positions, [top]) ?? positions.keys()
  return (
    line<number>()
      .defined((index) => top[index] !== null)
      .x((index) => positions[index] ?? 0)
      .y((index) => top[index] ?? 0)
      .curve(CURVES[curve])(indices) ?? ""
  )
}

/** The area between a series' line and its bottom edge, broken at gaps. */
export function getAreaPath(
  positions: readonly number[],
  top: readonly (number | null)[],
  bottom: readonly number[],
  curve: ChartCurve
) {
  const indices =
    getThinnedIndices(positions, [top, bottom]) ?? positions.keys()
  return (
    area<number>()
      .defined((index) => top[index] !== null && bottom[index] !== undefined)
      .x((index) => positions[index] ?? 0)
      .y0((index) => bottom[index] ?? 0)
      .y1((index) => top[index] ?? 0)
      .curve(CURVES[curve])(indices) ?? ""
  )
}
