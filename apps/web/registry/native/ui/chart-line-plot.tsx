import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { View, type ViewProps } from "react-native"
import Animated, { useAnimatedStyle } from "react-native-reanimated"
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import { CHART_LABEL_GAP } from "@/registry/fabricator/shared/lib/chart-cartesian-model"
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
} from "@/registry/fabricator/shared/lib/chart-line-model"
import {
  areChartMarksPropsEqual,
  type ChartActive,
  type ChartConfig,
  type ChartDatum,
  getChartSeries,
  getNearestIndex,
} from "@/registry/fabricator/shared/lib/chart-model"
import {
  ChartAxis,
  ChartCrosshair,
  ChartDataTable,
  ChartDimmable,
  ChartDot,
  ChartEmpty,
  ChartEnds,
  ChartGrid,
  ChartInspector,
  ChartLegend,
  ChartRevealFade,
  ChartTooltip,
  getChartColor,
  useChartColors,
  useChartDrawOrder,
  useChartLegendState,
  useChartRevealValue,
  useChartSize,
  useChartTween,
} from "@/registry/native/ui/chart-kit"

// The plot Area Chart and Line Chart share, drawn from the website's model:
// gridlines and axes in SVG, a line per series (with a fading wash under it
// for areas), and over them the crosshair, dots and tooltip a finger moves.
// Lines reveal from the start edge once the plot has a size, and morph point
// by point when the data, the stacking or the visible series change.

// The opacity a dimmed series takes, read from the style map.
const chartSeriesStyle = cva("cn-chart-series")

type ChartLinePlotProps<TDatum extends ChartDatum> = {
  variant: "area" | "line"
  data: readonly TDatum[]
  config: ChartConfig
  index: keyof TDatum & string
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
} & Omit<ViewProps, "children">

const FALLBACK_SIZE = { width: 320, height: 200 }
const NO_SERIES: LineSeriesGeometry[] = []

function toSvgId(id: string) {
  return id.replace(/[^a-zA-Z0-9_-]/g, "")
}

/**
 * The lines and their washes, memoized: a scrub only moves the overlays, so
 * an index change doesn't draw every path again.
 */
const ChartLineMarks = React.memo(function ChartLineMarks({
  variant,
  series,
  positions,
  curve,
  id,
  colors,
  spotlight,
  dimmedOpacity,
}: {
  variant: "area" | "line"
  series: readonly LineSeriesGeometry[]
  positions: readonly number[]
  curve: ChartCurve
  id: string
  colors: Record<string, string>
  spotlight: string | null
  dimmedOpacity: number
}) {
  const isDimmed = (item: LineSeriesGeometry) =>
    (spotlight !== null && spotlight !== item.key) || item.isLeaving === true
  return (
    <>
      {variant === "area" &&
        series.map((item) => (
          <ChartDimmable
            key={item.key}
            isDimmed={isDimmed(item)}
            dimmedOpacity={dimmedOpacity}
          >
            <Path
              data-slot="chart-area"
              d={getAreaPath(positions, item.top, item.bottom, curve)}
              fill={`url(#${id}-fill-${toSvgId(item.key)})`}
            />
          </ChartDimmable>
        ))}
      {series.map((item) => (
        <ChartDimmable
          key={item.key}
          isDimmed={isDimmed(item)}
          dimmedOpacity={dimmedOpacity}
        >
          <Path
            data-slot="chart-series"
            d={getLinePath(positions, item.top, curve)}
            fill="none"
            stroke={getChartColor(item.paint, colors)}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={item.dashed ? [4, 4] : undefined}
          />
        </ChartDimmable>
      ))}
    </>
  )
}, areChartMarksPropsEqual)

