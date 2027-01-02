import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewProps,
} from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  ReduceMotion,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import Svg, { G, Line, Text as SvgText } from "react-native-svg"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import { MOTION_SPEED_NAMES, MOTION_SPEEDS } from "@/registry/fabricator/motion"
import {
  CHART_LABEL_GAP,
  type ChartTick,
} from "@/registry/fabricator/shared/lib/chart-cartesian-model"
import {
  CHART_LABELS,
  type ChartLabels,
} from "@/registry/fabricator/shared/lib/chart-labels"
import {
  type ChartActive,
  type ChartConfig,
  type ChartDatum,
  type ChartDomain,
  type ChartPoint,
  type ChartSeries,
  type ChartSize,
  type ChartTableData,
  type ChartTooltipContent,
  type ChartTooltipState,
  formatChartNumber,
  formatChartPercent,
  getChartSeries,
  getCubicBezier,
  getNearestIndex,
  getScrubTick,
  getSteadyDrawOrder,
  getSteppedIndex,
  getTooltipPosition,
  getTooltipText,
  parseCubicBezier,
} from "@/registry/fabricator/shared/lib/chart-model"
import {
  type ChartScale,
  type ChartStack,
  getChartRows,
  getLineChartModel,
  getLineTable,
  getLineTooltip,
  getSeriesCover,
  interpolateLineSeries,
  type LineSeriesGeometry,
} from "@/registry/fabricator/shared/lib/chart-plot-model"
import {
  getWeekStart,
  useLabels,
  useLocale,
} from "@/registry/fabricator/shared/lib/locale"
import { useFeedback } from "@/registry/native/lib/feedback"
import { useMotion } from "@/registry/native/lib/motion"
import { useReleasedCallbacks } from "@/registry/native/lib/released-callbacks"
import {
  ChartFrame,
  ChartLayers,
  ChartLayersProvider,
  type ChartPlotFrame,
  ChartReferences,
  getChartCanvas,
  getChartColor,
  readColor,
  useChartColors,
  useFadeIn,
} from "@/registry/native/ui/chart-layers"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { renderTextChildren, Text } from "@/registry/native/ui/text"

// The parts every chart is drawn with on React Native, under the website's
// names: the measured plot, motion read from the theme, gridlines and axes in
// SVG, the crosshair, dots and tooltip as views animated on the UI thread,
// the legend, and the inspector a finger scrubs and VoiceOver adjusts. Chart
// Plot puts them together around marks of an app's own, and the line and area
// charts around theirs. The geometry comes from the same models the website
// draws.

// The plot, gridline and axis rules are read as styles and drawn into SVG.
const AnimatedG = Animated.createAnimatedComponent(G)

const chartPlotStyle = cva("cn-chart-plot")
const chartGridStyle = cva("cn-chart-grid")
const chartAxisStyle = cva("cn-chart-axis")

// --- Size ----------------------------------------------------------------------

/**
 * The plot's size, from layout, and the axis font size from the plot's
 * style. Charts draw nothing until the size is known.
 */
function useChartSize() {
  const [size, setSize] = React.useState<ChartSize | null>(null)
  const { fontScale } = useWindowDimensions()
  const plot = useResolveClassNames(chartPlotStyle())
  const fontSize = typeof plot.fontSize === "number" ? plot.fontSize : 11
  const onLayout = React.useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout
    setSize((current) =>
      current?.width === width && current.height === height
        ? current
        : { width, height }
    )
  }, [])
  return { onLayout, size, fontSize: fontSize * fontScale, fontScale }
}

// --- Motion --------------------------------------------------------------------

type ChartMotionRole = "reveal" | "move"

type ChartTiming = { duration: number; easing: (progress: number) => number }

const EASE_FALLBACK = getCubicBezier([0.23, 1, 0.32, 1])

/**
 * A role's timing from the theme: the same tokens as the website, so a
 * scoped speed retimes the chart, and none under Reduce Motion or when
 * motion is off.
 */
function useChartTiming(role: ChartMotionRole): ChartTiming {
  const motion = useMotion(role)
  const speed = useCSSVariable("--motion-speed")
  const name = MOTION_SPEED_NAMES[Number(speed ?? 1)] ?? MOTION_SPEED_NAMES[1]
  const isStill = motion.isReduced || motion.isOff
  const duration = isStill ? 0 : motion.enterMs
  return React.useMemo(() => {
    const easings = MOTION_SPEEDS[name].easings
    const curve = parseCubicBezier(
      role === "reveal" ? easings.enter : easings.move
    )
    return {
      duration,
      easing: curve ? getCubicBezier(curve) : EASE_FALLBACK,
    }
  }, [duration, name, role])
}

function animateProgress(
  timing: ChartTiming,
  onFrame: (progress: number) => void
) {
  if (timing.duration <= 0) {
    onFrame(1)
    return () => {}
  }
  let frame = 0
  const start = performance.now()
  const tick = (now: number) => {
    const linear = Math.min(1, (now - start) / timing.duration)
    onFrame(timing.easing(linear))
    if (linear < 1) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}

/** A host view React Native's IntersectionObserver can watch. */
function isObservable(value: unknown): value is Element {
  return (
    typeof value === "object" &&
    value !== null &&
    "getBoundingClientRect" in value
  )
}

/**
 * Calls `start` once a quarter of `element` is on screen, as the website's
 * draw-in waits, and returns the cleanup. React Native installs
 * IntersectionObserver only where the app enables it; without it, or
 * without a host view, `start` runs at once.
 */
function startWhenVisible(element: unknown, start: () => void) {
  if (typeof IntersectionObserver === "undefined" || !isObservable(element)) {
    start()
    return undefined
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer.disconnect()
      start()
    },
    { threshold: 0.25 }
  )
  observer.observe(element)
  return () => observer.disconnect()
}

/**
 * The draw-in: 0 until the plot is on screen, then 1 over the reveal role's
 * duration, as on the website. Where the app hasn't enabled React Native's
 * IntersectionObserver, it starts once the plot has a size. Once per mount;
 * 1 straight away when `enabled` is off.
 */
