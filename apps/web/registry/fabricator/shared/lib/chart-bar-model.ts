// Bar charts, and the composition chart's 100% columns: one bar per series per
// category, side by side or stacked, vertical or horizontal. Bars are at most
// 24px thick, grow from zero with a rounded data end and a square baseline,
// and touching bars keep a 2px gap of surface between them.

import {
  type CartesianLayout,
  type ChartIndexAxis,
  type ChartOrientation,
  type ChartRect,
  getBandPositions,
  getCartesianLayout,
  getRowAxis,
  getWidestLabel,
} from "./chart-cartesian-model"
import {
  type ChartConfig,
  type ChartDatum,
  type ChartDomain,
  type ChartPaint,
  type ChartSeries,
  type ChartSize,
  type ChartTableData,
  type ChartTooltipContent,
  formatChartNumber,
  formatChartPercent,
  getChartExtent,
  getChartSeries,
  getChartTableIndices,
  getIndexLabelIndices,
  interpolateNumber,
  MISSING_VALUE,
  readChartNumber,
  readChartText,
} from "./chart-model"

export type BarStack = "none" | "stacked" | "expand"

/** Which end of a bar is rounded: its data end, or none inside a stack. */
export type BarRounding = "top" | "bottom" | "start" | "end" | "none"

export type BarRect = ChartRect & {
  id: string
  key: string
  index: number
  paint: ChartPaint
  value: number
  rounded: BarRounding
  /** Set while a hidden series' bar shrinks away. */
  isLeaving?: boolean
}

export type BarChartModel = {
  layout: CartesianLayout
  orientation: ChartOrientation
  stack: BarStack
  series: ChartSeries[]
  bars: BarRect[]
  /** Each category's whole band, for the highlight under the pointer. */
  bands: ChartRect[]
  /** Each category's centre along the index axis, for snapping. */
  centers: number[]
  /** From one category's centre to the next. */
  step: number
  /** Finds a category's centre, for an app's own marks. */
  indexAxis: ChartIndexAxis
  labels: string[]
  labelIndices: number[]
  /** The zero line in pixels, or the plot's edge nearest to it. */
  baseline: number
  values: (number | null)[][]
}

export const MAX_BAR_THICKNESS = 24
const BAR_GAP = 2
const BAR_RADIUS = 4

