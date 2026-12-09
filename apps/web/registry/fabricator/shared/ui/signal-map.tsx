"use client"

import * as React from "react"
import { cn } from "cn"

import {
  getChartPaint,
  getScaledDuration,
  type ChartColor,
} from "@/registry/bases/__base__/lib/chart-model"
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
} from "@/registry/bases/__base__/lib/chart-signal-map-model"
import {
  ChartDataTable,
  ChartInspector,
  ChartTooltip,
  getChartColor,
  useChartPresence,
  useChartSize,
} from "@/registry/bases/__base__/ui/chart-kit"

// A dotted world with signals arcing between places. Land is a grid of
// dots; points sit on it as markers; a signal is a lit head with a fading
// trail that bows upward along its route, leaves a faint trace and rings
// the dots where it lands. Signals launch on their own while the map is on
// screen, a press on a point bursts signals from it, and `actionsRef` sends
// them from code. The keyboard steps through the points as the other charts
// step through their marks.

type SignalMapActions = {
  /** Sends one signal between two point ids. */
  send: (from: string, to: string) => void
  /** Sends signals from a point along its routes. */
  burst: (from: string) => void
}

type SignalMapProps = {
  points: readonly SignalPoint[]
  /** Pairs of point ids signals travel between; any pair when unset. */
  routes?: readonly (readonly [string, string])[]
  /** The map's accessible name. */
  label: string
  projection?: SignalMapProjection
  /** Dots across the map's full width; never closer than 3px. */
  density?: number
  /** Rows offset by half a step, or columns lined up. */
  grid?: SignalMapGrid
  dotShape?: SignalMapDotShape
  /** Faint dots over the sea, to show the projection's outline. */
  ocean?: boolean
  /** A dot on each point. */
  markers?: boolean
  /** A faint line along each route that fades after the signal lands. */
  trace?: boolean
  /** A ring of lit dots where a signal lands. */
  ripple?: boolean
  /** Point names on hover, always, or never. */
  labels?: "hover" | "always" | "none"
  /** Launch signals on their own while the map is on screen. */
  autoplay?: boolean
  /** Signals launched per second while autoplaying. */
  rate?: number
  /** Point at a point for its name; press it to burst signals from it. */
  interactive?: boolean
  /** The signals', ripples' and markers' colour. */
  color?: ChartColor
  /** `send` and `burst`, for signals from code. */
  actionsRef?: React.Ref<SignalMapActions>
  formatValue?: (value: number, key: string) => string
  animate?: boolean
  loading?: boolean
} & Omit<React.ComponentProps<"div">, "children">

type Signal = {
  id: number
  to: number
  curve: SignalCurve
  start: number
  duration: number
  /** Under Reduce Motion: the route fades in and out, nothing travels. */
  isFading: boolean
}

type MapMotion = "full" | "fade" | "none"

/** How long a signal flies across half the map, in reveal roles. */
const FLIGHT_REVEALS = 2.2
/** At most this many signals at once, so a fast rate can't pile them up. */
const MAX_SIGNALS = 12

/**
 * How the map moves under the theme here: signals fly in full, only fade
 * (Reduce Motion: traces fade in and out, nothing travels), or don't
 * launch (motion off or `animate` off).
 */
