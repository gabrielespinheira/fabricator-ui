import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { View, type ViewProps } from "react-native"
import Svg, {
  ClipPath,
  Defs,
  G,
  Line,
  Rect,
  Text as SvgText,
} from "react-native-svg"
import { useResolveClassNames } from "uniwind"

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
} from "@/registry/fabricator/shared/lib/chart-candlestick-model"
import { CHART_LABEL_GAP } from "@/registry/fabricator/shared/lib/chart-cartesian-model"
import {
  CHART_LABELS,
  type ChartLabels,
} from "@/registry/fabricator/shared/lib/chart-labels"
import {
  type ChartActive,
  type ChartDatum,
  type ChartDomain,
  type ChartTooltipState,
  getNearestIndex,
  getStaggeredProgress,
  getTooltipText,
} from "@/registry/fabricator/shared/lib/chart-model"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import {
  ChartAxis,
  ChartCrosshair,
  ChartDataTable,
  ChartDimmable,
  ChartEmpty,
  ChartGrid,
  ChartInspector,
  ChartReadout,
  ChartRevealFade,
  getChartColor,
  useChartColors,
  useChartDomain,
  useChartDrawOrder,
  useChartReveal,
  useChartSize,
  useChartTween,
} from "@/registry/native/ui/chart-kit"
import {
  ChartLayers,
  ChartLayersProvider,
  type ChartPlotFrame,
  ChartReferences,
  getChartCanvas,
} from "@/registry/native/ui/chart-layers"
import { Text } from "@/registry/native/ui/text"

// Open, high, low and close per period, from the website's model: a body
// from the open to the close and a wick from the low to the high, rising in
// the success colour and falling in destructive, volume along the bottom
// and a dashed line at the latest close with its price at the end. Bodies
// grow from their open once the plot has a size; when a period is added and
// the oldest dropped, the candles slide along.

// The rules drawn into SVG are read as styles: a sliding-out candle's
// opacity, the volume's, and the last close's line, pill and price.
const candleStyle = cva("cn-candlestick-chart-candle")
const volumeStyle = cva("cn-candlestick-chart-volume")
const lastLineStyle = cva("cn-candlestick-chart-last-line")
const lastPillStyle = cva("cn-candlestick-chart-last-pill")
const lastLabelStyle = cva("cn-candlestick-chart-last-label")

type CandlestickChartProps<TDatum extends ChartDatum> = {
  /** Rows with `open`, `high`, `low`, `close` and optionally `volume`. */
  data: readonly TDatum[]
  index: keyof TDatum & string
  label: string
  config?: CandlestickConfig
  volume?: boolean
  /** The price axis's ends. One left `"auto"` is worked out from the data. */
  domain?: ChartDomain
  formatValue?: (value: number, key: string) => string
  formatIndex?: (value: string, datum: TDatum) => string
  /** Draws what's inside the tooltip; nothing returned shows no tooltip. */
  renderTooltip?: (state: ChartTooltipState<TDatum>) => React.ReactNode
  legend?: boolean
  tooltip?: boolean
  animate?: boolean
  loading?: boolean
  empty?: React.ReactNode
  onActiveChange?: (active: ChartActive<TDatum> | null) => void
  labels?: Partial<ChartLabels>
  /** Reference lines and areas, and layers of your own marks. */
  children?: React.ReactNode
} & Omit<ViewProps, "children">

const FALLBACK_SIZE = { width: 320, height: 200 }
const NO_CANDLES: Candle[] = []
const DIRECTIONS = ["up", "down"] as const

function toSvgId(id: string) {
  return id.replace(/[^a-zA-Z0-9_-]/g, "")
}

function readStyle(style: ReturnType<typeof useResolveClassNames>) {
  return {
    color: typeof style.color === "string" ? style.color : undefined,
    backgroundColor:
      typeof style.backgroundColor === "string"
        ? style.backgroundColor
        : undefined,
    opacity: typeof style.opacity === "number" ? style.opacity : undefined,
    fontSize: typeof style.fontSize === "number" ? style.fontSize : 11,
    fontWeight:
      typeof style.fontWeight === "string" ? style.fontWeight : undefined,
  }
}