export function getBarChartModel<TDatum extends ChartDatum>({
  data,
  config,
  index,
  size,
  fontSize,
  layout: orientation = "vertical",
  stack = "none",
  hidden,
  maxThickness = MAX_BAR_THICKNESS,
  bandPadding = 0.3,
  formatIndex,
  minimal = false,
  domain,
}: {
  data: readonly TDatum[]
  config: ChartConfig
  index: string
  size: ChartSize
  fontSize: number
  layout?: ChartOrientation
  stack?: BarStack
  hidden?: ReadonlySet<string>
  maxThickness?: number
  bandPadding?: number
  formatIndex?: (value: string, datum: TDatum) => string
  /** No axes or gridlines; the chart writes its first and last labels. */
  minimal?: boolean
  /** The value axis's ends; a bar past one is cut there. */
  domain?: ChartDomain
}): BarChartModel {
  const series = getChartSeries(config, hidden)
  const labels = data.map((datum) => {
    const text = readChartText(datum, index)
    return formatIndex ? formatIndex(text, datum) : text
  })
  const seen = new Set<string>()
  const columns = series.map((item) => ({
    item,
    values: data.map((datum) => readChartNumber(datum, item.key)),
    ids: labels.map((label, position) => {
      const base = `${item.key}:${label}`
      const id = seen.has(base) ? `${base}#${position}` : base
      seen.add(id)
      return id
    }),
  }))
  const values = columns.map((column) => column.values)
  const positiveTotals = data.map((_, position) =>
    values.reduce((sum, list) => sum + Math.max(0, list[position] ?? 0), 0)
  )
  const negativeTotals = data.map((_, position) =>
    values.reduce((sum, list) => sum + Math.min(0, list[position] ?? 0), 0)
  )
  const [min, max] =
    stack === "expand"
      ? [0, 1]
      : getChartExtent(
          stack === "stacked" ? [negativeTotals, positiveTotals] : values,
          0,
          0
        )

  const layout = getCartesianLayout({
    size,
    labels,
    min,
    max,
    fontSize,
    orientation,
    valueFormat: stack === "expand" ? "percent" : "number",
    bandLabels: true,
    minimal: minimal && orientation === "vertical",
    domain,
  })
  const { plot, scale } = layout
  const isVertical = orientation === "vertical"
  const bandsAxis = isVertical
    ? getBandPositions(data.length, plot.x, plot.width, bandPadding)
    : getBandPositions(data.length, plot.y, plot.height, bandPadding)
  const [valueStart, valueEnd] = isVertical
    ? [plot.y, plot.y + plot.height]
    : [plot.x, plot.x + plot.width]
  const baseline = clamp(scale.toPixel(0), valueStart, valueEnd)

  const thickness = (count: number) =>
    Math.max(
      1,
      Math.min(
        maxThickness,
        (bandsAxis.bandwidth - BAR_GAP * (count - 1)) / Math.max(1, count)
      )
    )

  const bars: BarRect[] = []
  bandsAxis.centers.forEach((center, position) => {
    const isStacked = stack !== "none"
    const width = thickness(isStacked ? 1 : series.length)
    const groupWidth = isStacked
      ? width
      : series.length * width + BAR_GAP * (series.length - 1)
    const total = positiveTotals[position] || 1
    let positiveRunning = 0
    let negativeRunning = 0
    const lastPositive = values.findLastIndex(
      (list) => (list[position] ?? 0) > 0
    )
    const lastNegative = values.findLastIndex(
      (list) => (list[position] ?? 0) < 0
    )

    columns.forEach((column, seriesIndex) => {
      const { item } = column
      const value = column.values[position]
      const id = column.ids[position]
      if (value === null || value === undefined || id === undefined) return
      const isNegative = value < 0
      let low = 0
      let high = value
      if (isStacked) {
        const amount = stack === "expand" ? Math.max(0, value) / total : value
        if (isNegative && stack === "stacked") {
          low = negativeRunning
          negativeRunning += amount
          high = negativeRunning
        } else {
          low = positiveRunning
          positiveRunning += Math.max(0, amount)
          high = positiveRunning
        }
      }
      const isOuter = isNegative
        ? !isStacked || seriesIndex === lastNegative
        : !isStacked || seriesIndex === lastPositive
      // Inside a stack, the segment further out gives up 2px to the gap.
      const hasBelow = isStacked && low !== 0
      const from = scale.toPixel(low)
      const to = scale.toPixel(high)
      const cross = isStacked
        ? center - width / 2
        : center - groupWidth / 2 + seriesIndex * (width + BAR_GAP)

      let rect: ChartRect
      if (isVertical) {
        const top = Math.min(from, to)
        const bottom = Math.max(from, to)
        rect = {
          x: cross,
          y: top + (hasBelow && isNegative ? BAR_GAP : 0),
          width,
          height: Math.max(0, bottom - top - (hasBelow ? BAR_GAP : 0)),
        }
      } else {
        const start = Math.min(from, to)
        const end = Math.max(from, to)
        rect = {
          x: start + (hasBelow && !isNegative ? BAR_GAP : 0),
          y: cross,
          width: Math.max(0, end - start - (hasBelow ? BAR_GAP : 0)),
          height: width,
        }
      }
      const rounded: BarRounding =
        !isOuter || value === 0
          ? "none"
          : isVertical
            ? isNegative
              ? "bottom"
              : "top"
            : isNegative
              ? "start"
              : "end"
      const bar = {
        ...rect,
        id,
        key: item.key,
        index: position,
        paint: item.paint,
        value,
        rounded,
      }
      bars.push(domain ? cutBar(bar, plot, isVertical) : bar)
    })
  })

  const bands = bandsAxis.centers.map((center) =>
    isVertical
      ? {
          x: center - bandsAxis.step / 2,
          y: plot.y,
          width: bandsAxis.step,
          height: plot.height,
        }
      : {
          x: plot.x,
          y: center - bandsAxis.step / 2,
          width: plot.width,
          height: bandsAxis.step,
        }
  )
  const labelWidth = getWidestLabel(labels, fontSize)
  const labelIndices =
    minimal && isVertical
      ? []
      : isVertical
        ? getIndexLabelIndices(data.length, plot.width, labelWidth + 12)
        : getIndexLabelIndices(data.length, plot.height, fontSize * 1.4)

  return {
    layout,
    orientation,
    stack,
    series,
    bars,
    bands,
    centers: bandsAxis.centers,
    step: bandsAxis.step,
    indexAxis: getRowAxis({
      data,
      index,
      positions: bandsAxis.centers,
      getLabel: (position) => labels[position] ?? "",
    }),
    labels,
    labelIndices,
    baseline,
    values,
  }
}

function clamp(value: number, low: number, high: number) {
  return Math.min(Math.max(value, low), high)
}

/**
 * A bar cut at the plot's edges, for a domain it reaches past. A cut data end
 * is square: a rounded one would say the value stops there.
 */
function cutBar(bar: BarRect, plot: ChartRect, isVertical: boolean): BarRect {
  const from = isVertical ? bar.y : bar.x
  const to = from + (isVertical ? bar.height : bar.width)
  const low = isVertical ? plot.y : plot.x
  const high = low + (isVertical ? plot.height : plot.width)
  const start = clamp(from, low, high)
  const length = clamp(to, low, high) - start
  const isFirstEnd = bar.rounded === "top" || bar.rounded === "start"
  // Half a pixel: a bar that ends on the edge isn't cut by it.
  const isCut = isFirstEnd ? from < low - 0.5 : to > high + 0.5
  return {
    ...bar,
    ...(isVertical
      ? { y: start, height: length }
      : { x: start, width: length }),
    rounded: isCut ? "none" : bar.rounded,
  }
}