function getSeriesKey(item: LineSeriesGeometry) {
  return item.key
}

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
  const { onLayout, size, fontSize } = useChartSize()
  const { hidden, toggle, spotlight, setSpotlight } =
    useChartLegendState(config)
  const [active, setActive] = React.useState<number | null>(null)
  const dimmed = useResolveClassNames(chartSeriesStyle())
  const dimmedOpacity =
    typeof dimmed.opacity === "number" ? dimmed.opacity : 0.4

  const allSeries = React.useMemo(() => getChartSeries(config), [config])
  const colors = useChartColors(allSeries.map((item) => item.paint))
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
  const dataVersion = React.useMemo(
    () => ({ data, config, stack, hidden }),
    [data, config, stack, hidden]
  )
  const plotRef = React.useRef<React.ComponentRef<typeof View>>(null)
  const reveal = useChartRevealValue(size !== null, animate, plotRef)
  const series = useChartTween(
    size ? model.series : NO_SERIES,
    interpolateLineSeries,
    animate ? dataVersion : null
  )
  const drawnSeries = useChartDrawOrder(series, getSeriesKey)

  const activeIndex = active !== null && active < data.length ? active : null
  const content =
    activeIndex === null
      ? null
      : getLineTooltip(model, activeIndex, formatValue)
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
  const plotStart = plot.x
  const plotWidth = plot.width
  const fullWidth = size?.width ?? 0
  // The draw-in only widens a window on the marks, so it runs on the UI thread
  // and the plot doesn't re-render per frame. The window is a view: Android
  // never redraws what an animated ClipPath uncovers.
  const revealStyle = useAnimatedStyle(() => ({
    width: reveal.get() >= 1 ? fullWidth : plotStart + plotWidth * reveal.get(),
  }))
  const activeTops =
    activeIndex === null
      ? []
      : series
          .filter((item) => !item.isLeaving)
          .map((item) => ({ item, top: item.top[activeIndex] }))
          .filter(
            (entry): entry is { item: LineSeriesGeometry; top: number } =>
              entry.top !== null && entry.top !== undefined
          )
  const anchor =
    activeIndex === null
      ? null
      : {
          x: model.positions[activeIndex] ?? 0,
          y: activeTops.length
            ? Math.min(...activeTops.map((entry) => entry.top))
            : plot.y + plot.height / 2,
        }

  return (
    <View
      data-loading={loading}
      aria-busy={loading}
      className={cn("flex-col", className)}
      {...props}
    >
      <View
        ref={plotRef}
        data-slot="chart-plot"
        data-loading={loading && !isEmpty}
        onLayout={onLayout}
        className={cn("cn-chart-plot relative min-h-0 flex-1", plotClassName)}
      >
        {size && !isEmpty && (
          <ChartRevealFade isReady={size !== null} enabled={animate}>
            <Svg
              width={size.width}
              height={size.height}
              style={{ position: "absolute" }}
              importantForAccessibility="no-hide-descendants"
            >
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
            </Svg>
            <Animated.View
              style={[
                {
                  position: "absolute",
                  left: 0,
                  height: size.height,
                  overflow: "hidden",
                },
                revealStyle,
              ]}
            >
              <Svg
                width={size.width}
                height={size.height}
                importantForAccessibility="no-hide-descendants"
              >
                {variant === "area" && (
                  <Defs>
                    {series.map((item) => (
                      <LinearGradient
                        key={item.key}
                        id={`${id}-fill-${toSvgId(item.key)}`}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <Stop
                          offset="0"
                          stopColor={getChartColor(item.paint, colors)}
                          stopOpacity={stack === "none" ? 0.24 : 0.34}
                        />
                        <Stop
                          offset="1"
                          stopColor={getChartColor(item.paint, colors)}
                          stopOpacity={stack === "none" ? 0 : 0.14}
                        />
                      </LinearGradient>
                    ))}
                  </Defs>
                )}
                <ChartLineMarks
                  variant={variant}
                  series={drawnSeries}
                  positions={model.positions}
                  curve={curve}
                  id={id}
                  colors={colors}
                  spotlight={spotlight}
                  dimmedOpacity={dimmedOpacity}
                />
              </Svg>
            </Animated.View>
          </ChartRevealFade>
        )}
        {activeIndex !== null && (
          <ChartCrosshair
            x={model.positions[activeIndex] ?? 0}
            top={plot.y}
            bottom={plot.y + plot.height}
          />
        )}
        {activeTops.map(({ item, top }) => (
          <ChartDot
            key={item.key}
            point={{ x: model.positions[activeIndex ?? 0] ?? 0, y: top }}
            color={getChartColor(item.paint, colors)}
          />
        ))}
        {isEmpty && <ChartEmpty loading={loading}>{empty}</ChartEmpty>}
        {tooltip && size && content && anchor && (
          <ChartTooltip
            content={content}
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
            getIndexAt={(point) => getNearestIndex(model.positions, point.x)}
            valueText={
              content
                ? `${content.title}: ${content.rows
                    .map((row) => `${row.label} ${row.value}`)
                    .join(", ")}`
                : undefined
            }
          />
        )}
      </View>
      {minimal && (!isEmpty || loading) && <ChartEnds labels={model.labels} />}
      {showLegend && (
        <ChartLegend
          series={allSeries}
          hidden={hidden}
          onToggle={toggle}
          onSpotlight={setSpotlight}
          colors={colors}
          shape={variant === "area" ? "square" : "line"}
        />
      )}
      <ChartDataTable label={label} table={table} />
    </View>
  )
}

export { ChartLinePlot, type ChartLinePlotProps }