function getCandleId(candle: Candle) {
  return candle.id
}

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
  const { fontFamily } = useResolveClassNames("font-sans")
  const id = toSvgId(React.useId())
  const { onLayout, size, fontSize, fontScale } = useChartSize()
  const [active, setActive] = React.useState<number | null>(null)
  const labels = useLabels(CHART_LABELS, ownLabels)
  const domain = useChartDomain(ownDomain)
  const dimmed = readStyle(useResolveClassNames(candleStyle()))
  const faint = readStyle(useResolveClassNames(volumeStyle()))
  const lastLine = readStyle(useResolveClassNames(lastLineStyle()))
  const lastPill = readStyle(useResolveClassNames(lastPillStyle()))
  const lastLabel = readStyle(useResolveClassNames(lastLabelStyle()))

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
  const colors = useChartColors([
    model.directions.up.paint,
    model.directions.down.paint,
  ])
  const dataVersion = React.useMemo(
    () => ({ data, config, volume, domain }),
    [data, config, volume, domain]
  )
  const plotRef = React.useRef<React.ComponentRef<typeof View>>(null)
  const reveal = useChartReveal(size !== null, animate, plotRef)
  const candles = useChartTween(
    size ? model.candles : NO_CANDLES,
    interpolateCandles,
    animate ? dataVersion : null
  )

  const activeIndex = active !== null && active < data.length ? active : null
  const activeDatum = activeIndex === null ? undefined : data[activeIndex]
  const content =
    activeIndex === null
      ? null
      : getCandlestickTooltip(model, activeIndex, formatValue)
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
  const shown = candles.map((candle) =>
    revealCandle(
      candle,
      getStaggeredProgress(reveal, candle.index, data.length)
    )
  )
  const drawnCandles = useChartDrawOrder(shown, getCandleId)
  const mark = getLastCloseMark(model, shown)
  // The crosshair and the tooltip sit on the candle as drawn now, so during
  // a morph they travel with it instead of arriving first.
  const drawnCandle =
    activeIndex === null
      ? undefined
      : shown.find(
          (candle) => candle.index === activeIndex && !candle.isLeaving
        )
  const anchor =
    activeIndex === null
      ? null
      : {
          x: drawnCandle?.x ?? model.centers[activeIndex] ?? 0,
          y: drawnCandle ? drawnCandle.high : price.y + price.height / 2,
        }

  return (
    <ChartLayersProvider frame={frame} activeIndex={activeIndex}>
      <View
        data-slot="candlestick-chart"
        data-loading={loading}
        aria-busy={loading}
        className={cn("cn-candlestick-chart flex-col", className)}
        {...props}
      >
        <View
          ref={plotRef}
          data-slot="chart-plot"
          data-loading={loading && !isEmpty}
          onLayout={onLayout}
          className="cn-chart-plot relative min-h-0 flex-1"
        >
          {size && !isEmpty && (
            <ChartRevealFade isReady={size !== null} enabled={animate}>
              <Svg
                {...getChartCanvas(size)}
                importantForAccessibility="no-hide-descendants"
              >
                <Defs>
                  <ClipPath id={`${id}-plot`}>
                    <Rect
                      x={plot.x}
                      y={0}
                      width={plot.width}
                      height={size.height}
                    />
                  </ClipPath>
                </Defs>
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
                    const position = model.centers[index]
                    const label = model.labels[index]
                    return position === undefined || label === undefined
                      ? []
                      : [{ position, label }]
                  })}
                />
                {hasLayers && (
                  <ChartLayers pass="behind">{children}</ChartLayers>
                )}
                <G clipPath={`url(#${id}-plot)`}>
                  {drawnCandles.map((candle) => {
                    const color = getChartColor(candle.paint, colors)
                    const body = getCandleBody(candle)
                    const bar = getCandleVolume(candle)
                    const wick = getCandleWickX(candle)
                    return (
                      <ChartDimmable
                        key={candle.id}
                        isDimmed={candle.isLeaving === true}
                        dimmedOpacity={dimmed.opacity ?? 0.25}
                      >
                        <G data-slot="candlestick-chart-candle">
                          {bar && (
                            <Rect
                              data-slot="candlestick-chart-volume"
                              x={bar.x}
                              y={bar.y}
                              width={bar.width}
                              height={bar.height}
                              fill={color}
                              opacity={faint.opacity ?? 0.3}
                            />
                          )}
                          <Line
                            data-slot="candlestick-chart-wick"
                            x1={wick}
                            x2={wick}
                            y1={candle.high}
                            y2={candle.low}
                            stroke={color}
                            strokeWidth={1}
                          />
                          <Rect
                            data-slot="candlestick-chart-body"
                            x={body.x}
                            y={body.y}
                            width={body.width}
                            height={body.height}
                            fill={color}
                          />
                        </G>
                      </ChartDimmable>
                    )
                  })}
                </G>
                {hasLayers && (
                  <ChartLayers pass="front">{children}</ChartLayers>
                )}
                {mark && (
                  <G data-slot="candlestick-chart-last-close">
                    <Line
                      x1={plot.x}
                      x2={mark.pill.x}
                      y1={mark.y}
                      y2={mark.y}
                      stroke={lastLine.color}
                      strokeWidth={1}
                      strokeDasharray={[2, 3]}
                    />
                    <Rect
                      x={mark.pill.x}
                      y={mark.pill.y}
                      width={mark.pill.width}
                      height={mark.pill.height}
                      rx={mark.pill.height / 2}
                      fill={lastPill.backgroundColor}
                    />
                    <SvgText
                      x={mark.pill.x + mark.pill.width / 2}
                      y={
                        mark.pill.y +
                        mark.pill.height / 2 +
                        lastLabel.fontSize * fontScale * 0.35
                      }
                      fill={lastLabel.color}
                      fontSize={lastLabel.fontSize * fontScale}
                      fontWeight={lastLabel.fontWeight}
                      fontFamily={fontFamily}
                      textAnchor="middle"
                    >
                      {mark.label}
                    </SvgText>
                  </G>
                )}
              </Svg>
            </ChartRevealFade>
          )}
          {activeIndex !== null && (
            <ChartCrosshair
              x={drawnCandle?.x ?? model.centers[activeIndex] ?? 0}
              top={plot.y}
              bottom={plot.y + plot.height}
            />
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
            activeIndex !== null &&
            activeDatum !== undefined && (
              <ChartReadout
                index={activeIndex}
                datum={activeDatum}
                content={content}
                renderTooltip={renderTooltip}
                anchor={anchor}
                frame={size}
                colors={colors}
              />
            )}
          {!isEmpty && (
            <ChartInspector
              label={label}
              count={data.length}
              active={activeIndex}
              onActiveChange={inspect}
              getIndexAt={(point) => getNearestIndex(model.centers, point.x)}
              valueText={content ? getTooltipText(content) : undefined}
              labels={labels}
            />
          )}
          {hasLayers && <ChartReferences>{children}</ChartReferences>}
        </View>
        {legend && (
          <View
            data-slot="candlestick-chart-legend"
            accessibilityLabel="Candles"
            className="cn-candlestick-chart-legend flex-row flex-wrap items-center"
          >
            {DIRECTIONS.map((direction) => (
              <View
                key={direction}
                data-slot="candlestick-chart-legend-item"
                className="cn-candlestick-chart-legend-item flex-row items-center"
              >
                <View
                  data-slot="candlestick-chart-legend-key"
                  className="cn-candlestick-chart-legend-key"
                  style={{
                    backgroundColor: getChartColor(
                      model.directions[direction].paint,
                      colors
                    ),
                  }}
                />
                <Text className="cn-candlestick-chart-legend-label">
                  {model.directions[direction].label}
                </Text>
              </View>
            ))}
          </View>
        )}
        <ChartDataTable label={label} table={table} labels={labels} />
      </View>
    </ChartLayersProvider>
  )
}

export { CandlestickChart, type CandlestickChartProps }