function useChartReveal(
  isReady: boolean,
  enabled: boolean,
  target?: React.RefObject<React.ComponentRef<typeof View> | null>
) {
  const timing = useChartTiming("reveal")
  const [progress, setProgress] = React.useState(enabled ? 0 : 1)
  const hasStarted = React.useRef(!enabled)
  const cancel = React.useRef(() => {})

  // Once started, the draw-in runs to the end whatever changes; only
  // unmounting stops it.
  React.useEffect(() => {
    if (hasStarted.current || !isReady) return
    const start = () => {
      hasStarted.current = true
      cancel.current = animateProgress(timing, setProgress)
    }
    // With no draw-in to watch (Reduce Motion, motion off), the chart is
    // drawn at once, as the website's is, and its fade runs on mount.
    if (timing.duration <= 0) {
      start()
      return
    }
    return startWhenVisible(target?.current, start)
  }, [isReady, target, timing])
  React.useEffect(() => () => cancel.current(), [])

  return progress
}

/**
 * Under Reduce Motion the draw-in's sweeps and growth go, but the plot still
 * fades in once, the first time it has a size, on the tooltip role as the
 * website's plot SVG does, so it doesn't appear in a single frame. Nothing
 * fades with motion off or `animate` off, and nothing changes without
 * Reduce Motion.
 */
function ChartRevealFade({
  isReady,
  enabled,
  children,
}: {
  isReady: boolean
  enabled: boolean
  children: React.ReactNode
}) {
  const tooltip = useMotion("tooltip")
  const isFading = enabled && tooltip.isReduced && !tooltip.isOff
  const opacity = useSharedValue(isFading ? 0 : 1)
  const hasStarted = React.useRef(!isFading)
  React.useEffect(() => {
    if (hasStarted.current || !isReady) return
    hasStarted.current = true
    opacity.set(
      withTiming(1, {
        duration: tooltip.enterMs,
        easing: tooltip.enterEasing,
        reduceMotion: ReduceMotion.Never,
      })
    )
  }, [isReady, tooltip, opacity])
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, style]}
    >
      {children}
    </Animated.View>
  )
}

/**
 * The draw-in as a shared value, for a reveal that only widens a clip: it
 * runs on the UI thread, so the plot doesn't re-render per frame. The same
 * timing and start as useChartReveal.
 */
function useChartRevealValue(
  isReady: boolean,
  enabled: boolean,
  target?: React.RefObject<React.ComponentRef<typeof View> | null>
) {
  const reveal = useMotion("reveal")
  const progress = useSharedValue(enabled ? 0 : 1)
  const hasStarted = React.useRef(!enabled)
  React.useEffect(() => {
    if (hasStarted.current || !isReady) return
    if (reveal.isReduced || reveal.isOff) {
      hasStarted.current = true
      progress.set(1)
      return
    }
    return startWhenVisible(target?.current, () => {
      hasStarted.current = true
      progress.set(
        withTiming(1, {
          duration: reveal.enterMs,
          easing: reveal.enterEasing,
        })
      )
    })
  }, [isReady, progress, reveal, target])
  return progress
}

/**
 * A value that morphs to each new target on the move role, as on the
 * website: `animateKey` changes with the data (morph), not the size (jump).
 */
function useChartTween<TValue>(
  target: TValue,
  interpolate: (from: TValue, to: TValue, progress: number) => TValue | null,
  animateKey: unknown
) {
  const timing = useChartTiming("move")
  const [tween, setTween] = React.useState({
    from: target,
    to: target,
    key: animateKey,
    progress: 1,
    run: 0,
  })

  const blend = (from: TValue, to: TValue, progress: number) =>
    progress >= 1 ? to : (interpolate(from, to, progress) ?? to)

  if (tween.to !== target) {
    const isDataChange = tween.key !== animateKey
    setTween({
      from: isDataChange ? blend(tween.from, tween.to, tween.progress) : target,
      to: target,
      key: animateKey,
      progress: isDataChange ? 0 : 1,
      run: tween.run + (isDataChange ? 1 : 0),
    })
  }

  const { run } = tween
  React.useEffect(() => {
    if (run === 0) return
    return animateProgress(timing, (progress) =>
      setTween((current) =>
        current.run === run ? { ...current, progress } : current
      )
    )
  }, [run, timing])

  return blend(tween.from, target, tween.progress)
}

/**
 * Tweened marks in a steady drawing order: the tweens list leaving marks
 * last, which would lift a leaving mark over the others while it fades, so
 * each keeps its place and keys that left are remembered. Pass a `getKey`
 * defined outside the component, so the result stays memoized.
 */
function useChartDrawOrder<TItem>(
  items: readonly TItem[],
  getKey: (item: TItem) => string
): readonly TItem[] {
  const keys = items.map(getKey)
  const [order, setOrder] = React.useState<readonly string[]>(keys)
  const nextOrder = getSteadyDrawOrder(order, keys)
  if (nextOrder !== order) setOrder(nextOrder)

  return React.useMemo(() => {
    const byKey = new Map(items.map((item) => [getKey(item), item]))
    const ordered = nextOrder.flatMap((key) => {
      const item = byKey.get(key)
      return item === undefined ? [] : [item]
    })
    const isInOrder = ordered.every(
      (item, position) => item === items[position]
    )
    return isInOrder ? items : ordered
  }, [items, nextOrder, getKey])
}

// --- State ---------------------------------------------------------------------

/**
 * Which series the legend has hidden, and the one it spotlights. The last
 * visible series can't be hidden.
 */
function useChartLegendState(config: ChartConfig) {
  const [hidden, setHidden] = React.useState<ReadonlySet<string>>(new Set())
  const [spotlight, setSpotlight] = React.useState<string | null>(null)
  const count = Object.keys(config).length

  const toggle = React.useCallback(
    (key: string) => {
      // A press ends the spotlight: a hidden series has nothing to light, and
      // the rest shouldn't stay dimmed until the pointer leaves.
      setSpotlight(null)
      setHidden((current) => {
        const next = new Set(current)
        if (next.has(key)) next.delete(key)
        else if (count - next.size > 1) next.add(key)
        return next
      })
    },
    [count]
  )

  return { hidden, toggle, spotlight, setSpotlight }
}

