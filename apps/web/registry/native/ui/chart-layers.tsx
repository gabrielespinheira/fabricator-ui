import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { useWindowDimensions, View, type ViewProps } from "react-native"
import Animated, {
  ReduceMotion,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { G, Line, Rect, Text as SvgText } from "react-native-svg"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import { type ChartOrientation } from "@/registry/fabricator/shared/lib/chart-cartesian-model"
import { type ChartLabels } from "@/registry/fabricator/shared/lib/chart-labels"
import {
  type ChartColor,
  type ChartDatum,
  type ChartPaint,
  type ChartSize,
  getChartPaint,
} from "@/registry/fabricator/shared/lib/chart-model"
import {
  type ChartFrame as ChartFrameGeometry,
  type ChartIndexValue,
  type ChartLabelSpot,
  getAreaReference,
  getLineReference,
} from "@/registry/fabricator/shared/lib/chart-reference-model"
import { useMotion } from "@/registry/native/lib/motion"

// What an app draws in a chart, under the website's names: reference lines
// and areas, and layers of its own marks. A chart draws its children three
// times, behind the marks, in front of them and as text for VoiceOver and
// TalkBack, and each part shows itself only in the pass it belongs to, since
// nothing can be portaled into an SVG here.

const AnimatedG = Animated.createAnimatedComponent(G)

// Read as styles and drawn into SVG: how strong a line and an area are, and a
// label's colour, size and the surface around it.
const referenceLineStyle = cva("cn-chart-reference-line")
const referenceAreaStyle = cva("cn-chart-reference-area")
const referenceLabelStyle = cva("cn-chart-reference-label")
/** The surface around a label's letters, in points. */
const LABEL_HALO = 3
/** How far past the plot a mark may reach, in points. */
const CANVAS_BLEED = 24

// --- Paint ---------------------------------------------------------------------

/**
 * Every token the paints name, resolved to colours from the theme, so a look
 * applied at runtime repaints the chart.
 */
function useChartColors(paints: readonly ChartPaint[]) {
  const tokens = [
    ...new Set(
      paints.flatMap((paint) => ("token" in paint ? [`--${paint.token}`] : []))
    ),
  ]
  const values = useCSSVariable(tokens)
  // One object while the colours stay the same, so what's drawn from them
  // isn't drawn again as a finger moves.
  const names = tokens.join("|")
  const shades = values.map((value) => String(value ?? "")).join("|")
  return React.useMemo<Record<string, string>>(() => {
    const byToken = shades.split("|")
    return Object.fromEntries(
      names.split("|").map((token, index) => [token, byToken[index] ?? ""])
    )
  }, [names, shades])
}

/** A paint as a colour, from the resolved tokens. */
function getChartColor(paint: ChartPaint, colors: Record<string, string>) {
  return "token" in paint ? (colors[`--${paint.token}`] ?? "") : paint.value
}

function readColor(
  style: ReturnType<typeof useResolveClassNames>,
  key: "color" | "backgroundColor" | "borderColor"
) {
  const value = style[key]
  return typeof value === "string" ? value : undefined
}

function readOpacity(style: ReturnType<typeof useResolveClassNames>) {
  return typeof style.opacity === "number" ? style.opacity : undefined
}

// --- Fades ---------------------------------------------------------------------

/**
 * An opacity that fades in on the tooltip role when an overlay mounts.
 * Reanimated jumps a timing to its end under Reduce Motion by default; a
 * fade isn't movement, so it stays. `isInstant` skips it for a part whose
 * fade something around it already carries.
 */
function useFadeIn(isInstant = false, leaving = false) {
  const tooltip = useMotion("tooltip")
  const opacity = useSharedValue(0)
  React.useEffect(() => {
    const target = leaving ? 0 : 1
    opacity.set(
      isInstant || tooltip.isOff
        ? target
        : withTiming(target, {
            duration: leaving ? tooltip.exitMs : tooltip.enterMs,
            easing: leaving ? tooltip.exitEasing : tooltip.enterEasing,
            reduceMotion: ReduceMotion.Never,
          })
    )
  }, [isInstant, leaving, opacity, tooltip])
  return opacity
}

/**
 * A group of the chart's frame (gridlines, axis labels): it fades in once on
 * the tooltip role when the chart first draws, so the frame doesn't pop
 * while the marks draw in. Never keyed, so it doesn't fade again.
 */
function ChartFrame({ children, ...props }: React.ComponentProps<typeof G>) {
  // Under Reduce Motion the plot's ChartRevealFade fades the whole chart, so
  // the frame doesn't fade a second time inside it.
  const isReduced = useMotion("tooltip").isReduced
  const opacity = useFadeIn(isReduced)
  const fadeProps = useAnimatedProps(() => ({ opacity: opacity.get() }))
  return (
    <AnimatedG {...props} animatedProps={fadeProps}>
      {children}
    </AnimatedG>
  )
}

// --- Geometry ------------------------------------------------------------------

type ChartPass = "behind" | "front" | "text"

/** A visible series, with the colour its marks are drawn in. */
type ChartPlotSeries = { key: string; label: string; color: string }

/** What a chart tells its layers; the inspected index comes on its own. */
type ChartPlotFrame = ChartFrameGeometry & {
  size: ChartSize
  positions: readonly number[]
  data: readonly ChartDatum[]
  series: readonly ChartPlotSeries[]
  labels: ChartLabels
}

const ChartPassContext = React.createContext<ChartPass>("front")
const ChartFrameContext = React.createContext<ChartPlotFrame | null>(null)
// Apart from the frame, so references don't draw again as a finger moves.
const ChartActiveContext = React.createContext<number | null>(null)

function useChartFrame(part: string) {
  const frame = React.useContext(ChartFrameContext)
  if (!frame) throw new Error(`${part} must be used within a chart.`)
  return frame
}

type ChartPlotState<TDatum extends ChartDatum = ChartDatum> = {
  /** The rectangle the values are drawn in, inside the axis labels. */
  plot: ChartFrameGeometry["plot"]
  /** The whole SVG. */
  size: ChartSize
  /** The axis labels' size. */
  fontSize: number
  /** Which way the values run: up, or along on horizontal bars. */
  orientation: ChartOrientation
  /**
   * An index value's place, in points, or null when the axis has none for it.
   * From the left, or from the top on horizontal bars.
   */
  toX: (indexValue: unknown) => number | null
  /** A value's place, in points. From the top, or from the left on those. */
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

/**
 * The size and place of a plot's SVG. An SVG clips what it draws here, so it
 * reaches past the plot on every side: a mark of the app's at the edge, such
 * as a large dot, isn't cut in half.
 */
function getChartCanvas(size: ChartSize) {
  const width = size.width + CANVAS_BLEED * 2
  const height = size.height + CANVAS_BLEED * 2
  return {
    width,
    height,
    viewBox: `${-CANVAS_BLEED} ${-CANVAS_BLEED} ${width} ${height}`,
    style: { position: "absolute", left: -CANVAS_BLEED, top: -CANVAS_BLEED },
  } as const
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

/**
 * The references as text, a point each for a screen reader to stop on: the
 * plot's SVG is hidden from it.
 */
function ChartReferences({ className, children, ...props }: ViewProps) {
  return (
    <View
      data-slot="chart-references"
      pointerEvents="none"
      className={cn("absolute", className)}
      {...props}
    >
      <ChartLayers pass="text">{children}</ChartLayers>
    </View>
  )
}

function ChartReferenceText({ text }: { text: string }) {
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={text}
      className="size-px"
    />
  )
}

// --- Layers --------------------------------------------------------------------

/**
 * Your own marks in the plot's SVG, from react-native-svg: a function of its
 * geometry. In front of the chart's marks, or behind them. Of `className`,
 * the SVG takes the opacity.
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
  const opacity = readOpacity(useResolveClassNames(className ?? ""))
  if (pass !== placement) return null
  return (
    <G data-slot="chart-layer" opacity={opacity}>
      {children(plot)}
    </G>
  )
}

/**
 * A reference's name, haloed in what's under it so marks don't cut it: the
 * surface, then the area's own `wash`. The letters' outline comes first, then
 * the letters, since SVG text here can't paint its stroke under its fill.
 */
function ChartReferenceLabel({
  spot,
  wash,
}: {
  spot: ChartLabelSpot
  wash?: { color: string; opacity?: number }
}) {
  const { fontScale } = useWindowDimensions()
  const { fontFamily } = useResolveClassNames("font-sans")
  const style = useResolveClassNames(referenceLabelStyle())
  const halo = readColor(style, "borderColor")
  const fontSize =
    (typeof style.fontSize === "number" ? style.fontSize : 11) * fontScale
  const text = {
    x: spot.x,
    y: spot.y + fontSize * 0.35,
    fontSize,
    fontFamily,
    textAnchor: spot.anchor,
  }
  const outline = {
    ...text,
    strokeWidth: LABEL_HALO,
    strokeLinejoin: "round",
  } as const
  return (
    <ChartFrame data-slot="chart-reference-label">
      <SvgText {...outline} fill={halo} stroke={halo}>
        {spot.text}
      </SvgText>
      {wash && (
        <SvgText
          {...outline}
          fill="none"
          stroke={wash.color}
          strokeOpacity={wash.opacity}
        >
          {spot.text}
        </SvgText>
      )}
      <SvgText {...text} fill={readColor(style, "color")}>
        {spot.text}
      </SvgText>
    </ChartFrame>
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

/**
 * A line at a value or an index, in front of the marks. Of `className`, the
 * SVG takes the opacity.
 */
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
  const paint = getChartPaint(color, 0)
  const colors = useChartColors([paint])
  const opacity = readOpacity(
    useResolveClassNames(cn(referenceLineStyle(), className))
  )
  if (pass === "behind") return null
  const reference = getLineReference(frame, { x, y, label })
  if (!reference) return null
  if (pass === "text") {
    return (
      <ChartReferenceText
        text={frame.labels.referenceLine(reference.value, label)}
      />
    )
  }
  return (
    <>
      <ChartFrame data-slot="chart-reference-line">
        <Line
          {...reference.line}
          stroke={getChartColor(paint, colors)}
          strokeWidth={1}
          strokeDasharray={dashed ? [4, 4] : undefined}
          opacity={opacity}
        />
      </ChartFrame>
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

/**
 * A band of values, a span of the index or both, behind the marks. Of
 * `className`, the SVG takes the opacity.
 */
function ChartReferenceArea({
  x,
  y,
  label,
  color = "muted-foreground",
  className,
}: ChartReferenceAreaProps) {
  const pass = React.useContext(ChartPassContext)
  const frame = useChartFrame("ChartReferenceArea")
  const paint = getChartPaint(color, 0)
  const colors = useChartColors([paint])
  const opacity = readOpacity(
    useResolveClassNames(cn(referenceAreaStyle(), className))
  )
  const reference = getAreaReference(frame, { x, y, label })
  if (!reference) return null
  if (pass === "text") {
    return (
      <ChartReferenceText
        text={frame.labels.referenceArea(reference.ranges, label)}
      />
    )
  }
  // The wash sits behind the marks and its name in front of them.
  if (pass === "front") {
    return (
      reference.label && (
        <ChartReferenceLabel
          spot={reference.label}
          wash={
            reference.isLabelOnArea
              ? { color: getChartColor(paint, colors), opacity }
              : undefined
          }
        />
      )
    )
  }
  return (
    <ChartFrame data-slot="chart-reference-area">
      <Rect
        {...reference.area}
        fill={getChartColor(paint, colors)}
        opacity={opacity}
      />
    </ChartFrame>
  )
}

export {
  ChartFrame,
  ChartLayer,
  ChartLayers,
  ChartLayersProvider,
  ChartReferenceArea,
  type ChartReferenceAreaProps,
  ChartReferenceLine,
  type ChartReferenceLineProps,
  ChartReferences,
  getChartCanvas,
  getChartColor,
  readColor,
  useChartColors,
  useChartPlot,
  useFadeIn,
  type ChartPlotFrame,
  type ChartPlotSeries,
  type ChartPlotState,
}
