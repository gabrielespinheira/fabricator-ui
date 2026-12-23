"use client"

import * as React from "react"
import { cn } from "cn"

import {
  type ChartColor,
  getChartPaint,
  getScaledDuration,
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
  type SignalMapLayout,
  type SignalMapProjection,
  type SignalPoint,
} from "@/registry/bases/__base__/lib/chart-signal-map-model"
import { startFrames } from "@/registry/bases/__base__/lib/frame-scheduler"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import { useNetwork } from "@/registry/bases/__base__/lib/network"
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
  duration: number
}

/** How long a signal flies across half the map, in reveal roles. */
const FLIGHT_REVEALS = 2.2
/** At most this many signals at once, so a fast rate can't pile them up. */
const MAX_SIGNALS = 12

/**
 * Whether signals launch under the theme here (not with motion off, under
 * Reduce Motion or with `animate` off), and how long a flight takes.
 */
function readMapMotion(element: HTMLElement, enabled: boolean) {
  const style = getComputedStyle(element)
  const scale = style.getPropertyValue("--motion-scale")
  const base = getScaledDuration(
    style.getPropertyValue("--motion-reveal"),
    scale
  )
  const isMoving = enabled && base > 0 && !isMotionReduced()
  return { isMoving, base: base * FLIGHT_REVEALS }
}

/** The ripple's opacity steps, as `getSignalRipplePaths` groups them. */
const RIPPLE_OPACITIES = [0.25, 0.5, 0.75, 1]

function setAttributes(
  element: Element | null,
  attributes: Record<string, string | number>
) {
  if (!element) return
  for (const [name, value] of Object.entries(attributes))
    element.setAttribute(name, String(value))
}

/**
 * One signal in flight. React draws its parts once; each frame writes them
 * straight to the DOM, so a busy map never renders while signals fly.
 */
const SignalMark = React.memo(function SignalMark({
  signal,
  layout,
  plotRef,
  gradientId,
  fill,
  trace,
  ripple,
  dotRadius,
  dotShape,
  onLand,
}: {
  signal: Signal
  layout: SignalMapLayout
  plotRef: React.RefObject<HTMLElement | null>
  gradientId: string
  fill: string
  trace: boolean
  ripple: boolean
  dotRadius: number
  dotShape: SignalMapDotShape
  onLand: (id: number) => void
}) {
  const traceRef = React.useRef<SVGPathElement>(null)
  const gradientRef = React.useRef<SVGLinearGradientElement>(null)
  const trailRef = React.useRef<SVGPathElement>(null)
  const headRef = React.useRef<SVGGElement>(null)
  const rippleRef = React.useRef<SVGGElement>(null)
  // Where the flight has got to, so a map resized mid-flight carries on.
  const flown = React.useRef(0)

  React.useEffect(() => {
    const { curve, duration, id } = signal
    // Only the dots the ripple can reach, found once per landing.
    const near = ripple ? getSignalRippleDots(layout, curve.to) : null
    return startFrames(
      {
        write: ({ delta }) => {
          flown.current += delta / duration
          const progress = flown.current
          if (progress >= SIGNAL_FLIGHT_END) {
            onLand(id)
            return false
          }
          const frame = getSignalFrame(curve, progress)
          setAttributes(traceRef.current, {
            "stroke-opacity": frame.trace * 0.35,
          })
          setAttributes(trailRef.current, { d: frame.trail })
          setAttributes(gradientRef.current, {
            x1: frame.trailFrom.x,
            y1: frame.trailFrom.y,
            x2: frame.trailTo.x,
            y2: frame.trailTo.y,
          })
          const head = headRef.current
          if (head) {
            head.style.display = frame.head ? "" : "none"
            if (frame.head)
              head.setAttribute(
                "transform",
                `translate(${frame.head.x} ${frame.head.y})`
              )
          }
          if (near && rippleRef.current && frame.hasLanded) {
            const layers = new Map(
              frame.ripple === null
                ? []
                : getSignalRipplePaths(
                    getSignalRipple(
                      { ...near, spacing: layout.spacing },
                      curve.to,
                      frame.ripple
                    ),
                    dotRadius * 1.3,
                    dotShape
                  ).map((layer) => [layer.opacity, layer.d])
            )
            RIPPLE_OPACITIES.forEach((opacity, index) =>
              rippleRef.current?.children[index]?.setAttribute(
                "d",
                layers.get(opacity) ?? ""
              )
            )
          }
        },
      },
      plotRef.current
    )
  }, [signal, layout, plotRef, ripple, dotRadius, dotShape, onLand])

  return (
    <g data-slot="signal-map-signal">
      {trace && (
        <path
          ref={traceRef}
          data-slot="signal-map-trace"
          className="cn-signal-map-trace"
          d={getSignalRoutePath(signal.curve)}
          stroke={fill}
          strokeOpacity={0}
        />
      )}
      <defs>
        <linearGradient
          ref={gradientRef}
          id={gradientId}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor={fill} stopOpacity={0} />
          <stop offset="1" stopColor={fill} stopOpacity={1} />
        </linearGradient>
      </defs>
      <path
        ref={trailRef}
        data-slot="signal-map-trail"
        className="cn-signal-map-trail"
        stroke={`url(#${gradientId})`}
      />
      <g
        ref={headRef}
        data-slot="signal-map-head"
        fill={fill}
        style={{ display: "none" }}
      >
        <circle className="cn-signal-map-glow" r={layout.spacing * 1.4} />
        <circle r={layout.spacing * 0.55} />
      </g>
      {ripple && (
        <g ref={rippleRef} fill={fill}>
          {RIPPLE_OPACITIES.map((opacity) => (
            <path
              key={opacity}
              data-slot="signal-map-ripple"
              fillOpacity={opacity}
            />
          ))}
        </g>
      )}
    </g>
  )
})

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
  const motion = React.useRef({ isMoving: false, base: 0 })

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
      if (!motion.current.isMoving) return
      const start = placed[from]
      const end = placed[to]
      if (!start || !end) return
      const curve = getSignalCurve(start, end)
      const length = Math.hypot(end.x - start.x, end.y - start.y)
      const signal = {
        id: nextId.current++,
        to,
        curve,
        duration: getSignalDuration(motion.current.base, length, layout.width),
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

  const { lite: isLite } = useNetwork()
  // Autoplay: one signal every 1 / rate seconds, give or take, while the map
  // is on screen and the tab is showing.
  React.useEffect(() => {
    if (!autoplay || isLite || !isVisible || !layout || rate <= 0) return
    if (!motion.current.isMoving) return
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
  }, [autoplay, isLite, isVisible, layout, rate, routeIndices, launch])

  const land = React.useCallback(
    (id: number) =>
      setSignals((current) => current.filter((signal) => signal.id !== id)),
    []
  )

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
          if (!interactive || !motion.current.isMoving) return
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
            {signals.map((signal) => (
              <SignalMark
                key={signal.id}
                signal={signal}
                layout={layout}
                plotRef={plotRef}
                gradientId={`${gradientId}-${signal.id}`}
                fill={fill}
                trace={trace}
                ripple={ripple}
                dotRadius={dotRadius}
                dotShape={dotShape}
                onLand={land}
              />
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
