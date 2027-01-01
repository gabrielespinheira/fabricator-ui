// A plot of rows along an index axis, each with a value per series: what Line
// Chart, Area Chart and a Chart Plot of an app's own marks are laid out by.
// Rows sit evenly or at their date, values stack or don't, and everything is
// in pixels, so a renderer only joins points, and two datasets of the same
// length morph point by point.

import {
  type CartesianLayout,
  type ChartIndexAxis,
  type ChartRect,
  getCartesianLayout,
  getPointPositions,
  getRowAxis,
  getWidestLabel,
} from "./chart-cartesian-model"
import {
  type ChartConfig,
  type ChartDatum,
  type ChartDomain,
  type ChartPaint,
  type ChartSize,
  type ChartTableData,
  type ChartTooltipContent,
  estimateTextWidth,
  formatChartNumber,
  formatChartPercent,
  getChartExtent,
  getChartSeries,
  getChartTableIndices,
  getIndexLabelIndices,
  getNearestIndex,
  interpolateNumber,
  MISSING_VALUE,
  readChartNumber,
  toChartText,
} from "./chart-model"
import {
  type ChartTimes,
  getTimeOn,
  getTimeRows,
  getTimeTicks,
  getTimeTitle,
} from "./chart-time-model"

export type ChartStack = "none" | "stacked" | "expand"

/** Rows side by side, or each at its date. */
export type ChartScale = "even" | "time"

export type LineSeriesGeometry = {
  key: string
  label: string
  paint: ChartPaint
  dashed: boolean
  /** The datum's value at each index, null for a gap. */
  values: (number | null)[]
  /** The line, in pixels: the value, or the running total when stacked. */
  top: (number | null)[]
  /** The area's lower edge: the zero line, or the series below. */
  bottom: number[]
  /** Set while a hidden series shrinks away. */
  isLeaving?: boolean
}

export type LineChartModel = {
  layout: CartesianLayout
  positions: number[]
  /** Every row's label. Long data is cheaper read one at a time. */
  labels: string[]
  getLabel: (position: number) => string
  /** The rows labelled on an even axis, thinned so none collide. */
  labelIndices: number[]
  /** The labels under the plot and where each goes. */
  indexTicks: { position: number; label: string }[]
  /** Finds a place on the index axis for an app's own marks. */
  indexAxis: ChartIndexAxis
  series: LineSeriesGeometry[]
  /** The zero line, in pixels, or the plot's edge nearest to it. */
  baseline: number
  stack: ChartStack
}

/** The rows a plot draws, in order, and their dates on a time axis. */
export type ChartRows<TDatum> = {
  data: readonly TDatum[]
  /** Each row's place in the data given, or null when nothing moved. */
  order: number[] | null
  time: ChartTimes | null
}

/** Reads the rows once per data, apart from laying them out per size. */
export function getChartRows<TDatum extends ChartDatum>(
  data: readonly TDatum[],
  index: string,
  scale: ChartScale
): ChartRows<TDatum> {
  return scale === "time"
    ? getTimeRows(data, index)
    : { data, order: null, time: null }
}

