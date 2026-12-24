"use client"

import * as React from "react"
import { cn } from "cn"

import { CHART_LABEL_GAP } from "@/registry/bases/__base__/lib/chart-cartesian-model"
import {
  type ChartCurve,
  type ChartStack,
  getAreaPath,
  getLineChartModel,
  getLinePath,
  getLineTable,
  getLineTooltip,
  interpolateLineSeries,
  type LineSeriesGeometry,
} from "@/registry/bases/__base__/lib/chart-line-model"
import {
  type ChartActive,
  type ChartConfig,
  type ChartDatum,
  getChartSeries,
  getNearestIndex,
} from "@/registry/bases/__base__/lib/chart-model"
import {
  ChartAxis,
  ChartCrosshair,
  ChartDataTable,
  ChartDot,
  ChartEmpty,
  ChartEnds,
  ChartGrid,
  ChartInspector,
  ChartLegend,
  ChartTooltip,
  getChartColor,
  useChartDrawOrder,
  useChartLegendState,
  useChartPresence,
  useChartReveal,
  useChartSize,
  useChartTween,
} from "@/registry/bases/__base__/ui/chart-kit"

// The plot Area Chart and Line Chart share: gridlines and axes, a line per
// series (with a fading wash under it for areas), the crosshair, dots and
// tooltip at the inspected index, the legend and the hidden table. Lines
// reveal from the start edge the first time the chart is on screen and morph
// point by point when the data, the stacking or the visible series change.

type ChartLinePlotProps<TDatum extends ChartDatum> = {
  variant: "area" | "line"
  data: readonly TDatum[]
  config: ChartConfig
  /** The field each datum is placed by along the index axis. */
  index: keyof TDatum & string
  /** The chart's accessible name. */
  label: string
  curve?: ChartCurve
  stack?: ChartStack
  formatValue?: (value: number, key: string) => string
  formatIndex?: (value: string, datum: TDatum) => string
  legend?: boolean
  /**
   * No axes or gridlines, only the first and last labels under the plot: for
   * charts in small cards. Horizontal bars keep their labels.
   */
  minimal?: boolean
  tooltip?: boolean
  animate?: boolean
  loading?: boolean
  empty?: React.ReactNode
  onActiveChange?: (active: ChartActive<TDatum> | null) => void
  plotClassName?: string
} & Omit<React.ComponentProps<"div">, "children">

const FALLBACK_SIZE = { width: 480, height: 240 }
const NO_SERIES: LineSeriesGeometry[] = []

function getSeriesKey(item: LineSeriesGeometry) {
  return item.key
}

function toSvgId(id: string) {
  return id.replace(/[^a-zA-Z0-9_-]/g, "")
}

/** Every series' wash and line, clipped to the draw-in. Memoized: the
 * crosshair, dots and tooltip moving don't rebuild every path. */
const ChartLineSeries = React.memo(function ChartLineSeries({
  id,
  variant,
  series,
  positions,
  curve,
  spotlight,
}: {
  id: string
  variant: "area" | "line"
  series: readonly LineSeriesGeometry[]
  positions: readonly number[]
  curve: ChartCurve
  spotlight: string | null
}) {
  return (
    <g clipPath={`url(#${id}-reveal)`}>
      {/* Every wash first, then every line, so no wash covers a line. */}
      {variant === "area" &&
        series.map((item) => (
          <path
            key={item.key}
            data-slot="chart-area"
            data-leaving={item.isLeaving || undefined}
            data-dimmed={
              (!item.isLeaving &&
                spotlight !== null &&
                spotlight !== item.key) ||
              undefined
            }
            className="cn-chart-series"
            d={getAreaPath(positions, item.top, item.bottom, curve)}
            fill={`url(#${id}-fill-${toSvgId(item.key)})`}
          />
        ))}
      {series.map((item) => (
        <path
          key={item.key}
          data-slot="chart-series"
          data-leaving={item.isLeaving || undefined}
          data-dimmed={
            (!item.isLeaving && spotlight !== null && spotlight !== item.key) ||
            undefined
          }
          className="cn-chart-series"
          d={getLinePath(positions, item.top, curve)}
          fill="none"
          stroke={getChartColor(item.paint)}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray={item.dashed ? "4 4" : undefined}
        />
      ))}
    </g>
  )
})

