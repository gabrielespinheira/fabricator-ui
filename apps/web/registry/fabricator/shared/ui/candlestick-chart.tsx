"use client"

import * as React from "react"
import { cn } from "cn"

import {
  type Candle,
  type CandlestickConfig,
  formatCandlestickValue,
  getCandleBody,
  getCandlestickChartModel,
  getCandlestickCover,
  getCandlestickTable,
  getCandlestickTooltip,
  getCandleVolume,
  getCandleWickX,
  getLastCloseMark,
  interpolateCandles,
  revealCandle,
} from "@/registry/bases/__base__/lib/chart-candlestick-model"
import { CHART_LABEL_GAP } from "@/registry/bases/__base__/lib/chart-cartesian-model"
import {
  CHART_LABELS,
  type ChartLabels,
} from "@/registry/bases/__base__/lib/chart-labels"
import {
  type ChartActive,
  type ChartDatum,
  type ChartDomain,
  type ChartTooltipState,
  getNearestIndex,
  getStaggeredProgress,
  getTooltipText,
} from "@/registry/bases/__base__/lib/chart-model"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import {
  ChartAxis,
  ChartCrosshair,
  ChartDataTable,
  ChartEmpty,
  ChartGrid,
  ChartInspector,
  ChartReadout,
  getChartColor,
  useChartDomain,
  useChartDrawOrder,
  useChartPresence,
  useChartReveal,
  useChartSize,
  useChartTween,
} from "@/registry/bases/__base__/ui/chart-kit"
import {
  ChartLayers,
  ChartLayersProvider,
  type ChartPlotFrame,
  ChartReferences,
} from "@/registry/bases/__base__/ui/chart-layers"

// Open, high, low and close per period: a body from the open to the close
// and a wick from the low to the high, rising periods in the success colour
// and falling ones in destructive. Volume runs along the bottom, a dashed
// line marks the latest close with its price at the end, and the crosshair
// and tooltip read the inspected period. Bodies grow from their open the
// first time the chart is on screen; when a period is added and the oldest
// dropped, the candles slide along.

type CandlestickChartProps<TDatum extends ChartDatum> = {
  /** Rows with `open`, `high`, `low`, `close` and optionally `volume`. */
  data: readonly TDatum[]
  /** The field naming each period. */
  index: keyof TDatum & string
  /** The chart's accessible name. */
  label: string
  /** Names and colours for rising and falling periods. */
  config?: CandlestickConfig
  /** The volume band; on when the data has volume. */
  volume?: boolean
  /** The price axis's ends. One left `"auto"` is worked out from the data. */
  domain?: ChartDomain
  /** Formats prices (keys `open`, `high`, `low`, `close`) and `volume`. */
  formatValue?: (value: number, key: string) => string
  formatIndex?: (value: string, datum: TDatum) => string
  /** Draws what's inside the tooltip; nothing returned shows no tooltip. */
  renderTooltip?: (state: ChartTooltipState<TDatum>) => React.ReactNode
  /** Names the up and down colours under the plot. */
  legend?: boolean
  tooltip?: boolean
  animate?: boolean
  loading?: boolean
  empty?: React.ReactNode
  onActiveChange?: (active: ChartActive<TDatum> | null) => void
  labels?: Partial<ChartLabels>
  /** Reference lines and areas, and layers of your own marks. */
  children?: React.ReactNode
} & Omit<React.ComponentProps<"div">, "children">

const FALLBACK_SIZE = { width: 480, height: 240 }
const NO_CANDLES: Candle[] = []

function getCandleId(candle: Candle) {
  return candle.id
}
const DIRECTIONS = ["up", "down"] as const

function toSvgId(id: string) {
  return id.replace(/[^a-zA-Z0-9_-]/g, "")
}

/** The candles and their volume, clipped to the plot. Memoized: the
 * crosshair and tooltip moving don't redraw every candle. */