function readMapMotion(element: HTMLElement, enabled: boolean) {
  const style = getComputedStyle(element)
  const scale = style.getPropertyValue("--motion-scale")
  const base = getScaledDuration(
    style.getPropertyValue("--motion-reveal"),
    scale
  )
  const isReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches
  const motion: MapMotion =
    !enabled || base <= 0 ? "none" : isReduced ? "fade" : "full"
  return { motion, base: base * FLIGHT_REVEALS }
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
  const { ref: plotRef, size } = useChartSize<HTMLDivElement>()
  const gradientId = React.useId()
  const [active, setActive] = React.useState<number | null>(null)
  const [signals, setSignals] = React.useState<readonly Signal[]>([])
  const [now, setNow] = React.useState(0)
  const [isVisible, setIsVisible] = React.useState(false)
  const paint = React.useMemo(() => getChartPaint(color, 0), [color])
  const fill = getChartColor(paint)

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
  // Each point with where it lands on the map.
  const pins = React.useMemo(
    () =>
      layout
        ? points.map((point) => ({
            point,
            at: layout.project(point.lat, point.lng),
          }))
        : [],
    [layout, points]
  )
  const placed = React.useMemo(() => pins.map((pin) => pin.at), [pins])
  const routeIndices = React.useMemo(
    () => getSignalRoutes(points, routes),
    [points, routes]
  )
  const table = React.useMemo(
    () => getSignalMapTable(points, formatValue),
    [points, formatValue]
  )

  // --- Signals -------------------------------------------------------------

  const nextId = React.useRef(0)
  const random = React.useRef(createSignalRandom(1))
  const motion = React.useRef<{ motion: MapMotion; base: number }>({
    motion: "none",
    base: 0,
  })

  React.useEffect(() => {
    const element = plotRef.current
    if (!element) return
    motion.current = readMapMotion(element, animate)
    const observer = new IntersectionObserver(
      (entries) => setIsVisible(entries.some((entry) => entry.isIntersecting)),
      { threshold: 0.1 }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [plotRef, animate, size])

  const launch = React.useCallback(
    (from: number, to: number) => {
      const element = plotRef.current
      if (!element || !layout || from === to) return
      motion.current = readMapMotion(element, animate)
      if (motion.current.motion === "none") return
      const start = placed[from]
      const end = placed[to]
      if (!start || !end) return
      const curve = getSignalCurve(start, end)
      const length = Math.hypot(end.x - start.x, end.y - start.y)
      const signal = {
        id: nextId.current++,
        to,
        curve,
        start: performance.now(),
        duration: getSignalDuration(motion.current.base, length, layout.width),
        isFading: motion.current.motion === "fade",
      }
      setSignals((current) => [...current, signal].slice(-MAX_SIGNALS))
    },
    [plotRef, layout, placed, animate]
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

  // Autoplay: one signal every 1 / rate seconds, give or take, while the map
  // is on screen and the tab is showing.
  React.useEffect(() => {
    if (!autoplay || !isVisible || !layout || rate <= 0) return
    if (motion.current.motion === "none") return
    let timer = 0
    const schedule = () => {
      const wait = (1000 / rate) * (0.6 + 0.8 * random.current())
      timer = window.setTimeout(() => {
        if (!document.hidden) {
          const route = pickSignalRoute(routeIndices, random.current)
          if (route) launch(route[0], route[1])
        }
        schedule()
      }, wait)
    }
    schedule()
    return () => window.clearTimeout(timer)
  }, [autoplay, isVisible, layout, rate, routeIndices, launch])

  // One frame loop while anything flies; signals past their end drop out.
  const isFlying = signals.length > 0
  React.useEffect(() => {
    if (!isFlying) return
    let frame = 0
    const tick = (time: number) => {
      setNow(time)
      setSignals((current) => {
        const next = current.filter(
          (signal) =>
            (time - signal.start) / signal.duration < SIGNAL_FLIGHT_END
        )
        return next.length === current.length ? current : next
      })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [isFlying])

  // --- Inspection ----------------------------------------------------------

  const activeIndex = active !== null && active < points.length ? active : null
  const shown = useChartPresence(plotRef, activeIndex)
  const shownIndex =
    shown.value !== null && shown.value < points.length ? shown.value : null
  const content =
    shownIndex === null
      ? null
      : getSignalTooltip(points, shownIndex, paint, formatValue)
  const shownAnchor = shownIndex === null ? undefined : placed[shownIndex]
  const valueText =
    activeIndex === null
      ? undefined
      : [content?.title, ...(content?.rows.map((row) => row.value) ?? [])]
          .filter(Boolean)
          .join(": ")

  const frames = signals.map((signal) => ({
    signal,
    frame: getSignalFrame(
      signal.curve,
      Math.max(0, (now - signal.start) / signal.duration)
    ),
  }))

  return (
    <div
      data-slot="signal-map"
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      className={cn("cn-signal-map flex flex-col", className)}
      {...props}
    >
      <div
        ref={plotRef}
        data-slot="chart-plot"
        data-interactive={interactive || undefined}
        className="cn-chart-plot cn-signal-map-plot relative w-full"
        style={{ aspectRatio: getSignalMapAspect(projection).toFixed(4) }}
        onClick={(event) => {
          if (!interactive || motion.current.motion === "none") return
          const box = event.currentTarget.getBoundingClientRect()
          const index = getSignalPointAt(placed, {
            x: event.clientX - box.left,
            y: event.clientY - box.top,
          })
          if (index >= 0) burst(index)
        }}
        onKeyDown={(event) => {
          if (!interactive || activeIndex === null) return
          if (event.key !== "Enter" && event.key !== " ") return
          event.preventDefault()
          burst(activeIndex)
        }}
      >
        {layout && (
          <svg
            aria-hidden
            width={layout.width}
            height={layout.height}
            className="absolute inset-0 overflow-visible"
          >
            {oceanPath && (
              <path
                data-slot="signal-map-ocean"
                className="cn-signal-map-ocean"
                d={oceanPath}
              />
            )}
            <path
              data-slot="signal-map-land"
              className="cn-signal-map-land"
              d={landPath}
            />
            {frames.map(({ signal, frame }) => (
              <g key={signal.id} data-slot="signal-map-signal">
                {(trace || signal.isFading) && frame.trace > 0 && (
                  <path
                    data-slot="signal-map-trace"
                    className="cn-signal-map-trace"
                    d={getSignalRoutePath(signal.curve)}
                    stroke={fill}
                    strokeOpacity={frame.trace * (signal.isFading ? 0.6 : 0.35)}
                  />
                )}
                {!signal.isFading && frame.trail && (
                  <>
                    <defs>
                      <linearGradient
                        id={`${gradientId}-${signal.id}`}
                        gradientUnits="userSpaceOnUse"
                        x1={frame.trailFrom.x}
                        y1={frame.trailFrom.y}
                        x2={frame.trailTo.x}
                        y2={frame.trailTo.y}
                      >
                        <stop offset="0" stopColor={fill} stopOpacity={0} />
                        <stop offset="1" stopColor={fill} stopOpacity={1} />
                      </linearGradient>
                    </defs>
                    <path
                      data-slot="signal-map-trail"
                      className="cn-signal-map-trail"
                      d={frame.trail}
                      stroke={`url(#${gradientId}-${signal.id})`}
                    />
                  </>
                )}
                {!signal.isFading && frame.head && (
                  <g data-slot="signal-map-head" fill={fill}>
                    <circle
                      className="cn-signal-map-glow"
                      cx={frame.head.x}
                      cy={frame.head.y}
                      r={layout.spacing * 1.4}
                    />
                    <circle
                      cx={frame.head.x}
                      cy={frame.head.y}
                      r={layout.spacing * 0.55}
                    />
                  </g>
                )}
                {!signal.isFading &&
                  ripple &&
                  frame.ripple !== null &&
                  getSignalRipplePaths(
                    getSignalRipple(layout, signal.curve.to, frame.ripple),
                    dotRadius * 1.3,
                    dotShape
                  ).map((layer) => (
                    <path
                      key={layer.opacity}
                      data-slot="signal-map-ripple"
                      d={layer.d}
                      fill={fill}
                      fillOpacity={layer.opacity}
                    />
                  ))}
              </g>
            ))}
            {markers &&
              pins.map(({ point, at }, index) => (
                <circle
                  key={point.id}
                  data-slot="signal-map-marker"
                  data-active={index === activeIndex || undefined}
                  className="cn-signal-map-marker"
                  cx={at.x}
                  cy={at.y}
                  r={Math.max(3, layout.spacing * 0.75)}
                  fill={fill}
                />
              ))}
          </svg>
        )}
        {layout &&
          labels === "always" &&
          pins.map(({ point, at }) => (
            <span
              key={point.id}
              aria-hidden
              data-slot="signal-map-label"
              className="cn-signal-map-label pointer-events-none absolute -translate-y-1/2 whitespace-nowrap"
              style={{
                left: at.x + Math.max(6, layout.spacing * 1.5),
                top: at.y,
              }}
            >
              {point.label}
            </span>
          ))}
        {labels !== "none" && size && content && shownAnchor && (
          <ChartTooltip
            content={content}
            anchor={shownAnchor}
            frame={size}
            side="top"
            leaving={shown.isLeaving}
          />
        )}
        {points.length > 0 && (
          <ChartInspector
            label={label}
            count={points.length}
            active={activeIndex}
            onActiveChange={setActive}
            getIndexAt={(point) =>
              interactive ? getSignalPointAt(placed, point) : -1
            }
            valueText={valueText}
          />
        )}
      </div>
      <ChartDataTable label={label} table={table} />
    </div>
  )
}

export { SignalMap, type SignalMapActions, type SignalMapProps }