function ChartLinePlot<TDatum extends ChartDatum>({
  variant,
  data,
  config,
  index,
  label,
  curve = "smooth",
  stack = "none",
  formatValue,
  formatIndex,
  legend,
  minimal = false,
  tooltip = true,
  animate = true,
  loading = false,
  empty,
  onActiveChange,
  className,
  plotClassName,
  ...props
}: ChartLinePlotProps<TDatum>) {
  const id = toSvgId(React.useId())
  const { ref: plotRef, size, fontSize } = useChartSize<HTMLDivElement>()
  const { hidden, toggle, spotlight, setSpotlight } =
    useChartLegendState(config)
  const [active, setActive] = React.useState<number | null>(null)

  const allSeries = React.useMemo(() => getChartSeries(config), [config])
  const model = React.useMemo(
    () =>
      getLineChartModel({
        data,
        config,
        index,
        size: size ?? FALLBACK_SIZE,
        fontSize,
        stack,
        hidden,
        formatIndex,
        minimal,
      }),
    [data, config, index, size, fontSize, stack, hidden, formatIndex, minimal]
  )
  // A new token whenever the data changes rather than the size: the series
  // morph on the first, and jump on the second.
  const dataVersion = React.useMemo(
    () => ({ data, config, stack, hidden }),
    [data, config, stack, hidden]
  )
  const reveal = useChartReveal(plotRef, animate)
  const series = useChartTween(
    plotRef,
    size ? model.series : NO_SERIES,
    interpolateLineSeries,
    animate ? dataVersion : null
  )

  const drawnSeries = useChartDrawOrder(series, getSeriesKey)

  const activeIndex = active !== null && active < data.length ? active : null
  // The readout outlives inspection by the tooltip role's exit, to fade out.
  const shown = useChartPresence(plotRef, activeIndex)
  const shownIndex =
    shown.value !== null && shown.value < data.length ? shown.value : null
  const content =
    shownIndex === null ? null : getLineTooltip(model, shownIndex, formatValue)
  const table = React.useMemo(
    () => getLineTable(model, formatValue),
    [model, formatValue]
  )

  const inspect = (next: number | null) => {
    setActive(next)
    const datum = next === null ? undefined : data[next]
    onActiveChange?.(
      next === null || datum === undefined ? null : { index: next, datum }
    )
  }

  const { plot, valueTicks } = model.layout
  const isEmpty = data.length === 0
  const showLegend = legend ?? allSeries.length > 1
  const revealWidth =
    reveal >= 1 ? (size?.width ?? 0) : plot.x + plot.width * reveal
  const activeTops =
    shownIndex === null
      ? []
      : series
          .filter((item) => !item.isLeaving)
          .map((item) => ({ item, top: item.top[shownIndex] }))
          .filter(
            (entry): entry is { item: LineSeriesGeometry; top: number } =>
              entry.top !== null && entry.top !== undefined
          )
  const shownX = shownIndex === null ? undefined : model.positions[shownIndex]
  const anchor =
    shownX === undefined
      ? null
      : {
          x: shownX,
          y: activeTops.length
            ? Math.min(...activeTops.map((entry) => entry.top))
            : plot.y + plot.height / 2,
        }

  return (
    <div
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      className={cn("flex flex-col", className)}
      {...props}
    >
      <div
        ref={plotRef}
        data-slot="chart-plot"
        className={cn("cn-chart-plot relative min-h-0 flex-1", plotClassName)}
      >
        {size && !isEmpty && (
          <svg
            aria-hidden
            width={size.width}
            height={size.height}
            className="absolute inset-0 overflow-visible"
          >
            <defs>
              {variant === "area" &&
                series.map((item) => (
                  <linearGradient
                    key={item.key}
                    id={`${id}-fill-${toSvgId(item.key)}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0"
                      stopColor={getChartColor(item.paint)}
                      stopOpacity={stack === "none" ? 0.24 : 0.34}
                    />
                    <stop
                      offset="1"
                      stopColor={getChartColor(item.paint)}
                      stopOpacity={stack === "none" ? 0 : 0.14}
                    />
                  </linearGradient>
                ))}
              <clipPath id={`${id}-reveal`}>
                <rect
                  x={0}
                  y={-8}
                  width={revealWidth}
                  height={size.height + 16}
                />
              </clipPath>
            </defs>
            <ChartGrid
              ticks={valueTicks}
              start={plot.x}
              end={plot.x + plot.width}
            />
            <ChartAxis
              side="start"
              ticks={valueTicks}
              offset={plot.x - CHART_LABEL_GAP}
            />
            <ChartAxis
              side="bottom"
              offset={plot.y + plot.height + CHART_LABEL_GAP}
              ticks={model.labelIndices.flatMap((index) => {
                const position = model.positions[index]
                const label = model.labels[index]
                return position === undefined || label === undefined
                  ? []
                  : [{ position, label }]
              })}
            />
            <ChartLineSeries
              id={id}
              variant={variant}
              series={drawnSeries}
              positions={model.positions}
              curve={curve}
              spotlight={spotlight}
            />
            {shownX !== undefined && (
              <ChartCrosshair
                x={shownX}
                top={plot.y}
                bottom={plot.y + plot.height}
                leaving={shown.isLeaving}
              />
            )}
            {shownX !== undefined &&
              activeTops.map(({ item, top }) => (
                <ChartDot
                  key={item.key}
                  point={{ x: shownX, y: top }}
                  color={getChartColor(item.paint)}
                  leaving={shown.isLeaving}
                />
              ))}
          </svg>
        )}
        {isEmpty && <ChartEmpty loading={loading}>{empty}</ChartEmpty>}
        {tooltip && size && content && anchor && (
          <ChartTooltip
            content={content}
            anchor={anchor}
            frame={size}
            leaving={shown.isLeaving}
          />
        )}
        {!isEmpty && (
          <ChartInspector
            label={label}
            count={data.length}
            active={activeIndex}
            onActiveChange={inspect}
            getIndexAt={(point) => getNearestIndex(model.positions, point.x)}
            valueText={
              activeIndex !== null && content
                ? `${content.title}: ${content.rows
                    .map((row) => `${row.label} ${row.value}`)
                    .join(", ")}`
                : undefined
            }
          />
        )}
      </div>
      {minimal && (!isEmpty || loading) && <ChartEnds labels={model.labels} />}
      {showLegend && (
        <ChartLegend
          series={allSeries}
          hidden={hidden}
          onToggle={toggle}
          onSpotlight={setSpotlight}
          shape={variant === "area" ? "square" : "line"}
        />
      )}
      <ChartDataTable label={label} table={table} />
    </div>
  )
}

export { ChartLinePlot, type ChartLinePlotProps }