export function getLineChartModel<TDatum extends ChartDatum>({
  data,
  config,
  index,
  size,
  fontSize,
  stack = "none",
  hidden,
  formatIndex,
  minimal = false,
  domain,
  time = null,
  locale = "en-US",
  weekStart = 0,
  isZoneKnown = true,
}: {
  data: readonly TDatum[]
  config: ChartConfig
  index: string
  size: ChartSize
  fontSize: number
  stack?: ChartStack
  hidden?: ReadonlySet<string>
  formatIndex?: (value: string, datum: TDatum) => string
  /** No axes or gridlines; the chart writes its first and last labels. */
  minimal?: boolean
  /** The value axis's ends, in the values' unit, or shares when expanded. */
  domain?: ChartDomain
  /** Each row's date, from `getChartRows`; without it the rows sit evenly. */
  time?: ChartTimes | null
  /** What a time axis is written in. */
  locale?: string
  /** The day its weeks start on, 0 for Sunday. */
  weekStart?: number
  /** False on a server, which can't tell a viewer's local time. */
  isZoneKnown?: boolean
}): LineChartModel {
  const count = data.length
  const getTitle = (at: number, text: string) =>
    time && (time.isCalendar || isZoneKnown)
      ? getTimeTitle(at, time, locale)
      : text
  const readLabel = (datum: TDatum, position: number) => {
    const value = datum[index]
    const text =
      time && value instanceof Date ? value.toISOString() : toChartText(value)
    if (formatIndex) return formatIndex(text, datum)
    const at = time?.values[position]
    return at === undefined ? text : getTitle(at, text)
  }
  // Written when it is read: a long axis shows a handful of its labels, and an
  // app's `formatIndex` can cost more than the rest of the chart.
  const written: string[] = []
  const getLabel = (position: number) => {
    const known = written[position]
    if (known !== undefined) return known
    const datum = data[position]
    const label = datum === undefined ? "" : readLabel(datum, position)
    written[position] = label
    return label
  }

  const columns = getChartSeries(config, hidden).map((item) => ({
    item,
    values: data.map((datum) => readChartNumber(datum, item.key)),
  }))
  const ranges = getStackedRanges(
    columns.map((column) => column.values),
    stack,
    count
  )
  const [min, max] =
    stack === "expand"
      ? [0, 1]
      : getChartExtent(
          ranges
            ? ranges.map((range) => range.high)
            : columns.map((column) => column.values),
          0,
          0
        )
  const frame = {
    size,
    min,
    max,
    fontSize,
    valueFormat: stack === "expand" ? ("percent" as const) : undefined,
    minimal,
    domain,
  }

  const even = () => {
    const ends = count > 0 ? [getLabel(0), getLabel(count - 1)] : []
    const layout = getCartesianLayout({
      ...frame,
      labels: ends,
      edgeLabels: true,
    })
    const { plot } = layout
    const positions = getPointPositions(count, plot.x, plot.width)
    const labelIndices = minimal
      ? []
      : getEvenLabelIndices({ count, width: plot.width, fontSize, getLabel })
    return {
      layout,
      positions,
      labelIndices,
      indexTicks: labelIndices.map((position) => ({
        position: positions[position] ?? 0,
        label: getLabel(position),
      })),
      indexAxis: getRowAxis({ data, index, positions, getLabel }),
    }
  }

  const dated = (times: ChartTimes) => {
    const start = times.values[0] ?? 0
    const end = times.values.at(-1) ?? start
    const rough = getCartesianLayout({ ...frame, labels: [] })
    const place = ({ plot }: CartesianLayout, at: number) =>
      end === start
        ? plot.x + plot.width / 2
        : plot.x + ((at - start) / (end - start)) * plot.width
    const ticks =
      minimal || count === 0
        ? []
        : getTimeTicks({
            start,
            end,
            width: rough.plot.width,
            fontSize,
            isCalendar: times.isCalendar,
            locale,
            weekStart,
          })
    // The first and last labels can reach past the plot, which makes room.
    const reach = ticks.map((tick) => ({
      at: place(rough, tick.at),
      half: estimateTextWidth(tick.label, fontSize) / 2 + 4,
    }))
    const first = reach[0]
    const last = reach.at(-1)
    const layout = getCartesianLayout({
      ...frame,
      labels: [],
      edges: [
        first ? first.half - (first.at - rough.plot.x) : 0,
        last ? last.half - (rough.plot.x + rough.plot.width - last.at) : 0,
      ],
    })
    return {
      layout,
      positions: times.values.map((at) => place(layout, at)),
      labelIndices: [],
      indexTicks: ticks.map((tick) => ({
        position: place(layout, tick.at),
        label: tick.label,
      })),
      indexAxis: {
        toPosition: (value: unknown) => {
          const at = getTimeOn(value, times)
          if (at === null) return null
          return end === start && at !== start ? null : place(layout, at)
        },
        toLabel: (value: unknown) => {
          const at = getTimeOn(value, times)
          return getTitle(at ?? 0, toChartText(value))
        },
      },
    }
  }

  const axis = time ? dated(time) : even()
  const { plot, scale } = axis.layout
  const baseline = Math.min(
    Math.max(scale.toPixel(0), plot.y),
    plot.y + plot.height
  )
  const flat = ranges ? null : Array.from({ length: count }, () => baseline)

  return {
    ...axis,
    get labels() {
      return Array.from({ length: count }, (_, position) => getLabel(position))
    },
    getLabel,
    baseline,
    stack,
    series: columns.map(({ item, values }, position) => {
      const range = ranges?.[position]
      return {
        ...item,
        values,
        top: range
          ? range.high.map(scale.toPixel)
          : values.map((value) =>
              value === null ? null : scale.toPixel(value)
            ),
        bottom: range ? range.low.map(scale.toPixel) : (flat ?? []),
      }
    }),
  }
}

/** Each series from the total below it to its own, or null unstacked. */
function getStackedRanges(
  lists: readonly (readonly (number | null)[])[],
  stack: ChartStack,
  count: number
) {
  if (stack === "none") return null
  const wholes = Array.from({ length: count }, (_, position) =>
    stack === "expand"
      ? lists.reduce(
          (sum, list) => sum + Math.max(0, list[position] ?? 0),
          0
        ) || 1
      : 1
  )
  let below: number[] = Array.from({ length: count }, () => 0)
  return lists.map((list) => {
    const low = below
    below = low.map((value, position) => value + (list[position] ?? 0))
    const toShare = (value: number, position: number) =>
      value / (wholes[position] ?? 1)
    return { low: low.map(toShare), high: below.map(toShare) }
  })
}

/**
 * The rows an even axis labels. Every label is measured up to a year or so of
 * them; past that a spread stands for the rest, then the ones it picks are
 * measured themselves.
 */
function getEvenLabelIndices({
  count,
  width,
  fontSize,
  getLabel,
}: {
  count: number
  width: number
  fontSize: number
  getLabel: (position: number) => string
}) {
  const pick = (labelWidth: number) =>
    getIndexLabelIndices(count, width + labelWidth, labelWidth + 12)
  const widest = getWidestLabel(
    getChartTableIndices(count).map(getLabel),
    fontSize
  )
  const picked = pick(widest)
  const shown = getWidestLabel(picked.map(getLabel), fontSize)
  return shown > widest ? pick(shown) : picked
}

