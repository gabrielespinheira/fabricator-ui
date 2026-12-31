import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { View, type ViewProps } from "react-native"
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Stop,
} from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import {
  type ChartColor,
  getChartPaint,
} from "@/registry/fabricator/shared/lib/chart-model"
import {
  createSignalRandom,
  getBurstTargets,
  getSignalCurve,
  getSignalDotsPath,
  getSignalDuration,
  getSignalFrame,
  getSignalMapAspect,
  getSignalMapLayout,
  getSignalMapTable,
  getSignalPointAt,
  getSignalRipple,
  getSignalRippleDots,
  getSignalRipplePaths,
  getSignalRoutePath,
  getSignalRoutes,
  getSignalTooltip,
  pickSignalRoute,
  SIGNAL_FLIGHT_END,
  type SignalCurve,
  type SignalMapDotShape,
  type SignalMapGrid,
  type SignalMapProjection,
  type SignalPoint,
} from "@/registry/fabricator/shared/lib/chart-signal-map-model"
import { useMotion } from "@/registry/native/lib/motion"
import { useAppActive } from "@/registry/native/lib/motion-policy"
import { useNetwork } from "@/registry/native/lib/network"
import {
  ChartDataTable,
  ChartInspector,
  ChartTooltip,
  getChartColor,
  useChartColors,
  useChartSize,
} from "@/registry/native/ui/chart-kit"
import { Text } from "@/registry/native/ui/text"

// A dotted world with signals arcing between places, from the website's
// model: land as one path of dots, points as markers, and signals with a
// fading trail that bow upward, leave a faint trace and ring the dots where
// they land. Signals launch on their own once the map has a size; a tap on
// a point names it and bursts signals from it.

// Read as styles and drawn into SVG: land, sea and the markers' ring.
const landStyle = cva("cn-signal-map-land")
const oceanStyle = cva("cn-signal-map-ocean")
const markerStyle = cva("cn-signal-map-marker")

type SignalMapActions = {
  send: (from: string, to: string) => void
  burst: (from: string) => void
}

type SignalMapProps = {
  points: readonly SignalPoint[]
  routes?: readonly (readonly [string, string])[]
  label: string
  projection?: SignalMapProjection
  density?: number
  grid?: SignalMapGrid
  dotShape?: SignalMapDotShape
  ocean?: boolean
  markers?: boolean
  trace?: boolean
  ripple?: boolean
  labels?: "hover" | "always" | "none"
  autoplay?: boolean
  rate?: number
  interactive?: boolean
  color?: ChartColor
  actionsRef?: React.Ref<SignalMapActions>
  formatValue?: (value: number, key: string) => string
  animate?: boolean
  loading?: boolean
} & Omit<ViewProps, "children">

type Signal = {
  id: number
  curve: SignalCurve
  route: string
  /** The dots its landing can light, so a frame doesn't ask the whole map. */
  near: ReturnType<typeof getSignalRippleDots>
  start: number
  duration: number
}

/** How long a signal flies across half the map, in reveal roles. */
const FLIGHT_REVEALS = 2.2
const MAX_SIGNALS = 12

function readColor(style: { color?: unknown }) {
  return typeof style.color === "string" ? style.color : undefined
}

type SignalFlightsHandle = { launch: (signal: Signal) => void }

/**
 * The signals in the air, on a drawing of their own: a frame draws them and
 * leaves the map's thousands of dots, and its React tree, alone.
 */