const CandlestickCandles = React.memo(function CandlestickCandles({
  candles,
  clipId,
}: {
  candles: readonly Candle[]
  clipId: string
}) {
  return (
    <g clipPath={`url(#${clipId})`}>
      {candles.map((candle) => {
        const color = getChartColor(candle.paint)
        const body = getCandleBody(candle)
        const bar = getCandleVolume(candle)
        const wick = getCandleWickX(candle)
        return (
          <g
            key={candle.id}
            data-slot="candlestick-chart-candle"
            data-direction={candle.direction}
            data-leaving={candle.isLeaving || undefined}
            className="cn-candlestick-chart-candle"
            fill={color}
            stroke={color}
          >
            {bar && (
              <rect
                data-slot="candlestick-chart-volume"
                className="cn-candlestick-chart-volume"
                x={bar.x}
                y={bar.y}
                width={bar.width}
                height={bar.height}
                strokeWidth={0}
              />
            )}
            <line
              data-slot="candlestick-chart-wick"
              x1={wick}
              x2={wick}
              y1={candle.high}
              y2={candle.low}
              strokeWidth={1}
            />
            <rect
              data-slot="candlestick-chart-body"
              x={body.x}
              y={body.y}
              width={body.width}
              height={body.height}
              strokeWidth={0}
            />
          </g>
        )
      })}
    </g>
  )
})