/**
 * The value axis's ends as one object while they stay the same: an app writes
 * them in place, `domain={[0, 100]}`, which is a new list every render.
 */
function useChartDomain(domain: ChartDomain | undefined) {
  const low = domain?.[0]
  const high = domain?.[1]
  return React.useMemo<ChartDomain | undefined>(
    () => (low === undefined || high === undefined ? undefined : [low, high]),
    [low, high]
  )
}

// --- SVG parts -----------------------------------------------------------------

function ChartGrid({
  ticks,
  orientation = "horizontal",
  start,
  end,
  className,
}: {
  ticks: readonly ChartTick[]
  orientation?: "horizontal" | "vertical"
  start: number
  end: number
  className?: string
}) {
  const style = useResolveClassNames(cn(chartGridStyle(), className))
  const stroke = readColor(style, "color")
  return (
    <ChartFrame data-slot="chart-grid">
      {ticks.map((tick) =>
        orientation === "horizontal" ? (
          <Line
            key={tick.value}
            x1={start}
            x2={end}
            y1={tick.position}
            y2={tick.position}
            stroke={stroke}
            strokeWidth={StyleSheet.hairlineWidth}
          />
        ) : (
          <Line
            key={tick.value}
            y1={start}
            y2={end}
            x1={tick.position}
            x2={tick.position}
            stroke={stroke}
            strokeWidth={StyleSheet.hairlineWidth}
          />
        )
      )}
    </ChartFrame>
  )
}

function ChartAxis({
  ticks,
  side,
  offset,
  className,
}: {
  ticks: readonly { position: number; label: string }[]
  side: "start" | "bottom"
  offset: number
  className?: string
}) {
  const { fontScale } = useWindowDimensions()
  const { fontFamily } = useResolveClassNames("font-sans")
  const style = useResolveClassNames(cn(chartAxisStyle(), className))
  const fill = readColor(style, "color")
  const fontSize =
    (typeof style.fontSize === "number" ? style.fontSize : 11) * fontScale
  return (
    <ChartFrame data-slot="chart-axis">
      {ticks.map((tick, index) =>
        side === "start" ? (
          <SvgText
            key={`${tick.label}-${index}`}
            x={offset}
            y={tick.position + fontSize * 0.35}
            fill={fill}
            fontSize={fontSize}
            fontFamily={fontFamily}
            textAnchor="end"
          >
            {tick.label}
          </SvgText>
        ) : (
          <SvgText
            key={`${tick.label}-${index}`}
            x={tick.position}
            y={offset + fontSize * 0.9}
            fill={fill}
            fontSize={fontSize}
            fontFamily={fontFamily}
            textAnchor="middle"
          >
            {tick.label}
          </SvgText>
        )
      )}
    </ChartFrame>
  )
}

/**
 * A mark that fades back while another is spotlit or inspected, or while it
 * leaves the data, on the feedback timing both ways, as the website's
 * data-dimmed transition. Reduce Motion keeps it: a fade isn't movement.
 */
function ChartDimmable({
  isDimmed,
  dimmedOpacity,
  children,
}: {
  isDimmed: boolean
  dimmedOpacity: number
  children: React.ReactNode
}) {
  const feedback = useMotion("feedback")
  const target = isDimmed ? dimmedOpacity : 1
  const opacity = useSharedValue(target)
  React.useEffect(() => {
    opacity.set(
      feedback.isOff
        ? target
        : withTiming(target, {
            duration: feedback.enterMs,
            easing: feedback.feedbackEasing,
            reduceMotion: ReduceMotion.Never,
          })
    )
  }, [target, opacity, feedback])
  const animatedProps = useAnimatedProps(() => ({ opacity: opacity.get() }))
  return <AnimatedG animatedProps={animatedProps}>{children}</AnimatedG>
}

/**
 * A mark's labels: they fade in with an arriving mark on the move role, and
 * out to `leavingOpacity` while it leaves, as the website's label presence
 * rule does, instead of popping. Reduce Motion keeps the fade.
 */
function ChartLabelPresence({
  isLeaving,
  leavingOpacity,
  children,
}: {
  isLeaving: boolean
  leavingOpacity: number
  children: React.ReactNode
}) {
  const move = useMotion("move")
  const target = isLeaving ? leavingOpacity : 1
  const opacity = useSharedValue(move.isOff ? target : 0)
  React.useEffect(() => {
    opacity.set(
      move.isOff
        ? target
        : withTiming(target, {
            duration: move.enterMs,
            easing: move.moveEasing,
            reduceMotion: ReduceMotion.Never,
          })
    )
  }, [target, opacity, move])
  const animatedProps = useAnimatedProps(() => ({ opacity: opacity.get() }))
  return <AnimatedG animatedProps={animatedProps}>{children}</AnimatedG>
}

// --- Overlays ------------------------------------------------------------------
// The crosshair, dots, band and tooltip follow a finger, so they are views
// moved by Reanimated on the UI thread, over the SVG.

/**
 * A position that glides to each new value on the glide role. It lands on
 * its first value once `isReady` (a tooltip once it has been measured) and
 * glides from there.
 */
function useGlide(value: number, isReady = true) {
  const glide = useMotion("glide")
  const shared = useSharedValue(value)
  const hasLanded = React.useRef(false)
  React.useEffect(() => {
    if (!isReady) return
    if (!hasLanded.current || glide.isReduced || glide.isOff) {
      hasLanded.current = true
      shared.set(value)
      return
    }
    shared.set(
      withTiming(value, {
        duration: glide.enterMs,
        easing: glide.enterEasing,
      })
    )
  }, [value, isReady, shared, glide])
  return shared
}

