"use client"

import * as React from "react"
import { cn } from "cn"

import {
  type BarRect,
  type BarStack,
  collapseBar,
  getBarChartModel,
  getBarPath,
  getBarTable,
  getBarTooltip,
  interpolateBars,
} from "@/registry/bases/__base__/lib/chart-bar-model"
import {
  CHART_LABEL_GAP,
  type ChartOrientation,
} from "@/registry/bases/__base__/lib/chart-cartesian-model"
import {
  CHART_LABELS,
  type ChartLabels,
} from "@/registry/bases/__base__/lib/chart-labels"
import {
  type ChartActive,
  type ChartConfig,
  type ChartDatum,
  type ChartDomain,
  type ChartSeries,
  type ChartTooltipState,
  formatChartNumber,
  formatChartPercent,
  getChartSeries,
  getNearestIndex,
  getStaggeredProgress,
  getTooltipText,
  interpolateNumber,
} from "@/registry/bases/__base__/lib/chart-model"
import { getRectsCover } from "@/registry/bases/__base__/lib/chart-reference-model"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import {
  ChartAxis,
  ChartBand,
  ChartDataTable,
  ChartEmpty,
  ChartEnds,
  ChartGrid,
  ChartInspector,
  ChartLegend,
  ChartReadout,
  getChartColor,
  useChartDomain,
  useChartDrawOrder,
  useChartLegendState,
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

// The plot Bar Chart and Composition Chart share: gridlines and axes, bars
// that grow from zero in a quick wave the first time the chart is on screen,
// a wash that glides to the category under the pointer, the tooltip, the
// legend and the hidden table. Bars move and resize when the data, the
// stacking or the visible series change.

type ChartBarPlotProps<TDatum extends ChartDatum> = {
  data: readonly TDatum[]
  config: ChartConfig
  /** The field naming each category. */
  index: keyof TDatum & string
  /** The chart's accessible name. */
  label: string
  layout?: ChartOrientation
  stack?: BarStack
  /**
   * The value axis's ends, in shares from 0 to 1 when the stack is expanded.
   * One left `"auto"` is worked out from the data.
   */
  domain?: ChartDomain
  formatValue?: (value: number, key: string) => string
  formatIndex?: (value: string, datum: TDatum) => string
  /** Draws what's inside the tooltip; nothing returned shows no tooltip. */
  renderTooltip?: (state: ChartTooltipState<TDatum>) => React.ReactNode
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
  labels?: Partial<ChartLabels>
  /** Reference lines and areas, and layers of your own marks. */
  children?: React.ReactNode
  /** Wider bars and narrower gaps, for 100% columns read as one figure. */
  maxThickness?: number
  bandPadding?: number
  /** Replaces the legend, for charts that list more than the names. */
  renderLegend?: (legend: {
    series: ChartSeries[]
    hidden: ReadonlySet<string>
    onToggle: (key: string) => void
    onSpotlight: (key: string | null) => void
    /** The inspected category, or null when nothing is inspected. */
    activeIndex: number | null
  }) => React.ReactNode
} & Omit<React.ComponentProps<"div">, "children">

const FALLBACK_SIZE = { width: 480, height: 240 }
const NO_BARS: BarRect[] = []

function getBarKey(bar: BarRect) {
  return bar.id
}

function grow(
  bar: BarRect,
  baseline: number,
  layout: ChartOrientation,
  amount: number
) {
  if (amount >= 1) return bar
  const collapsed = collapseBar(bar, baseline, layout)
  return {
    ...bar,
    x: interpolateNumber(collapsed.x, bar.x, amount),
    y: interpolateNumber(collapsed.y, bar.y, amount),
    width: interpolateNumber(collapsed.width, bar.width, amount),
    height: interpolateNumber(collapsed.height, bar.height, amount),
  }
}

/** Every bar. Memoized: the band and tooltip moving don't redraw them. */
const ChartBars = React.memo(function ChartBars({
  bars,
  reveal,
  count,
  baseline,
  layout,
  spotlight,
}: {
  bars: readonly BarRect[]
  reveal: number
  count: number
  baseline: number
  layout: ChartOrientation
  spotlight: string | null
}) {
  return bars.map((bar) => {
    const amount = getStaggeredProgress(reveal, bar.index, count)
    return (
      <path
        key={bar.id}
        data-slot="chart-bar"
        data-leaving={bar.isLeaving || undefined}
        data-dimmed={
          (!bar.isLeaving && spotlight !== null && spotlight !== bar.key) ||
          undefined
        }
        className="cn-chart-bar"
        d={getBarPath(grow(bar, baseline, layout, amount))}
        fill={getChartColor(bar.paint)}
      />
    )
  })
})

function ChartBarPlot<TDatum extends ChartDatum>({
  data,
  config,
  index,
  label,
  layout = "vertical",
  stack = "none",
  domain: ownDomain,
  formatValue,
  formatIndex,
  renderTooltip,
  legend,
  minimal = false,
  tooltip = true,
  animate = true,
  loading = false,
  empty,
  onActiveChange,
  labels: ownLabels,
  maxThickness,
  bandPadding,
  renderLegend,
  children,
  className,
  ...props
}: ChartBarPlotProps<TDatum>) {
  const referencesId = `${React.useId()}-references`
  const { ref: plotRef, size, fontSize } = useChartSize<HTMLDivElement>()
  const { hidden, toggle, spotlight, setSpotlight } =
    useChartLegendState(config)
  const [active, setActive] = React.useState<number | null>(null)
  const labels = useLabels(CHART_LABELS, ownLabels)
  const domain = useChartDomain(ownDomain)

  const allSeries = React.useMemo(() => getChartSeries(config), [config])
  const model = React.useMemo(
    () =>
      getBarChartModel({
        data,
        config,
        index,
        size: size ?? FALLBACK_SIZE,
        fontSize,
        layout,
        stack,
        hidden,
        maxThickness,
        bandPadding,
        formatIndex,
        minimal,
        domain,
      }),
    [
      data,
      config,
      index,
      size,
      fontSize,
      layout,
      stack,
      hidden,
      maxThickness,
      bandPadding,
      formatIndex,
      minimal,
      domain,
    ]
  )
  const dataVersion = React.useMemo(
    () => ({ data, config, layout, stack, hidden, domain }),
    [data, config, layout, stack, hidden, domain]
  )
  const reveal = useChartReveal(plotRef, animate)
  const bars = useChartTween(
    plotRef,
    size ? model.bars : NO_BARS,
    (from, to, progress) =>
      interpolateBars(
        { ...model, bars: from },
        { ...model, bars: to },
        progress
      ),
    animate ? dataVersion : null
  )

  const drawnBars = useChartDrawOrder(bars, getBarKey)

  const activeIndex = active !== null && active < data.length ? active : null
  // The readout outlives inspection by the tooltip role's exit, to fade out.
  const shown = useChartPresence(plotRef, activeIndex)
  const shownIndex =
    shown.value !== null && shown.value < data.length ? shown.value : null
  const shownDatum = shownIndex === null ? undefined : data[shownIndex]
  const content =
    shownIndex === null ? null : getBarTooltip(model, shownIndex, formatValue)
  const table = React.useMemo(
    () => getBarTable(model, formatValue),
    [model, formatValue]
  )

  const inspect = (next: number | null) => {
    setActive(next)
    const datum = next === null ? undefined : data[next]
    onActiveChange?.(
      next === null || datum === undefined ? null : { index: next, datum }
    )
  }

  const isVertical = layout === "vertical"
  const { plot, valueTicks } = model.layout
  const frame = React.useMemo<ChartPlotFrame>(
    () => ({
      plot: model.layout.plot,
      size: size ?? FALLBACK_SIZE,
      fontSize,
      orientation: model.orientation,
      step: model.step,
      toX: model.indexAxis.toPosition,
      toY: model.layout.scale.toPixel,
      formatIndex: model.indexAxis.toLabel,
      formatValue: (value) =>
        stack === "expand"
          ? formatChartPercent(value)
          : (formatValue?.(value, model.series[0]?.key ?? "") ??
            formatChartNumber(value)),
      getCover: (rect) => getRectsCover(rect, model.bars),
      positions: model.centers,
      data,
      series: model.series.map((item) => ({
        key: item.key,
        label: item.label,
        color: getChartColor(item.paint),
      })),
      labels,
    }),
    [model, size, fontSize, stack, formatValue, data, labels]
  )
  const isEmpty = data.length === 0
  const hasLayers =
    !isEmpty &&
    children !== undefined &&
    children !== null &&
    children !== false
  const showLegend = legend ?? allSeries.length > 1
  // The tooltip sits on the bars as drawn now, so during a morph it travels
  // with them instead of arriving first.
  const activeBars =
    shownIndex === null
      ? []
      : bars.filter((bar) => bar.index === shownIndex && !bar.isLeaving)
  const center = shownIndex === null ? undefined : model.centers[shownIndex]
  const anchor =
    center === undefined
      ? null
      : isVertical
        ? {
            x: center,
            y: activeBars.length
              ? Math.min(...activeBars.map((bar) => bar.y))
              : plot.y + plot.height / 2,
          }
        : {
            x: activeBars.length
              ? Math.max(...activeBars.map((bar) => bar.x + bar.width))
              : plot.x + plot.width / 2,
            y: center,
          }
  const band = shownIndex === null ? null : model.bands[shownIndex]
  const indexTicks = model.labelIndices.flatMap((index) => {
    const position = model.centers[index]
    const label = model.labels[index]
    return position === undefined || label === undefined
      ? []
      : [{ position, label }]
  })

  return (
    <ChartLayersProvider frame={frame} activeIndex={activeIndex}>
      <div
        data-loading={loading || undefined}
        aria-busy={loading || undefined}
        className={cn("flex flex-col", className)}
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
              <ChartGrid
                ticks={valueTicks}
                orientation={isVertical ? "horizontal" : "vertical"}
                start={isVertical ? plot.x : plot.y}
                end={isVertical ? plot.x + plot.width : plot.y + plot.height}
              />
              {band && <ChartBand rect={band} leaving={shown.isLeaving} />}
              {isVertical ? (
                <>
                  <ChartAxis
                    side="start"
                    ticks={valueTicks}
                    offset={plot.x - CHART_LABEL_GAP}
                  />
                  <ChartAxis
                    side="bottom"
                    ticks={indexTicks}
                    offset={plot.y + plot.height + CHART_LABEL_GAP}
                  />
                </>
              ) : (
                <>
                  <ChartAxis
                    side="start"
                    ticks={indexTicks}
                    offset={plot.x - CHART_LABEL_GAP}
                  />
                  <ChartAxis
                    side="bottom"
                    ticks={valueTicks}
                    offset={plot.y + plot.height + CHART_LABEL_GAP}
                  />
                </>
              )}
              {hasLayers && <ChartLayers pass="behind">{children}</ChartLayers>}
              <ChartBars
                bars={drawnBars}
                reveal={reveal}
                count={data.length}
                baseline={model.baseline}
                layout={layout}
                spotlight={spotlight}
              />
              {hasLayers && <ChartLayers pass="front">{children}</ChartLayers>}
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
                leaving={shown.isLeaving}
              />
            )}
          {!isEmpty && (
            <ChartInspector
              label={label}
              count={data.length}
              active={activeIndex}
              onActiveChange={inspect}
              getIndexAt={(point) =>
                getNearestIndex(model.centers, isVertical ? point.x : point.y)
              }
              valueText={
                activeIndex !== null && content
                  ? getTooltipText(content)
                  : undefined
              }
              aria-describedby={hasLayers ? referencesId : undefined}
              labels={labels}
            />
          )}
        </div>
        {minimal && isVertical && (!isEmpty || loading) && (
          <ChartEnds labels={model.labels} />
        )}
        {renderLegend
          ? renderLegend({
              series: allSeries,
              hidden,
              onToggle: toggle,
              onSpotlight: setSpotlight,
              activeIndex,
            })
          : showLegend && (
              <ChartLegend
                series={allSeries}
                hidden={hidden}
                onToggle={toggle}
                onSpotlight={setSpotlight}
                labels={labels}
              />
            )}
        {hasLayers && (
          <ChartReferences id={referencesId}>{children}</ChartReferences>
        )}
        <ChartDataTable label={label} table={table} labels={labels} />
      </div>
    </ChartLayersProvider>
  )
}

export { ChartBarPlot, type ChartBarPlotProps }
