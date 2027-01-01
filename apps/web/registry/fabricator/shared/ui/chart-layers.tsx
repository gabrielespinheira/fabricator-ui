"use client"

import * as React from "react"
import { cn } from "cn"

import { type ChartOrientation } from "@/registry/bases/__base__/lib/chart-cartesian-model"
import { type ChartLabels } from "@/registry/bases/__base__/lib/chart-labels"
import {
  type ChartColor,
  type ChartDatum,
  type ChartPaint,
  type ChartSize,
  getChartPaint,
} from "@/registry/bases/__base__/lib/chart-model"
import {
  type ChartFrame,
  type ChartIndexValue,
  type ChartLabelSpot,
  getAreaReference,
  getLineReference,
} from "@/registry/bases/__base__/lib/chart-reference-model"

// What an app draws in a chart: reference lines and areas, and layers of its
// own marks. A chart draws its children three times, behind the marks, in
// front of them and as text for screen readers, and each part shows itself
// only in the pass it belongs to. React Native can't portal into an SVG, so
// both platforms work this way.

type ChartPass = "behind" | "front" | "text"

/** A visible series, with the colour its marks are drawn in. */
type ChartPlotSeries = { key: string; label: string; color: string }

/** What a chart tells its layers; the inspected index comes on its own. */
type ChartPlotFrame = ChartFrame & {
  size: ChartSize
  positions: readonly number[]
  data: readonly ChartDatum[]
  series: readonly ChartPlotSeries[]
  labels: ChartLabels
}

const ChartPassContext = React.createContext<ChartPass>("front")
const ChartFrameContext = React.createContext<ChartPlotFrame | null>(null)
// Apart from the frame, so references don't draw again as a pointer moves.
const ChartActiveContext = React.createContext<number | null>(null)

/** A paint as a CSS colour: a token through its variable. */
function getChartColor(paint: ChartPaint) {
  return "token" in paint ? `var(--${paint.token})` : paint.value
}

function useChartFrame(part: string) {
  const frame = React.useContext(ChartFrameContext)
  if (!frame) throw new Error(`${part} must be used within a chart.`)
  return frame
}

type ChartPlotState<TDatum extends ChartDatum = ChartDatum> = {
  /** The rectangle the values are drawn in, inside the axis labels. */
  plot: ChartFrame["plot"]
  /** The whole SVG. */
  size: ChartSize
  /** The axis labels' size. */
  fontSize: number
  /** Which way the values run: up, or along on horizontal bars. */
  orientation: ChartOrientation
  /**
   * An index value's place, in pixels, or null when the axis has none for it.
   * From the left, or from the top on horizontal bars.
   */
  toX: (indexValue: unknown) => number | null
  /** A value's place, in pixels. From the top, or from the left on those. */
  toY: (value: number) => number
  /** The place of each row of `data` along the index. */
  positions: readonly number[]
  /** The rows in the order they are drawn: by date on a time axis. */
  data: readonly TDatum[]
  /** The series the legend hasn't hidden. */
  series: readonly ChartPlotSeries[]
  /** The inspected row's place in `data`. */
  activeIndex: number | null
}

/** The plot's geometry, for marks of your own inside a chart. */
function useChartPlot<
  TDatum extends ChartDatum = ChartDatum,
>(): ChartPlotState<TDatum> {
  const frame = useChartFrame("useChartPlot")
  const activeIndex = React.useContext(ChartActiveContext)
  const { plot, size, fontSize, orientation, toX, toY, positions, series } =
    frame
  return {
    plot,
    size,
    fontSize,
    orientation,
    toX,
    toY,
    positions,
    // The chart's own rows: only the app knows their type here.
    data: frame.data as readonly TDatum[],
    series,
    activeIndex,
  }
}

/** Hands a chart's geometry to its layers. */
function ChartLayersProvider({
  frame,
  activeIndex,
  children,
}: {
  frame: ChartPlotFrame
  activeIndex: number | null
  children: React.ReactNode
}) {
  return (
    <ChartFrameContext.Provider value={frame}>
      <ChartActiveContext.Provider value={activeIndex}>
        {children}
      </ChartActiveContext.Provider>
    </ChartFrameContext.Provider>
  )
}

/** One pass over a chart's children. */
function ChartLayers({
  pass,
  children,
}: {
  pass: ChartPass
  children: React.ReactNode
}) {
  return (
    <ChartPassContext.Provider value={pass}>
      {children}
    </ChartPassContext.Provider>
  )
}

/** The references as text: the plot's SVG is hidden from screen readers. */
function ChartReferences({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="chart-references"
      className={cn("sr-only", className)}
      {...props}
    >
      <ChartLayers pass="text">{children}</ChartLayers>
    </div>
  )
}

/**
 * Your own marks in the plot's SVG: a function of its geometry. In front of
 * the chart's marks, or behind them.
 */