// Native reads tooltip timing from the theme, independent of the chart host.
function useChartPresence<TValue extends number | string>(
  _ref: React.RefObject<unknown>,
  value: TValue | null
) {
  const tooltip = useMotion("tooltip")
  const [held, setHeld] = React.useState(value)
  if (value !== null && held !== value) setHeld(value)
  const isLeaving = value === null && held !== null
  const exitMs = tooltip.isOff ? 0 : tooltip.exitMs
  React.useEffect(() => {
    if (!isLeaving) return
    const timer = setTimeout(() => setHeld(null), exitMs)
    return () => clearTimeout(timer)
  }, [isLeaving, exitMs])
  return { value: value ?? held, isLeaving }
}

/**
 * An overlay's exit: it fades out on the tooltip role as it unmounts, Reduce
 * Motion included, since a fade moves nothing.
 */
function useFadeOut() {
  const tooltip = useMotion("tooltip")
  return React.useMemo(() => {
    if (tooltip.isOff) return undefined
    const exit = {
      duration: tooltip.exitMs,
      easing: tooltip.exitEasing,
      reduceMotion: ReduceMotion.Never,
    }
    return () => {
      "worklet"
      return {
        initialValues: { opacity: 1 },
        animations: { opacity: withTiming(0, exit) },
      }
    }
  }, [tooltip])
}

/** The vertical hairline that finds the inspected index. */
function ChartCrosshair({
  x,
  top,
  bottom,
  leaving,
  className,
}: {
  x: number
  top: number
  bottom: number
  leaving?: boolean
  className?: string
}) {
  const position = useGlide(x)
  const opacity = useFadeIn(false, leaving)
  const exiting = useFadeOut()
  const animated = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateX: position.get() }],
  }))
  return (
    <Animated.View
      data-slot="chart-crosshair"
      exiting={leaving ? undefined : exiting}
      pointerEvents="none"
      className={cn("cn-chart-crosshair absolute left-0", className)}
      style={[
        { top, height: bottom - top, width: StyleSheet.hairlineWidth },
        animated,
      ]}
    >
      <View className="cn-chart-crosshair-line flex-1" />
    </Animated.View>
  )
}

/** A series' dot at the inspected index, ringed in the surface. */
function ChartDot({
  point,
  color,
  leaving,
  className,
}: {
  point: ChartPoint
  color: string
  leaving?: boolean
  className?: string
}) {
  const x = useGlide(point.x)
  const y = useGlide(point.y)
  const opacity = useFadeIn(false, leaving)
  const exiting = useFadeOut()
  const animated = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateX: x.get() - 6 }, { translateY: y.get() - 6 }],
  }))
  return (
    <Animated.View
      data-slot="chart-dot"
      exiting={leaving ? undefined : exiting}
      pointerEvents="none"
      className={cn("cn-chart-dot absolute top-0 left-0", className)}
      style={animated}
    >
      <View
        className="cn-chart-dot-mark size-3 rounded-full"
        style={{ backgroundColor: color }}
      />
    </Animated.View>
  )
}

/** The category under the finger on bar charts: a faint wash that glides. */
function ChartBand({
  rect,
  leaving,
  className,
}: {
  rect: { x: number; y: number; width: number; height: number }
  leaving?: boolean
  className?: string
}) {
  const x = useGlide(rect.x)
  const y = useGlide(rect.y)
  const opacity = useFadeIn(false, leaving)
  const exiting = useFadeOut()
  const animated = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateX: x.get() }, { translateY: y.get() }],
  }))
  return (
    <Animated.View
      data-slot="chart-band"
      exiting={leaving ? undefined : exiting}
      pointerEvents="none"
      className={cn("cn-chart-band absolute top-0 left-0", className)}
      style={[{ width: rect.width, height: rect.height }, animated]}
    >
      <View className="cn-chart-band-mark flex-1" />
    </Animated.View>
  )
}

/**
 * The readout for the inspected mark, above the finger so the finger never
 * covers it: its title, then a row per series with the value first in
 * weight.
 */
function ChartTooltip({
  content,
  anchor,
  frame,
  colors,
  side = "top",
  leaving,
  className,
  children,
}: {
  content: ChartTooltipContent
  anchor: ChartPoint
  frame: ChartSize
  colors: Record<string, string>
  side?: "end" | "top"
  leaving?: boolean
  className?: string
  /** Replaces the title, the rows and the note inside the surface. */
  children?: React.ReactNode
}) {
  const [size, setSize] = React.useState<ChartSize | null>(null)
  const position = size
    ? getTooltipPosition({ anchor, frame, tooltip: size, side })
    : { x: 0, y: 0 }
  const isPlaced = size !== null
  const x = useGlide(position.x, isPlaced)
  const y = useGlide(position.y, isPlaced)
  const opacity = useFadeIn(false, leaving)
  const exiting = useFadeOut()
  const animated = useAnimatedStyle(() => ({
    opacity: isPlaced ? opacity.get() : 0,
    transform: [{ translateX: x.get() }, { translateY: y.get() }],
  }))

  return (
    <Animated.View
      data-slot="chart-tooltip"
      exiting={leaving ? undefined : exiting}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className={cn(
        "cn-chart-tooltip-positioner absolute top-0 left-0",
        className
      )}
      style={animated}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout
        setSize((current) =>
          current?.width === width && current.height === height
            ? current
            : { width, height }
        )
      }}
    >
      <View
        data-slot="chart-tooltip-content"
        className="cn-chart-tooltip-content"
      >
        {children === undefined ? (
          <ChartTooltipRows content={content} colors={colors} />
        ) : (
          renderTextChildren(children)
        )}
      </View>
    </Animated.View>
  )
}