/**
 * How much of the width of `rect` the series run through: joined as lines, or
 * as a point at each row for a plot whose marks are the app's.
 */
export function getSeriesCover(
  { positions, series }: Pick<LineChartModel, "positions" | "series">,
  rect: ChartRect,
  isJoined: boolean
) {
  const right = rect.x + rect.width
  const bottom = rect.y + rect.height
  const nearest = getNearestIndex(positions, rect.x)
  if (nearest < 0) return 0
  let cover = 0
  for (const { top } of series) {
    for (let at = Math.max(0, nearest - 1); at < positions.length; at++) {
      const x = positions[at] ?? 0
      if (x > right) break
      const y = top[at]
      if (y === null || y === undefined) continue
      const next = top[at + 1]
      const nextX = positions[at + 1]
      if (
        !isJoined ||
        next === null ||
        next === undefined ||
        nextX === undefined
      ) {
        if (x >= rect.x && y >= rect.y - 4 && y <= bottom + 4) cover += 8
        continue
      }
      // The part of this segment over the rectangle's width.
      const from = Math.max(x, rect.x)
      const to = Math.min(nextX, right)
      if (to <= from) continue
      const yAt = (place: number) =>
        y + ((next - y) * (place - x)) / (nextX - x)
      const start = yAt(from)
      const end = yAt(to)
      if (Math.max(start, end) < rect.y || Math.min(start, end) > bottom) {
        continue
      }
      cover += to - from
    }
  }
  return cover
}

function blendTop(
  from: readonly (number | null)[],
  to: readonly (number | null)[],
  progress: number
) {
  return to.map((value, position) => {
    const start = from[position]
    if (value === null || start === null || start === undefined) return value
    return interpolateNumber(start, value, progress)
  })
}

function blendBottom(
  from: readonly number[],
  to: readonly number[],
  progress: number
) {
  return to.map((value, position) =>
    interpolateNumber(from[position] ?? value, value, progress)
  )
}

/**
 * The series between two layouts of the same points. A series that appears
 * grows from its bottom edge; one that leaves shrinks into it and is marked
 * `isLeaving` so the renderer can fade it. Null when the point counts differ:
 * there is nothing to morph, so the chart redraws.
 */
export function interpolateLineSeries(
  from: readonly LineSeriesGeometry[],
  to: readonly LineSeriesGeometry[],
  progress: number
): LineSeriesGeometry[] | null {
  const length = to[0]?.top.length ?? from[0]?.top.length ?? 0
  const all = [...from, ...to]
  if (all.some((series) => series.top.length !== length)) return null

  const previous = new Map(from.map((series) => [series.key, series]))
  const next = new Map(to.map((series) => [series.key, series]))

  const staying = to.map((end) => {
    const start = previous.get(end.key)
    if (!start) {
      return { ...end, top: blendTop(end.bottom, end.top, progress) }
    }
    return {
      ...end,
      top: blendTop(start.top, end.top, progress),
      bottom: blendBottom(start.bottom, end.bottom, progress),
    }
  })
  const leaving = from
    .filter((start) => !next.has(start.key))
    .map((start) => ({
      ...start,
      isLeaving: true,
      top: blendTop(start.top, start.bottom, progress),
    }))
  return [...staying, ...leaving]
}

function formatDefault(value: number) {
  return formatChartNumber(value)
}

/** Every visible series at one index, in config order. */
export function getLineTooltip(
  model: LineChartModel,
  position: number,
  formatValue: (value: number, key: string) => string = formatDefault
): ChartTooltipContent {
  const total = model.series.reduce(
    (sum, series) => sum + Math.max(0, series.values[position] ?? 0),
    0
  )
  return {
    title: model.getLabel(position),
    rows: model.series.map((series) => {
      const value = series.values[position]
      const text =
        value === null || value === undefined
          ? MISSING_VALUE
          : model.stack === "expand"
            ? `${formatValue(value, series.key)} · ${formatChartPercent(total ? value / total : 0)}`
            : formatValue(value, series.key)
      return {
        key: series.key,
        label: series.label,
        paint: series.paint,
        dashed: series.dashed,
        value: text,
      }
    }),
  }
}

/**
 * The data as a table: a row per index, a column per series. Long data gives
 * an even spread of its rows, and says how many there are.
 */
export function getLineTable(
  model: LineChartModel,
  formatValue: (value: number, key: string) => string = formatDefault
): ChartTableData {
  const count = model.positions.length
  const indices = getChartTableIndices(count)
  return {
    columns: model.series.map((series) => series.label),
    rows: indices.map((position) => ({
      header: model.getLabel(position),
      cells: model.series.map((series) => {
        const value = series.values[position] ?? null
        return value === null ? MISSING_VALUE : formatValue(value, series.key)
      }),
    })),
    ...(indices.length < count && { total: count }),
  }
}
