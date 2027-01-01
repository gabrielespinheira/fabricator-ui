// The frame of every chart with a value axis (area, line, bar, composition,
// candlestick): where the plot sits once the axis labels have their room,
// the value scale, its gridlines and labels, and where each index lands.

import {
  type ChartDatum,
  type ChartDomain,
  type ChartSize,
  estimateTextWidth,
  formatChartPercent,
  getAxisFormatter,
  getTickCount,
  getValueScale,
  readChartText,
  toChartText,
  type ValueScale,
} from "./chart-model"

export type ChartRect = { x: number; y: number; width: number; height: number }

export type ChartOrientation = "vertical" | "horizontal"

export type ChartTick = { value: number; position: number; label: string }

export type CartesianLayout = {
  orientation: ChartOrientation
  /** The area marks are drawn in, inside the axis labels. */
  plot: ChartRect
  scale: ValueScale
  /** Gridlines and their labels along the value axis, smallest first. */
  valueTicks: ChartTick[]
}

/** The gap between an axis label and the plot. */
export const CHART_LABEL_GAP = 8
const LABEL_GAP = CHART_LABEL_GAP
// Wide glyphs (W, M, %) outrun the average advance the width estimate uses;
// a little slack keeps every label inside the frame.
const LABEL_SLACK = 4
const MINIMAL_TICK_COUNT = 20

export function getAxisLabelHeight(fontSize: number) {
  return getLineHeight(fontSize) + LABEL_GAP
}

export function getLineHeight(fontSize: number) {
  return Math.ceil(fontSize * 1.25)
}

/** The width of the widest label. A loop, since a long list can't be spread. */
export function getWidestLabel(labels: readonly string[], fontSize: number) {
  let widest = 0
  for (const label of labels) {
    widest = Math.max(widest, estimateTextWidth(label, fontSize))
  }
  return widest
}

/**
 * Lays out the plot. Vertical charts put values up the start edge and the
 * index along the bottom; horizontal ones put the index labels down the start
 * edge and values along the bottom. `edgeLabels` is for point positions,
 * whose first and last labels are centred on the plot's edges and need half
 * their width outside it.
 */