/** The tooltip's own content: a title, a row per series and a note. */
function ChartTooltipRows({
  content,
  colors,
}: {
  content: ChartTooltipContent
  colors: Record<string, string>
}) {
  return (
    <>
      <Text data-slot="chart-tooltip-title" className="cn-chart-tooltip-title">
        {content.title}
      </Text>
      {content.rows.map((row) => (
        <View
          key={row.key}
          data-slot="chart-tooltip-row"
          className="cn-chart-tooltip-row flex-row items-center"
        >
          <View
            data-slot="chart-tooltip-key"
            data-dashed={row.dashed}
            className="cn-chart-tooltip-key flex-row justify-between"
            style={
              row.dashed
                ? undefined
                : { backgroundColor: getChartColor(row.paint, colors) }
            }
          >
            {row.dashed && (
              <DashedKey color={getChartColor(row.paint, colors)} />
            )}
          </View>
          <Text
            data-slot="chart-tooltip-label"
            numberOfLines={1}
            className="cn-chart-tooltip-label shrink"
          >
            {row.label}
          </Text>
          <Text
            data-slot="chart-tooltip-value"
            className="cn-chart-tooltip-value"
          >
            {row.value}
          </Text>
        </View>
      ))}
      {content.note ? (
        <Text data-slot="chart-tooltip-note" className="cn-chart-tooltip-note">
          {content.note}
        </Text>
      ) : null}
    </>
  )
}

/** The tooltip, with an app's own content when it draws some. */
function ChartReadout<TDatum extends ChartDatum>({
  index,
  datum,
  content,
  renderTooltip,
  ...props
}: Omit<React.ComponentProps<typeof ChartTooltip>, "children"> & {
  index: number
  datum: TDatum
  renderTooltip?: (state: ChartTooltipState<TDatum>) => React.ReactNode
}) {
  if (!renderTooltip) return <ChartTooltip content={content} {...props} />
  const children = renderTooltip({ index, datum, content })
  // Nothing to show for this row, so no empty surface either.
  if (children === null || children === undefined || children === false) {
    return null
  }
  return (
    <ChartTooltip content={content} {...props}>
      {children}
    </ChartTooltip>
  )
}

/**
 * A dashed series' key: two short strokes, as its line is drawn. React
 * Native has no dashed fill, so the key draws the dashes itself.
 */
function DashedKey({ color }: { color: string }) {
  return (
    <>
      <View
        className="h-full w-1 rounded-full"
        style={{ backgroundColor: color }}
      />
      <View
        className="h-full w-1 rounded-full"
        style={{ backgroundColor: color }}
      />
    </>
  )
}

// --- Legend --------------------------------------------------------------------

/**
 * A toggle per series: a press hides or shows it, a long press spotlights it
 * until the finger lifts.
 */