const round = (value: number) => Math.round(value * 100) / 100

/** A bar as a path: square, with its data end's two corners rounded. */
export function getBarPath({
  x,
  y,
  width,
  height,
  rounded,
}: ChartRect & { rounded: BarRounding }) {
  const isAlongY = rounded === "top" || rounded === "bottom"
  const radius = round(
    Math.max(
      0,
      Math.min(
        BAR_RADIUS,
        isAlongY ? width / 2 : height / 2,
        isAlongY ? height : width
      )
    )
  )
  const left = round(x)
  const top = round(y)
  const right = round(x + width)
  const bottom = round(y + height)
  const r = radius
  switch (rounded) {
    case "top":
      return `M${left},${bottom}L${left},${round(top + r)}Q${left},${top} ${round(left + r)},${top}L${round(right - r)},${top}Q${right},${top} ${right},${round(top + r)}L${right},${bottom}Z`
    case "bottom":
      return `M${left},${top}L${right},${top}L${right},${round(bottom - r)}Q${right},${bottom} ${round(right - r)},${bottom}L${round(left + r)},${bottom}Q${left},${bottom} ${left},${round(bottom - r)}Z`
    case "end":
      return `M${left},${top}L${round(right - r)},${top}Q${right},${top} ${right},${round(top + r)}L${right},${round(bottom - r)}Q${right},${bottom} ${round(right - r)},${bottom}L${left},${bottom}Z`
    case "start":
      return `M${right},${top}L${right},${bottom}L${round(left + r)},${bottom}Q${left},${bottom} ${left},${round(bottom - r)}L${left},${round(top + r)}Q${left},${top} ${round(left + r)},${top}Z`
    case "none":
      return `M${left},${top}L${right},${top}L${right},${bottom}L${left},${bottom}Z`
  }
}

/** A bar folded into the zero line, where it grows from and shrinks to. */
export function collapseBar(
  bar: BarRect,
  baseline: number,
  orientation: ChartOrientation
): BarRect {
  return orientation === "vertical"
    ? { ...bar, y: baseline, height: 0 }
    : { ...bar, x: baseline, width: 0 }
}

function blendRect(from: BarRect, to: BarRect, progress: number): BarRect {
  return {
    ...to,
    x: interpolateNumber(from.x, to.x, progress),
    y: interpolateNumber(from.y, to.y, progress),
    width: interpolateNumber(from.width, to.width, progress),
    height: interpolateNumber(from.height, to.height, progress),
  }
}

/**
 * The bars between two models. A bar that stays moves and resizes; a new
 * one grows from the zero line; a leaving one shrinks into it, marked
 * `isLeaving`.
 */
export function interpolateBars(
  from: BarChartModel,
  to: BarChartModel,
  progress: number
): BarRect[] {
  const previous = new Map(from.bars.map((bar) => [bar.id, bar]))
  const next = new Set(to.bars.map((bar) => bar.id))
  const moving = to.bars.map((bar) => {
    const start =
      previous.get(bar.id) ?? collapseBar(bar, to.baseline, to.orientation)
    return blendRect(start, bar, progress)
  })
  const leaving = from.bars
    .filter((bar) => !next.has(bar.id))
    .map((bar) => ({
      ...blendRect(
        bar,
        collapseBar(bar, to.baseline, to.orientation),
        progress
      ),
      isLeaving: true,
    }))
  return [...moving, ...leaving]
}

function formatDefault(value: number) {
  return formatChartNumber(value)
}

/** Every visible series in one category, in config order. */
export function getBarTooltip(
  model: BarChartModel,
  position: number,
  formatValue: (value: number, key: string) => string = formatDefault
): ChartTooltipContent {
  const total = model.values.reduce(
    (sum, list) => sum + Math.max(0, list[position] ?? 0),
    0
  )
  return {
    title: model.labels[position] ?? "",
    rows: model.series.map((series, seriesIndex) => {
      const value = model.values[seriesIndex]?.[position]
      return {
        key: series.key,
        label: series.label,
        paint: series.paint,
        dashed: false,
        value:
          value === null || value === undefined
            ? MISSING_VALUE
            : model.stack === "expand"
              ? `${formatValue(value, series.key)} · ${formatChartPercent(total ? Math.max(0, value) / total : 0)}`
              : formatValue(value, series.key),
      }
    }),
  }
}

/**
 * The data as a table: a row per category, a column per series. Long data
 * gives an even spread of its rows, and says how many there are.
 */
export function getBarTable(
  model: BarChartModel,
  formatValue: (value: number, key: string) => string = formatDefault
): ChartTableData {
  const count = model.labels.length
  const indices = getChartTableIndices(count)
  return {
    columns: model.series.map((series) => series.label),
    rows: indices.map((position) => ({
      header: model.labels[position] ?? "",
      cells: model.series.map((series, seriesIndex) => {
        const value = model.values[seriesIndex]?.[position]
        return value === null || value === undefined
          ? MISSING_VALUE
          : formatValue(value, series.key)
      }),
    })),
    ...(indices.length < count && { total: count }),
  }
}