function ChartLayer<TDatum extends ChartDatum = ChartDatum>({
  placement = "front",
  className,
  children,
}: {
  placement?: "behind" | "front"
  className?: string
  children: (plot: ChartPlotState<TDatum>) => React.ReactNode
}) {
  const pass = React.useContext(ChartPassContext)
  const plot = useChartPlot<TDatum>()
  if (pass !== placement) return null
  return (
    <g data-slot="chart-layer" className={className}>
      {children(plot)}
    </g>
  )
}

/**
 * A reference's name, haloed in what's under it so marks don't cut it: the
 * surface, tinted by the area's own `wash`.
 */
function ChartReferenceLabel({
  spot,
  wash,
}: {
  spot: ChartLabelSpot
  wash?: string
}) {
  return (
    <text
      data-slot="chart-reference-label"
      className="cn-chart-reference-label"
      x={spot.x}
      y={spot.y}
      textAnchor={spot.anchor}
      dominantBaseline="central"
      style={
        wash
          ? ({ "--chart-reference-wash": wash } as React.CSSProperties)
          : undefined
      }
    >
      {spot.text}
    </text>
  )
}

type ChartReferenceLineProps = {
  /** Names the line, beside it and to a screen reader. */
  label?: string
  /** A theme token or any CSS colour, as a series' is. */
  color?: ChartColor
  dashed?: boolean
  className?: string
} & (
  | {
      /** The value the line sits at: a threshold, a target. */
      y: number
      x?: undefined
    }
  | {
      /** The index value the line sits at: a deploy, a launch. */
      x: ChartIndexValue
      y?: undefined
    }
)

/** A line at a value or an index, in front of the marks. */
function ChartReferenceLine({
  x,
  y,
  label,
  color = "muted-foreground",
  dashed = false,
  className,
}: ChartReferenceLineProps) {
  const pass = React.useContext(ChartPassContext)
  const frame = useChartFrame("ChartReferenceLine")
  if (pass === "behind") return null
  const reference = getLineReference(frame, { x, y, label })
  if (!reference) return null
  if (pass === "text") {
    return <p>{frame.labels.referenceLine(reference.value, label)}</p>
  }
  const { line } = reference
  const isLevel = line.y1 === line.y2
  // Half a pixel in, a 1px line fills one row of pixels instead of two.
  const at = Math.round(isLevel ? line.y1 : line.x1) + 0.5
  const ends = isLevel
    ? { ...line, y1: at, y2: at }
    : { ...line, x1: at, x2: at }
  return (
    <>
      <g
        data-slot="chart-reference-line"
        className={cn("cn-chart-reference-line", className)}
      >
        <line
          {...ends}
          stroke={getChartColor(getChartPaint(color, 0))}
          strokeDasharray={dashed ? "4 4" : undefined}
        />
      </g>
      {reference.label && <ChartReferenceLabel spot={reference.label} />}
    </>
  )
}

type ChartReferenceAreaProps = {
  /**
   * Two values, in either order. `Infinity` leaves an end open:
   * `y={[80, Infinity]}`.
   */
  y?: readonly [number, number]
  /** Two index values. */
  x?: readonly [ChartIndexValue, ChartIndexValue]
  /** Names the area, inside it and to a screen reader. */
  label?: string
  /** A theme token or any CSS colour, as a series' is. */
  color?: ChartColor
  className?: string
}

/** A band of values, a span of the index or both, behind the marks. */
function ChartReferenceArea({
  x,
  y,
  label,
  color = "muted-foreground",
  className,
}: ChartReferenceAreaProps) {
  const pass = React.useContext(ChartPassContext)
  const frame = useChartFrame("ChartReferenceArea")
  const reference = getAreaReference(frame, { x, y, label })
  if (!reference) return null
  if (pass === "text") {
    return <p>{frame.labels.referenceArea(reference.ranges, label)}</p>
  }
  // The wash sits behind the marks and its name in front of them.
  if (pass === "front") {
    return (
      reference.label && (
        <ChartReferenceLabel
          spot={reference.label}
          wash={
            reference.isLabelOnArea
              ? getChartColor(getChartPaint(color, 0))
              : undefined
          }
        />
      )
    )
  }
  return (
    <rect
      data-slot="chart-reference-area"
      className={cn("cn-chart-reference-area", className)}
      {...reference.area}
      fill={getChartColor(getChartPaint(color, 0))}
    />
  )
}

export {
  ChartLayer,
  ChartLayers,
  ChartLayersProvider,
  ChartReferenceArea,
  type ChartReferenceAreaProps,
  ChartReferenceLine,
  type ChartReferenceLineProps,
  ChartReferences,
  getChartColor,
  useChartPlot,
  type ChartPlotFrame,
  type ChartPlotSeries,
  type ChartPlotState,
}