function ChartLegend({
  series,
  hidden,
  onToggle,
  onSpotlight,
  colors,
  shape = "square",
  labels,
  className,
}: {
  series: readonly ChartSeries[]
  hidden: ReadonlySet<string>
  onToggle: (key: string) => void
  onSpotlight: (key: string | null) => void
  colors: Record<string, string>
  shape?: "line" | "square"
  labels?: Partial<ChartLabels>
  className?: string
}) {
  const words = useLabels(CHART_LABELS, labels)
  const feedback = useFeedback()
  return (
    <View
      data-slot="chart-legend"
      accessibilityLabel={words.series}
      className={cn(
        "cn-chart-legend flex-row flex-wrap items-center",
        className
      )}
    >
      {series.map((item) => {
        const isHidden = hidden.has(item.key)
        return (
          <Pressable
            key={item.key}
            data-slot="chart-legend-item"
            data-hidden={isHidden}
            accessibilityRole="button"
            accessibilityState={{ selected: !isHidden }}
            accessibilityLabel={item.label}
            className="cn-chart-legend-item flex-row items-center"
            onPress={() => {
              feedback(isHidden ? "toggle-on" : "toggle-off")
              onToggle(item.key)
            }}
            onLongPress={() => {
              if (!isHidden) onSpotlight(item.key)
            }}
            onPressOut={() => onSpotlight(null)}
          >
            <View
              data-slot="chart-legend-key"
              data-shape={shape}
              data-hidden={isHidden}
              className="cn-chart-legend-key flex-row justify-between"
              style={
                isHidden
                  ? { borderColor: getChartColor(item.paint, colors) }
                  : item.dashed && shape === "line"
                    ? undefined
                    : { backgroundColor: getChartColor(item.paint, colors) }
              }
            >
              {item.dashed && shape === "line" && !isHidden && (
                <DashedKey color={getChartColor(item.paint, colors)} />
              )}
            </View>
            <Text data-hidden={isHidden} className="cn-chart-legend-label">
              {item.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

// --- Inspector -----------------------------------------------------------------

const SCRUB_START = 8
const SCRUB_HOLD = 250

/**
 * The finger's and VoiceOver's way into the marks. A sideways drag scrubs
 * (after 8pt, so a vertical scroll still scrolls the page) and a tap picks
 * the nearest mark, each snap with a tick. To VoiceOver it is an adjustable
 * element: swipe up and down to step, its value reads the tooltip.
 * `scrub="hold"` starts the scrub after a press and hold instead, for a
 * chart inside a sideways scroller, whose drags must scroll. `getStep`
 * replaces the steps VoiceOver takes, as the keyboard's on the website.
 */
function ChartInspector({
  label,
  count,
  active,
  onActiveChange,
  getIndexAt,
  getStep = getSteppedIndex,
  scrub = "drag",
  valueText,
  labels,
  className,
  ...props
}: Omit<ViewProps, "children"> & {
  label: string
  count: number
  active: number | null
  onActiveChange: (index: number | null) => void
  getIndexAt: (point: ChartPoint) => number
  /** Where a step moves the inspected mark, or null when it doesn't. */
  getStep?: (current: number, key: string, count: number) => number | null
  /** What starts a scrub: a sideways drag, or a press and hold. */
  scrub?: "drag" | "hold"
  valueText?: string
  labels?: Partial<ChartLabels>
  className?: string
}) {
  const words = useLabels(CHART_LABELS, labels)
  const feedback = useFeedback()
  const last = React.useRef<number | null>(null)
  const isScrubbing = useSharedValue(false)
  const lastTickAt = React.useRef<number | null>(null)
  const pendingTick = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelPendingTick = React.useCallback(() => {
    if (pendingTick.current === null) return
    clearTimeout(pendingTick.current)
    pendingTick.current = null
  }, [])
  // Snaps closer than CHART_TICK_GAP skip their tick, and the mark the
  // finger comes to rest on gets it once the gap has passed.
  const tick = React.useCallback(
    (index: number) => {
      cancelPendingTick()
      const now = Date.now()
      const decision = getScrubTick(now, lastTickAt.current)
      if (decision.isPlayed) {
        lastTickAt.current = now
        feedback("tick")
        return
      }
      pendingTick.current = setTimeout(() => {
        pendingTick.current = null
        if (last.current !== index) return
        lastTickAt.current = Date.now()
        feedback("tick")
      }, decision.wait)
    },
    [cancelPendingTick, feedback]
  )
  React.useEffect(() => cancelPendingTick, [cancelPendingTick])

  const pick = React.useCallback(
    (x: number, y: number) => {
      const index = getIndexAt({ x, y })
      const next = index < 0 ? null : index
      // Every report re-renders the chart: a finger moving within one mark
      // reports nothing.
      if (next === last.current) return
      // Set first: a held tick checks the finger is still on its mark.
      last.current = next
      if (next !== null) tick(next)
      onActiveChange(next)
    },
    [getIndexAt, onActiveChange, tick]
  )
  // A tap pins the readout to the nearest mark; tapping that mark again lets
  // it go.
  const tapAt = React.useCallback(
    (x: number, y: number) => {
      const index = getIndexAt({ x, y })
      if (index < 0 || index === last.current) {
        last.current = null
        cancelPendingTick()
        lastTickAt.current = null
        onActiveChange(null)
        return
      }
      pick(x, y)
    },
    [cancelPendingTick, getIndexAt, onActiveChange, pick]
  )
  const release = React.useCallback(() => {
    last.current = null
    cancelPendingTick()
    lastTickAt.current = null
    onActiveChange(null)
  }, [cancelPendingTick, onActiveChange])

  const touch = useReleasedCallbacks({ pick, release, tapAt })
  const gesture = React.useMemo(() => {
    const { pick, release, tapAt } = touch
    const start =
      scrub === "hold"
        ? Gesture.Pan().activateAfterLongPress(SCRUB_HOLD)
        : Gesture.Pan()
            .activeOffsetX([-SCRUB_START, SCRUB_START])
            .failOffsetY([-SCRUB_START, SCRUB_START])
    // The chain starts from a variable, which the Reanimated plugin doesn't
    // recognise as a gesture, so the callbacks name themselves worklets.
    const pan = start
      .onStart((event) => {
        "worklet"
        isScrubbing.set(true)
        runOnJS(pick)(event.x, event.y)
      })
      .onUpdate((event) => {
        "worklet"
        runOnJS(pick)(event.x, event.y)
      })
      .onFinalize(() => {
        "worklet"
        // Only a scrub lets go when the finger lifts.
        if (!isScrubbing.get()) return
        isScrubbing.set(false)
        runOnJS(release)()
      })
    const tap = Gesture.Tap().onEnd((event, isSuccess) => {
      if (isSuccess) runOnJS(tapAt)(event.x, event.y)
    })
    return Gesture.Race(pan, tap)
  }, [isScrubbing, scrub, touch])

  return (
    <GestureDetector gesture={gesture}>
      <View
        data-slot="chart-inspector"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={words.inspect(label)}
        accessibilityValue={valueText ? { text: valueText } : undefined}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(event) => {
          const key =
            event.nativeEvent.actionName === "increment"
              ? "ArrowRight"
              : "ArrowLeft"
          const next = getStep(active ?? -1, key, count)
          if (next === null) return
          // A later scrub compares with the last report, so this step counts.
          last.current = next
          onActiveChange(next)
        }}
        className={cn("cn-chart-inspector absolute inset-0", className)}
        {...props}
      />
    </GestureDetector>
  )
}

// --- Table and empty -------------------------------------------------------------

/**
 * The website's hidden table has no native counterpart: VoiceOver and
 * TalkBack read every value through the inspector instead, one mark at a
 * time. Kept so a chart's parts are the same on both platforms.
 */
function ChartDataTable(_props: {
  label: string
  table: ChartTableData
  labels?: Partial<ChartLabels>
}) {
  return null
}

/**
 * A minimal chart's first and last labels under the plot, in place of an
 * axis: the range the marks cover, and its line before the data.
 */
function ChartEnds({
  labels,
  className,
}: {
  labels: readonly string[]
  className?: string
}) {
  return (
    <View
      data-slot="chart-ends"
      aria-hidden
      className={cn("cn-chart-ends flex-row justify-between", className)}
    >
      <Text className="cn-chart-ends-text">{labels[0] ?? "\u00a0"}</Text>
      {labels.length > 1 && (
        <Text className="cn-chart-ends-text">{labels.at(-1)}</Text>
      )}
    </View>
  )
}

/** A plot with nothing to draw: why, or a placeholder until its first data is in. */
function ChartEmpty({
  loading = false,
  labels,
  children,
  className,
}: {
  loading?: boolean
  labels?: Partial<ChartLabels>
  children?: React.ReactNode
  className?: string
}) {
  const words = useLabels(CHART_LABELS, labels)
  if (loading)
    return (
      <Skeleton
        data-slot="chart-skeleton"
        className={cn("absolute inset-0", className)}
      />
    )
  return (
    <View
      data-slot="chart-empty"
      className={cn(
        "cn-chart-empty absolute inset-0 items-center justify-center",
        className
      )}
    >
      {typeof children === "string" || children === undefined ? (
        <Text className="cn-chart-empty-text">{children ?? words.empty}</Text>
      ) : (
        children
      )}
    </View>
  )
}

// --- Plot ----------------------------------------------------------------------

type ChartPlotProps<TDatum extends ChartDatum> = {
  data: readonly TDatum[]
  config: ChartConfig
  /** The field each datum is placed by along the index axis. */
  index: keyof TDatum & string
  /** The chart's accessible name. */
  label: string
  /**
   * Rows side by side, or each at its date. A time axis reads a `Date`, an ISO
   * string or a timestamp, sorts the rows and leaves out dates it can't read.
   */
  scale?: ChartScale
  /** The value axis's ends. One left `"auto"` is worked out from the data. */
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
  loading?: boolean
  empty?: React.ReactNode
  onActiveChange?: (active: ChartActive<TDatum> | null) => void
  /** What a time axis writes its dates in; the root's language by default. */
  locale?: string
  labels?: Partial<ChartLabels>
  /** Reference lines and areas, and layers of your own marks. */
  children?: React.ReactNode
} & Omit<ViewProps, "children">

/** What a chart built on the plot draws its marks from. */
type ChartMarks = {
  /** Unique in the app, for the marks' gradients. */
  id: string
  /** Each series as drawn now: between two layouts while they morph. */
  series: readonly LineSeriesGeometry[]
  positions: readonly number[]
  spotlight: string | null
  /** The theme's colours by token, for the series' paints. */
  colors: Record<string, string>
}

const FALLBACK_SIZE = { width: 320, height: 200 }
const NO_SERIES: LineSeriesGeometry[] = []

function getSeriesKey(item: LineSeriesGeometry) {
  return item.key
}

function toSvgId(id: string) {
  return id.replace(/[^a-zA-Z0-9_-]/g, "")
}

/**
 * The plot Line Chart, Area Chart and Chart Plot share: gridlines and axes in
 * SVG, and over them an app's layers, the crosshair, dots and tooltip a finger
 * moves. Marks reveal from the start edge once the plot has a size, and morph
 * point by point when the data, the stacking, the domain or the visible series
 * change.
 */
function ChartSeriesPlot<TDatum extends ChartDatum>({
  data,
  config,
  index,
  label,
  scale = "even",
  domain: ownDomain,
  stack = "none",
  formatValue,
  formatIndex,
  renderTooltip,
  legend,
  legendShape,
  minimal = false,
  tooltip = true,
  animate = true,
  loading = false,
  empty,
  onActiveChange,
  locale: ownLocale,
  labels: ownLabels,
  renderMarks,
  children,
  className,
  plotClassName,
  ...props
}: ChartPlotProps<TDatum> & {
  stack?: ChartStack
  animate?: boolean
  legendShape?: "line" | "square"
  /** The chart's marks. A plot without them leaves every mark to the app. */
  renderMarks?: (marks: ChartMarks) => React.ReactNode
  plotClassName?: string
}) {
  const id = toSvgId(React.useId())
  const { onLayout, size, fontSize } = useChartSize()
  const { hidden, toggle, spotlight, setSpotlight } =
    useChartLegendState(config)
  const [active, setActive] = React.useState<number | null>(null)
  const locale = useLocale(ownLocale)
  const labels = useLabels(CHART_LABELS, ownLabels)
  const domain = useChartDomain(ownDomain)
  const weekStart = React.useMemo(
    () => (scale === "time" ? getWeekStart(locale) : undefined),
    [scale, locale]
  )

  const allSeries = React.useMemo(() => getChartSeries(config), [config])
  const colors = useChartColors(allSeries.map((item) => item.paint))
  const rows = React.useMemo(
    () => getChartRows(data, index, scale),
    [data, index, scale]
  )
  const model = React.useMemo(
    () =>
      getLineChartModel({
        data: rows.data,
        time: rows.time,
        config,
        index,
        size: size ?? FALLBACK_SIZE,
        fontSize,
        stack,
        hidden,
        formatIndex,
        minimal,
        domain,
        locale,
        weekStart,
      }),
    [
      rows,
      config,
      index,
      size,
      fontSize,
      stack,
      hidden,
      formatIndex,
      minimal,
      domain,
      locale,
      weekStart,
    ]
  )
  const dataVersion = React.useMemo(
    () => ({ rows, config, stack, hidden, domain }),
    [rows, config, stack, hidden, domain]
  )
  const plotRef = React.useRef<React.ComponentRef<typeof View>>(null)
  const reveal = useChartRevealValue(size !== null, animate, plotRef)
  const series = useChartTween(
    size ? model.series : NO_SERIES,
    interpolateLineSeries,
    animate ? dataVersion : null
  )
  const drawnSeries = useChartDrawOrder(series, getSeriesKey)

  const count = rows.data.length
  const activeIndex = active !== null && active < count ? active : null
  const activeDatum = activeIndex === null ? undefined : rows.data[activeIndex]
  const content =
    activeIndex === null
      ? null
      : getLineTooltip(model, activeIndex, formatValue)
  const table = React.useMemo(
    () => getLineTable(model, formatValue),
    [model, formatValue]
  )

  /** A drawn row's place in the data given: a time axis may have sorted it. */
  const toDataIndex = (position: number) => rows.order?.[position] ?? position
  const inspect = (next: number | null) => {
    setActive(next)
    const datum = next === null ? undefined : rows.data[next]
    onActiveChange?.(
      next === null || datum === undefined
        ? null
        : { index: toDataIndex(next), datum }
    )
  }

  const hasMarks = renderMarks !== undefined
  const { plot, valueTicks } = model.layout
  const frame = React.useMemo<ChartPlotFrame>(
    () => ({
      plot: model.layout.plot,
      size: size ?? FALLBACK_SIZE,
      fontSize,
      orientation: model.layout.orientation,
      step: 0,
      toX: model.indexAxis.toPosition,
      toY: model.layout.scale.toPixel,
      formatIndex: model.indexAxis.toLabel,
      formatValue: (value) =>
        stack === "expand"
          ? formatChartPercent(value)
          : (formatValue?.(value, model.series[0]?.key ?? "") ??
            formatChartNumber(value)),
      getCover: (rect) => getSeriesCover(model, rect, hasMarks),
      positions: model.positions,
      data: rows.data,
      series: model.series.map((item) => ({
        key: item.key,
        label: item.label,
        color: getChartColor(item.paint, colors),
      })),
      labels,
    }),
    [model, size, fontSize, stack, formatValue, hasMarks, rows, colors, labels]
  )

  const isEmpty = count === 0
  const hasLayers =
    !isEmpty &&
    children !== undefined &&
    children !== null &&
    children !== false
  const showLegend = legend ?? allSeries.length > 1
  const plotStart = plot.x
  const plotWidth = plot.width
  const plotEnd = plot.y + plot.height
  const fullWidth = size?.width ?? 0
  // The draw-in only widens a window on the marks, so it runs on the UI thread
  // and the plot doesn't re-render per frame. The window is a view: Android
  // never redraws what an animated ClipPath uncovers.
  const revealStyle = useAnimatedStyle(() => ({
    width: reveal.get() >= 1 ? fullWidth : plotStart + plotWidth * reveal.get(),
  }))
  // A fixed domain can leave values outside, whose marks end at the plot.
  const clip = domain
    ? { top: plot.y - 1, height: plot.height + 2 }
    : { top: 0, height: size?.height ?? 0 }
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
  const highest = Math.min(...activeTops.map((entry) => entry.top))
  const anchor =
    activeIndex === null
      ? null
      : {
          x: model.positions[activeIndex] ?? 0,
          y: activeTops.length
            ? domain
              ? Math.min(Math.max(highest, plot.y), plotEnd)
              : highest
            : plot.y + plot.height / 2,
        }
  const front = hasLayers && <ChartLayers pass="front">{children}</ChartLayers>

  return (
    <ChartLayersProvider frame={frame} activeIndex={activeIndex}>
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
                {...getChartCanvas(size)}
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
                  offset={plotEnd + CHART_LABEL_GAP}
                  ticks={model.indexTicks}
                />
                {hasLayers && (
                  <ChartLayers pass="behind">{children}</ChartLayers>
                )}
                {!hasMarks && front}
              </Svg>
              {renderMarks && (
                <Animated.View
                  style={[
                    {
                      position: "absolute",
                      left: 0,
                      overflow: "hidden",
                      ...clip,
                    },
                    revealStyle,
                  ]}
                >
                  <Svg
                    width={size.width}
                    height={size.height}
                    style={{ marginTop: -clip.top }}
                    importantForAccessibility="no-hide-descendants"
                  >
                    {renderMarks({
                      id,
                      series: drawnSeries,
                      positions: model.positions,
                      spotlight,
                      colors,
                    })}
                  </Svg>
                </Animated.View>
              )}
              {hasMarks && front && (
                <Svg
                  {...getChartCanvas(size)}
                  importantForAccessibility="no-hide-descendants"
                >
                  {front}
                </Svg>
              )}
            </ChartRevealFade>
          )}
          {activeIndex !== null && (
            <ChartCrosshair
              x={model.positions[activeIndex] ?? 0}
              top={plot.y}
              bottom={plotEnd}
            />
          )}
          {hasMarks &&
            activeTops
              .filter(
                ({ top }) => !domain || (top >= clip.top && top <= plotEnd + 1)
              )
              .map(({ item, top }) => (
                <ChartDot
                  key={item.key}
                  point={{ x: model.positions[activeIndex ?? 0] ?? 0, y: top }}
                  color={getChartColor(item.paint, colors)}
                />
              ))}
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
                index={toDataIndex(activeIndex)}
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
              count={count}
              active={activeIndex}
              onActiveChange={inspect}
              getIndexAt={(point) => getNearestIndex(model.positions, point.x)}
              valueText={content ? getTooltipText(content) : undefined}
              labels={labels}
            />
          )}
          {hasLayers && <ChartReferences>{children}</ChartReferences>}
        </View>
        {minimal && (!isEmpty || loading) && (
          <ChartEnds
            labels={[0, count - 1].slice(0, count).map(model.getLabel)}
          />
        )}
        {showLegend && (
          <ChartLegend
            series={allSeries}
            hidden={hidden}
            onToggle={toggle}
            onSpotlight={setSpotlight}
            colors={colors}
            shape={legendShape}
            labels={labels}
          />
        )}
        <ChartDataTable label={label} table={table} labels={labels} />
      </View>
    </ChartLayersProvider>
  )
}

/**
 * A chart with no marks of its own: axes, gridlines, the inspector, the
 * tooltip, the legend and the hidden table around the layers you give it.
 * Build a scatter, bubbles or error bars from `ChartLayer`.
 */
function ChartPlot<TDatum extends ChartDatum>({
  className,
  ...props
}: ChartPlotProps<TDatum>) {
  return (
    <ChartSeriesPlot
      data-slot="chart-plot-root"
      className={cn("cn-chart-plot-root", className)}
      {...props}
      animate={false}
    />
  )
}

export type {
  ChartActive,
  ChartColor,
  ChartConfig,
  ChartDatum,
  ChartDomain,
  ChartSeriesConfig,
  ChartTooltipContent,
  ChartTooltipState,
} from "@/registry/fabricator/shared/lib/chart-model"
export { type ChartScale } from "@/registry/fabricator/shared/lib/chart-plot-model"
export {
  ChartLayer,
  type ChartPlotState,
  ChartReferenceArea,
  type ChartReferenceAreaProps,
  ChartReferenceLine,
  type ChartReferenceLineProps,
  useChartPlot,
} from "@/registry/native/ui/chart-layers"
export { CHART_LABELS, type ChartLabels }

export {
  ChartAxis,
  ChartBand,
  ChartCrosshair,
  ChartDataTable,
  ChartDimmable,
  ChartDot,
  ChartEmpty,
  ChartEnds,
  ChartFrame,
  ChartGrid,
  ChartInspector,
  ChartLabelPresence,
  ChartLegend,
  type ChartMarks,
  ChartPlot,
  type ChartPlotProps,
  ChartReadout,
  ChartRevealFade,
  ChartSeriesPlot,
  ChartTooltip,
  getChartColor,
  useChartColors,
  useChartDomain,
  useChartDrawOrder,
  useChartLegendState,
  useChartPresence,
  useChartReveal,
  useChartRevealValue,
  useChartSize,
  useChartTween,
  useFadeIn,
  useFadeOut,
  useGlide,
}