export function getCartesianLayout({
  size,
  labels,
  min,
  max,
  fontSize,
  orientation = "vertical",
  includeZero = true,
  valueFormat = "number",
  formatTick,
  edgeLabels = false,
  bandLabels = false,
  edges = [0, 0],
  minimal = false,
  domain,
}: {
  size: ChartSize
  labels: readonly string[]
  min: number
  max: number
  fontSize: number
  orientation?: ChartOrientation
  includeZero?: boolean
  valueFormat?: "number" | "percent"
  formatTick?: (value: number) => string
  edgeLabels?: boolean
  /** Labels centred on bands: the last may reach past a narrow band's edge. */
  bandLabels?: boolean
  /** How far labels placed elsewhere reach past the plot's start and its end. */
  edges?: readonly [number, number]
  /**
   * No axes or gridlines: the plot fills the frame and the chart writes its
   * first and last labels under it. Vertical charts only.
   */
  minimal?: boolean
  /** The value axis's ends; one left `"auto"` is worked out from the data. */
  domain?: ChartDomain
}): CartesianLayout {
  const top = Math.ceil(fontSize / 2) + 2
  const bottom = getAxisLabelHeight(fontSize)
  const width = (text: string) => estimateTextWidth(text, fontSize)

  const formatFor = (domainEnd: number) =>
    formatTick ??
    (valueFormat === "percent"
      ? formatChartPercent
      : getAxisFormatter(domainEnd))

  if (orientation === "horizontal") {
    const start =
      Math.ceil(getWidestLabel(labels, fontSize)) + LABEL_GAP + LABEL_SLACK
    const roughEnd = Math.ceil(width(formatFor(max)(max)) / 2) + 2
    const plotWidth = Math.max(1, size.width - start - roughEnd)
    const plot = {
      x: start,
      y: 4,
      width: plotWidth,
      height: Math.max(1, size.height - 4 - bottom),
    }
    const scale = getValueScale({
      min,
      max,
      range: [plot.x, plot.x + plot.width],
      tickCount: getTickCount(plot.width, 80),
      includeZero,
      domain,
    })
    const format = formatFor(Math.max(...scale.domain.map(Math.abs)))
    return {
      orientation,
      plot,
      scale,
      valueTicks: scale.ticks.map((value) => ({
        value,
        position: scale.toPixel(value),
        label: format(value),
      })),
    }
  }

  if (minimal) {
    const minimalTop = 2
    const plot = {
      x: 0,
      y: minimalTop,
      width: Math.max(1, size.width),
      height: Math.max(1, size.height - minimalTop),
    }
    const scale = getValueScale({
      min,
      max,
      range: [plot.y + plot.height, plot.y],
      // No axis to label, so round the top only a little.
      tickCount: MINIMAL_TICK_COUNT,
      includeZero,
      domain,
    })
    return { orientation, plot, scale, valueTicks: [] }
  }

  const plotHeight = Math.max(1, size.height - top - bottom)
  const scale = getValueScale({
    min,
    max,
    range: [top + plotHeight, top],
    tickCount: getTickCount(plotHeight),
    includeZero,
    domain,
  })
  const format = formatFor(Math.max(...scale.domain.map(Math.abs)))
  const tickLabels = scale.ticks.map(format)
  const gutter =
    Math.ceil(Math.max(0, ...tickLabels.map(width))) + LABEL_GAP + LABEL_SLACK
  const firstHalf = edgeLabels ? width(labels[0] ?? "") / 2 + LABEL_SLACK : 0
  const start = Math.ceil(Math.max(gutter, firstHalf, edges[0]))
  const lastHalf = width(labels.at(-1) ?? "") / 2 + LABEL_SLACK
  // A band label sits half a band in from the edge; estimate the band from
  // the room left, since the end padding is what decides it.
  const bandHalf = (size.width - start) / Math.max(1, labels.length) / 2
  const end = Math.ceil(
    Math.max(
      2,
      edgeLabels ? lastHalf : 0,
      bandLabels ? lastHalf - bandHalf : 0,
      edges[1]
    )
  )
  const plot = {
    x: start,
    y: top,
    width: Math.max(1, size.width - start - end),
    height: plotHeight,
  }
  return {
    orientation,
    plot,
    scale,
    valueTicks: scale.ticks.map((value) => ({
      value,
      position: scale.toPixel(value),
      label: format(value),
    })),
  }
}

/** Points spread from one edge of the plot to the other; one sits centred. */
export function getPointPositions(
  count: number,
  start: number,
  length: number
) {
  if (count === 1) return [start + length / 2]
  return Array.from(
    { length: count },
    (_, index) => start + (index * length) / Math.max(1, count - 1)
  )
}

/**
 * Equal bands for categories, each with a centre and the width marks may
 * use. The padding between bands is air, not part of a hit area.
 */
export function getBandPositions(
  count: number,
  start: number,
  length: number,
  padding = 0.3
) {
  const step = length / Math.max(1, count)
  return {
    step,
    bandwidth: step * (1 - padding),
    centers: Array.from(
      { length: count },
      (_, index) => start + step * index + step / 2
    ),
  }
}

// --- The index axis -------------------------------------------------------------

/** Where an app's own marks find a row, by the value of its index field. */
export type ChartIndexAxis = {
  /** Null for a value the axis has no place for. */
  toPosition: (value: unknown) => number | null
  toLabel: (value: unknown) => string
}

/** An axis with a place for each row and none between them. */
export function getRowAxis<TDatum extends ChartDatum>({
  data,
  index,
  positions,
  getLabel,
}: {
  data: readonly TDatum[]
  index: string
  positions: readonly number[]
  getLabel: (position: number) => string
}): ChartIndexAxis {
  let rows: Map<string, number> | undefined
  // Built on the first lookup: most charts never make one.
  const find = (value: unknown) => {
    if (!rows) {
      rows = new Map()
      for (const [position, datum] of data.entries()) {
        const text = readChartText(datum, index)
        if (!rows.has(text)) rows.set(text, position)
      }
    }
    return rows.get(toChartText(value))
  }
  return {
    toPosition: (value) => {
      const row = find(value)
      return row === undefined ? null : (positions[row] ?? null)
    },
    toLabel: (value) => {
      const row = find(value)
      return row === undefined ? toChartText(value) : getLabel(row)
    },
  }
}