function CandlestickChart<TDatum extends ChartDatum>({
  data,
  index,
  label,
  config,
  volume,
  domain: ownDomain,
  formatValue,
  formatIndex,
  renderTooltip,
  legend = false,
  tooltip = true,
  animate = true,
  loading = false,
  empty,
  onActiveChange,
  labels: ownLabels,
  children,
  className,
  ...props
}: CandlestickChartProps<TDatum>) {
  const id = toSvgId(React.useId())
  const { ref: plotRef, size, fontSize } = useChartSize<HTMLDivElement>()
  const [active, setActive] = React.useState<number | null>(null)
  const labels = useLabels(CHART_LABELS, ownLabels)
  const domain = useChartDomain(ownDomain)

  const model = React.useMemo(
    () =>
      getCandlestickChartModel({
        data,
        index,
        size: size ?? FALLBACK_SIZE,
        fontSize,
        config,
        volume,
        formatValue,
        formatIndex,
        domain,
      }),
    [
      data,
      index,
      size,
      fontSize,
      config,
      volume,
      formatValue,
      formatIndex,
      domain,
    ]
  )
  // A new token whenever the data changes rather than the size: candles
  // slide on the first, and jump on the second.
  const dataVersion = React.useMemo(
    () => ({ data, config, volume, domain }),
    [data, config, volume, domain]
  )
  const reveal = useChartReveal(plotRef, animate)
  const candles = useChartTween(
    plotRef,
    size ? model.candles : NO_CANDLES,
    interpolateCandles,
    animate ? dataVersion : null
  )

  const activeIndex = active !== null && active < data.length ? active : null
  // The readout outlives inspection by the tooltip role's exit, to fade out.
  const readout = useChartPresence(plotRef, activeIndex)
  const shownIndex =
    readout.value !== null && readout.value < data.length ? readout.value : null
  const shownDatum = shownIndex === null ? undefined : data[shownIndex]
  const content =
    shownIndex === null
      ? null
      : getCandlestickTooltip(model, shownIndex, formatValue)
  const table = React.useMemo(
    () => getCandlestickTable(model, formatValue),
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
  const { price } = model
  const frame = React.useMemo<ChartPlotFrame>(
    () => ({
      plot: model.price,
      indexPlot: model.layout.plot,
      size: size ?? FALLBACK_SIZE,
      fontSize,
      orientation: "vertical",
      step: model.step,
      toX: model.indexAxis.toPosition,
      toY: model.layout.scale.toPixel,
      formatIndex: model.indexAxis.toLabel,
      formatValue: (value) =>
        (formatValue ?? formatCandlestickValue)(value, "close"),
      getCover: (rect) => getCandlestickCover(model.candles, rect),
      positions: model.centers,
      data,
      series: [],
      labels,
    }),
    [model, size, fontSize, formatValue, data, labels]
  )
  const isEmpty = data.length === 0
  const hasLayers =
    !isEmpty &&
    children !== undefined &&
    children !== null &&
    children !== false
  const shown = React.useMemo(
    () =>
      candles.map((candle) =>
        revealCandle(
          candle,
          getStaggeredProgress(reveal, candle.index, data.length)
        )
      ),
    [candles, reveal, data.length]
  )
  const drawnCandles = useChartDrawOrder(shown, getCandleId)
  const mark = getLastCloseMark(model, shown)
  // The crosshair and the tooltip sit on the candle as drawn now, so during
  // a morph they travel with it instead of arriving first.
  const drawnCandle =
    shownIndex === null
      ? undefined
      : shown.find((candle) => candle.index === shownIndex && !candle.isLeaving)
  const shownX =
    shownIndex === null
      ? undefined
      : (drawnCandle?.x ?? model.centers[shownIndex])
  const anchor =
    shownX === undefined
      ? null
      : {
          x: shownX,
          y: drawnCandle ? drawnCandle.high : price.y + price.height / 2,
        }

  return (
    <ChartLayersProvider frame={frame} activeIndex={activeIndex}>
      <div
        data-slot="candlestick-chart"
        data-loading={loading || undefined}
        aria-busy={loading || undefined}
        className={cn("cn-candlestick-chart flex flex-col", className)}
        {...props}
      >
        <div
          ref={plotRef}
          data-slot="chart-plot"
          className="cn-chart-plot relative min-h-0 flex-1"
        >
          {size && !isEmpty && (
            <svg
              aria-hidden
              width={size.width}
              height={size.height}
              className="absolute inset-0 overflow-visible"
            >
              <defs>
                {/* Candles sliding in or out disappear at the plot's edges. */}
                <clipPath id={`${id}-plot`}>
                  <rect
                    x={plot.x}
                    y={0}
                    width={plot.width}
                    height={size.height}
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
                ticks={model.labelIndices.flatMap((position) => {
                  const center = model.centers[position]
                  const tick = model.labels[position]
                  return center === undefined || tick === undefined
                    ? []
                    : [{ position: center, label: tick }]
                })}
              />
              {hasLayers && <ChartLayers pass="behind">{children}</ChartLayers>}
              <CandlestickCandles
                candles={drawnCandles}
                clipId={`${id}-plot`}
              />
              {hasLayers && <ChartLayers pass="front">{children}</ChartLayers>}
              {mark && (
                <g data-slot="candlestick-chart-last-close">
                  <line
                    className="cn-candlestick-chart-last-line"
                    x1={plot.x}
                    x2={mark.pill.x}
                    y1={Math.round(mark.y) + 0.5}
                    y2={Math.round(mark.y) + 0.5}
                    strokeDasharray="2 3"
                  />
                  <rect
                    className="cn-candlestick-chart-last-pill"
                    x={mark.pill.x}
                    y={mark.pill.y}
                    width={mark.pill.width}
                    height={mark.pill.height}
                    rx={mark.pill.height / 2}
                  />
                  <text
                    className="cn-candlestick-chart-last-label"
                    x={mark.pill.x + mark.pill.width / 2}
                    y={mark.pill.y + mark.pill.height / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {mark.label}
                  </text>
                </g>
              )}
              {shownX !== undefined && (
                <ChartCrosshair
                  x={shownX}
                  top={plot.y}
                  bottom={plot.y + plot.height}
                  leaving={readout.isLeaving}
                />
              )}
            </svg>
          )}
          {isEmpty && (
            <ChartEmpty loading={loading} labels={labels}>
              {empty}
            </ChartEmpty>
          )}
          {tooltip &&
            size &&
            content &&
            anchor &&
            shownIndex !== null &&
            shownDatum !== undefined && (
              <ChartReadout
                index={shownIndex}
                datum={shownDatum}
                content={content}
                renderTooltip={renderTooltip}
                anchor={anchor}
                frame={size}
                leaving={readout.isLeaving}
              />
            )}
          {!isEmpty && (
            <ChartInspector
              label={label}
              count={data.length}
              active={activeIndex}
              onActiveChange={inspect}
              getIndexAt={(point) => getNearestIndex(model.centers, point.x)}
              valueText={
                activeIndex !== null && content
                  ? getTooltipText(content)
                  : undefined
              }
              aria-describedby={hasLayers ? `${id}-references` : undefined}
              labels={labels}
            />
          )}
        </div>
        {legend && (
          <ul
            data-slot="candlestick-chart-legend"
            aria-label="Candles"
            className="cn-candlestick-chart-legend flex flex-wrap items-center"
          >
            {DIRECTIONS.map((direction) => (
              <li
                key={direction}
                data-slot="candlestick-chart-legend-item"
                className="cn-candlestick-chart-legend-item inline-flex items-center"
              >
                <span
                  data-slot="candlestick-chart-legend-key"
                  className="cn-candlestick-chart-legend-key"
                  style={{
                    color: getChartColor(model.directions[direction].paint),
                  }}
                />
                {model.directions[direction].label}
              </li>
            ))}
          </ul>
        )}
        {hasLayers && (
          <ChartReferences id={`${id}-references`}>{children}</ChartReferences>
        )}
        <ChartDataTable label={label} table={table} labels={labels} />
      </div>
    </ChartLayersProvider>
  )
}

export { CandlestickChart, type CandlestickChartProps }