function SignalFlights({
  ref,
  width,
  height,
  spacing,
  dotRadius,
  dotShape,
  fill,
  trace,
  ripple,
  isFading,
}: {
  ref: React.Ref<SignalFlightsHandle>
  width: number
  height: number
  spacing: number
  dotRadius: number
  dotShape: SignalMapDotShape
  fill: string | undefined
  trace: boolean
  ripple: boolean
  isFading: boolean
}) {
  const gradientId = React.useId().replace(/:/g, "")
  const [{ signals, now }, setFlights] = React.useState<{
    signals: readonly Signal[]
    now: number
  }>({ signals: [], now: 0 })

  React.useImperativeHandle(
    ref,
    () => ({
      launch: (signal) =>
        setFlights((current) => ({
          now: current.now,
          signals: [...current.signals, signal].slice(-MAX_SIGNALS),
        })),
    }),
    []
  )

  const isFlying = signals.length > 0
  React.useEffect(() => {
    if (!isFlying) return
    let frame = 0
    const tick = (time: number) => {
      setFlights((current) => ({
        now: time,
        signals: current.signals.filter(
          (signal) =>
            (time - signal.start) / signal.duration < SIGNAL_FLIGHT_END
        ),
      }))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [isFlying])

  if (!isFlying) return null
  const frames = signals.map((signal) => ({
    signal,
    frame: getSignalFrame(
      signal.curve,
      Math.max(0, (now - signal.start) / signal.duration)
    ),
  }))

  return (
    <Svg
      width={width}
      height={height}
      style={{ position: "absolute" }}
      importantForAccessibility="no-hide-descendants"
    >
      {frames.map(({ signal, frame }) => (
        <G key={signal.id} data-slot="signal-map-signal">
          {(trace || isFading) && frame.trace > 0 && (
            <Path
              data-slot="signal-map-trace"
              d={signal.route}
              stroke={fill}
              strokeOpacity={frame.trace * (isFading ? 0.6 : 0.35)}
              strokeWidth={1}
              fill="none"
            />
          )}
          {!isFading && frame.trail !== "" && (
            <>
              <Defs>
                <LinearGradient
                  id={`${gradientId}-${signal.id}`}
                  gradientUnits="userSpaceOnUse"
                  x1={frame.trailFrom.x}
                  y1={frame.trailFrom.y}
                  x2={frame.trailTo.x}
                  y2={frame.trailTo.y}
                >
                  <Stop offset="0" stopColor={fill} stopOpacity={0} />
                  <Stop offset="1" stopColor={fill} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Path
                data-slot="signal-map-trail"
                d={frame.trail}
                stroke={`url(#${gradientId}-${signal.id})`}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </>
          )}
          {!isFading && frame.head && (
            <G data-slot="signal-map-head">
              <Circle
                cx={frame.head.x}
                cy={frame.head.y}
                r={spacing * 1.4}
                fill={fill}
                opacity={0.2}
              />
              <Circle
                cx={frame.head.x}
                cy={frame.head.y}
                r={spacing * 0.55}
                fill={fill}
              />
            </G>
          )}
          {!isFading &&
            ripple &&
            frame.ripple !== null &&
            getSignalRipplePaths(
              getSignalRipple(
                { ...signal.near, spacing },
                signal.curve.to,
                frame.ripple
              ),
              dotRadius * 1.3,
              dotShape
            ).map((layer) => (
              <Path
                key={layer.opacity}
                data-slot="signal-map-ripple"
                d={layer.d}
                fill={fill}
                fillOpacity={layer.opacity}
              />
            ))}
        </G>
      ))}
    </Svg>
  )
}

function SignalMap({
  points,
  routes,
  label,
  projection = "miller",
  density = 150,
  grid = "hex",
  dotShape = "circle",
  ocean = false,
  markers = true,
  trace = true,
  ripple = true,
  labels = "hover",
  autoplay = true,
  rate = 1.2,
  interactive = true,
  color = "chart-series-1",
  actionsRef,
  formatValue,
  animate = true,
  loading = false,
  className,
  ...props
}: SignalMapProps) {
  const { onLayout, size } = useChartSize()
  const [active, setActive] = React.useState<number | null>(null)
  const flights = React.useRef<SignalFlightsHandle>(null)
  const isAppActive = useAppActive()
  const { lite: isLite } = useNetwork()
  const paint = React.useMemo(() => getChartPaint(color, 0), [color])
  const colors = useChartColors([paint])
  const fill = getChartColor(paint, colors)
  const land = readColor(useResolveClassNames(landStyle()))
  const sea = readColor(useResolveClassNames(oceanStyle()))
  const ring = readColor(useResolveClassNames(markerStyle()))
  const reveal = useMotion("reveal")
  const motion =
    !animate || reveal.isOff || reveal.enterMs <= 0
      ? "none"
      : reveal.isReduced
        ? "fade"
        : "full"
  const base = reveal.enterMs * FLIGHT_REVEALS

  const layout = React.useMemo(
    () =>
      size
        ? getSignalMapLayout({
            width: size.width,
            projection,
            density,
            grid,
            ocean,
          })
        : null,
    [size, projection, density, grid, ocean]
  )
  const dotRadius = layout ? layout.spacing * 0.3 : 1
  const landPath = React.useMemo(
    () => (layout ? getSignalDotsPath(layout.land, dotRadius, dotShape) : ""),
    [layout, dotRadius, dotShape]
  )
  const oceanPath = React.useMemo(
    () => (layout ? getSignalDotsPath(layout.ocean, dotRadius, dotShape) : ""),
    [layout, dotRadius, dotShape]
  )
  const placed = React.useMemo(
    () =>
      layout ? points.map((point) => layout.project(point.lat, point.lng)) : [],
    [layout, points]
  )
  const routeIndices = React.useMemo(
    () => getSignalRoutes(points, routes),
    [points, routes]
  )
  const table = React.useMemo(
    () => getSignalMapTable(points, formatValue),
    [points, formatValue]
  )

  const nextId = React.useRef(0)
  const random = React.useRef(createSignalRandom(1))

  const launch = React.useCallback(
    (from: number, to: number) => {
      if (!layout || from === to || motion === "none") return
      const start = placed[from]
      const end = placed[to]
      if (!start || !end) return
      const length = Math.hypot(end.x - start.x, end.y - start.y)
      const curve = getSignalCurve(start, end)
      flights.current?.launch({
        id: nextId.current++,
        curve,
        route: getSignalRoutePath(curve),
        near: getSignalRippleDots(layout, end),
        start: performance.now(),
        duration: getSignalDuration(base, length, layout.width),
      })
    },
    [layout, placed, motion, base]
  )

  const burst = React.useCallback(
    (from: number) => {
      for (const to of getBurstTargets(from, routeIndices, points.length)) {
        launch(from, to)
      }
    },
    [launch, routeIndices, points.length]
  )

  React.useImperativeHandle(actionsRef, () => {
    const indexOf = (id: string) => points.findIndex((point) => point.id === id)
    return {
      send: (from, to) => launch(indexOf(from), indexOf(to)),
      burst: (from) => {
        const index = indexOf(from)
        if (index >= 0) burst(index)
      },
    }
  }, [points, launch, burst])

  // Autoplay: one signal every 1 / rate seconds, give or take, once the map
  // has a size.
  React.useEffect(() => {
    if (!autoplay || !isAppActive || !layout || rate <= 0) return
    if (isLite || motion === "none") return
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      const wait = (1000 / rate) * (0.6 + 0.8 * random.current())
      timer = setTimeout(() => {
        const route = pickSignalRoute(routeIndices, random.current)
        if (route) launch(route[0], route[1])
        schedule()
      }, wait)
    }
    schedule()
    return () => clearTimeout(timer)
  }, [
    autoplay,
    isAppActive,
    isLite,
    layout,
    rate,
    routeIndices,
    launch,
    motion,
  ])

  const activeIndex = active !== null && active < points.length ? active : null
  const content =
    activeIndex === null
      ? null
      : getSignalTooltip(points, activeIndex, paint, formatValue)
  const inspect = (next: number | null) => {
    setActive(next)
    if (next !== null && interactive) burst(next)
  }
  return (
    <View
      data-slot="signal-map"
      data-loading={loading}
      aria-busy={loading}
      className={cn("cn-signal-map flex-col", className)}
      {...props}
    >
      <View
        data-slot="chart-plot"
        data-loading={loading}
        onLayout={onLayout}
        className="cn-chart-plot cn-signal-map-plot relative w-full"
        style={{ aspectRatio: getSignalMapAspect(projection) }}
      >
        {layout && (
          <Svg
            width={layout.width}
            height={layout.height}
            style={{ position: "absolute" }}
            importantForAccessibility="no-hide-descendants"
          >
            {oceanPath !== "" && (
              <Path data-slot="signal-map-ocean" d={oceanPath} fill={sea} />
            )}
            <Path data-slot="signal-map-land" d={landPath} fill={land} />
          </Svg>
        )}
        {layout && (
          <SignalFlights
            ref={flights}
            width={layout.width}
            height={layout.height}
            spacing={layout.spacing}
            dotRadius={dotRadius}
            dotShape={dotShape}
            fill={fill}
            trace={trace}
            ripple={ripple}
            isFading={motion === "fade"}
          />
        )}
        {layout && markers && (
          <Svg
            width={layout.width}
            height={layout.height}
            style={{ position: "absolute" }}
            importantForAccessibility="no-hide-descendants"
          >
            {placed.map((point, index) => (
              <Circle
                key={points[index]!.id}
                data-slot="signal-map-marker"
                cx={point.x}
                cy={point.y}
                r={
                  Math.max(3, layout.spacing * 0.75) *
                  (index === activeIndex ? 1.25 : 1)
                }
                fill={fill}
                stroke={ring}
                strokeWidth={2}
              />
            ))}
          </Svg>
        )}
        {layout &&
          labels === "always" &&
          placed.map((point, index) => (
            <Text
              key={points[index]!.id}
              data-slot="signal-map-label"
              numberOfLines={1}
              importantForAccessibility="no"
              accessibilityElementsHidden
              className="cn-signal-map-label absolute"
              style={{
                left: point.x + Math.max(6, layout.spacing * 1.5),
                top: point.y - 8,
              }}
            >
              {points[index]!.label}
            </Text>
          ))}
        {labels !== "none" && size && content && activeIndex !== null && (
          <ChartTooltip
            content={content}
            anchor={placed[activeIndex]!}
            frame={size}
            colors={colors}
          />
        )}
        {points.length > 0 && (
          <ChartInspector
            label={label}
            count={points.length}
            active={activeIndex}
            onActiveChange={inspect}
            getIndexAt={(point) => getSignalPointAt(placed, point, 24)}
            valueText={
              content
                ? [content.title, ...content.rows.map((row) => row.value)].join(
                    ": "
                  )
                : undefined
            }
          />
        )}
      </View>
      <ChartDataTable label={label} table={table} />
    </View>
  )
}

export { SignalMap, type SignalMapActions, type SignalMapProps }
