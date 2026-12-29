// Signal maps: a dotted world with signals arcing between places. Land is a
// grid of dots (hex or square) sampled from a one-degree land mask through
// one of three projections; points sit on it as markers, and a signal is a
// lit head with a fading trail that bows upward along its route, then rings
// the dots round where it lands. A signal's whole life is a function of its
// progress, so a frame is pure and both platforms draw the same one.

import {
  type ChartPaint,
  type ChartPoint,
  type ChartTableData,
  type ChartTooltipContent,
  formatChartNumber,
  MISSING_VALUE,
} from "./chart-model"
import {
  SIGNAL_MAP_LAND,
  SIGNAL_MAP_LAND_BOTTOM,
  SIGNAL_MAP_LAND_TOP,
} from "./signal-map-land"

export type SignalMapProjection = "miller" | "equirectangular" | "natural"
export type SignalMapGrid = "hex" | "square"
export type SignalMapDotShape = "circle" | "square"

export type SignalPoint = {
  id: string
  label: string
  lat: number
  lng: number
  value?: number
}

/** A route as indices into the points. */
export type SignalRouteIndex = readonly [number, number]

export type SignalDot = { x: number; y: number }

export type SignalMapLayout = {
  width: number
  height: number
  /** Pixels between neighbouring dots. */
  spacing: number
  land: SignalDot[]
  /** Dots over the sea, when asked for; empty otherwise. */
  ocean: SignalDot[]
  /** Latitude and longitude in degrees to a point on the map. */
  project: (lat: number, lng: number) => ChartPoint
}

export type SignalCurve = {
  from: ChartPoint
  control: ChartPoint
  to: ChartPoint
}

export type SignalFrame = {
  /** The lit head while in flight, null once landed. */
  head: ChartPoint | null
  /** The trail as a path from its tail to the head; empty when drained. */
  trail: string
  trailFrom: ChartPoint
  trailTo: ChartPoint
  /** The route's faint trace, 0 to 1: lit in flight, fading after. */
  trace: number
  /** How far the landing ripple has spread, 0 to 1; null outside it. */
  ripple: number | null
  hasLanded: boolean
}

export class SignalMapRouteError extends Error {
  readonly id: string

  constructor(id: string) {
    super(`Signal Map: a route names "${id}", which no point has.`)
    this.id = id
    this.name = "SignalMapRouteError"
  }
}

/** How much of the route the trail covers, as a share of its length. */
const TRAIL = 0.32
/** How far a route bows up, as a share of its length. */
const ARC_HEIGHT = 0.3
/** The ripple's life after landing, in flights. */
const RIPPLE_LENGTH = 0.7
/** The trace fades out over this much after landing, in flights. */
const TRACE_FADE = 0.6
/** When a signal has nothing left to draw, in flights. */
export const SIGNAL_FLIGHT_END = 1 + Math.max(RIPPLE_LENGTH, TRACE_FADE, TRAIL)
/** Dots never sit closer than this, in pixels. */
const MIN_SPACING = 3
/** A burst sends at most this many signals. */
const BURST_SIZE = 4

// --- Land ----------------------------------------------------------------------

const MASK_WIDTH = 360
const MASK_ROWS = SIGNAL_MAP_LAND_TOP - SIGNAL_MAP_LAND_BOTTOM
let landMask: Uint8Array | null = null

function getLandMask() {
  if (landMask) return landMask
  const mask = new Uint8Array(MASK_ROWS * MASK_WIDTH)
  SIGNAL_MAP_LAND.split("|").forEach((row, rowIndex) => {
    let column = 0
    let isLand = false
    for (const run of row.split(",")) {
      const length = Number.parseInt(run, 36)
      if (isLand) {
        mask.fill(
          1,
          rowIndex * MASK_WIDTH + column,
          rowIndex * MASK_WIDTH + column + length
        )
      }
      column += length
      isLand = !isLand
    }
  })
  landMask = mask
  return mask
}

/** Whether a place is land, to the mask's degree. */
export function isSignalLand(lat: number, lng: number) {
  if (lat > SIGNAL_MAP_LAND_TOP || lat <= SIGNAL_MAP_LAND_BOTTOM) return false
  const row = Math.min(MASK_ROWS - 1, Math.floor(SIGNAL_MAP_LAND_TOP - lat))
  const column =
    ((Math.floor(lng + 180) % MASK_WIDTH) + MASK_WIDTH) % MASK_WIDTH
  return getLandMask()[row * MASK_WIDTH + column] === 1
}

// --- Projections ---------------------------------------------------------------
// On the unit sphere, x east and y north, in the projections' own units.

const RADIANS = Math.PI / 180
// Equal Earth (Šavrič, Patterson and Jenny, 2018).
const A1 = 1.340264
const A2 = -0.081106
const A3 = 0.000893
const A4 = 0.003796
const M = Math.sqrt(3) / 2

function equalEarthY(theta: number) {
  const t2 = theta * theta
  const t6 = t2 * t2 * t2
  return theta * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))
}

function equalEarthSlope(theta: number) {
  const t2 = theta * theta
  const t6 = t2 * t2 * t2
  return A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)
}

/** Longitude and latitude in degrees to the projection's plane. */
export function projectSignalPoint(
  projection: SignalMapProjection,
  lng: number,
  lat: number
): ChartPoint {
  const lambda = lng * RADIANS
  const phi = lat * RADIANS
  if (projection === "equirectangular") return { x: lambda, y: phi }
  if (projection === "miller") {
    return { x: lambda, y: 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * phi)) }
  }
  const theta = Math.asin(M * Math.sin(phi))
  return {
    x: (lambda * Math.cos(theta)) / (M * equalEarthSlope(theta)),
    y: equalEarthY(theta),
  }
}

/** A point on the plane back to degrees; null outside the world's outline. */
export function invertSignalProjection(
  projection: SignalMapProjection,
  x: number,
  y: number
): { lng: number; lat: number } | null {
  let lambda: number
  let phi: number
  if (projection === "equirectangular") {
    lambda = x
    phi = y
  } else if (projection === "miller") {
    lambda = x
    phi = 2.5 * Math.atan(Math.exp(0.8 * y)) - 0.625 * Math.PI
  } else {
    let theta = y / A1
    for (let step = 0; step < 12; step++) {
      const delta = (equalEarthY(theta) - y) / equalEarthSlope(theta)
      theta -= delta
      if (Math.abs(delta) < 1e-12) break
    }
    const sine = Math.sin(theta) / M
    if (Math.abs(sine) > 1) return null
    lambda = (M * x * equalEarthSlope(theta)) / Math.cos(theta)
    phi = Math.asin(sine)
  }
  if (Math.abs(lambda) > Math.PI + 1e-9 || Math.abs(phi) > Math.PI / 2) {
    return null
  }
  return { lng: lambda / RADIANS, lat: phi / RADIANS }
}

function getFrame(projection: SignalMapProjection) {
  const right = projectSignalPoint(projection, 180, 0).x
  return {
    right,
    top: projectSignalPoint(projection, 0, SIGNAL_MAP_LAND_TOP).y,
    bottom: projectSignalPoint(projection, 0, SIGNAL_MAP_LAND_BOTTOM).y,
  }
}

/** Width over height of the map in a projection. */
export function getSignalMapAspect(projection: SignalMapProjection) {
  const frame = getFrame(projection)
  return (frame.right * 2) / (frame.top - frame.bottom)
}

// --- Layout --------------------------------------------------------------------

/**
 * The map at `width`: its height from the projection, and its dots, `density`
 * across the full width but never closer than 3px. A hex grid offsets every
 * other row by half a step; a square grid lines the columns up.
 */
export function getSignalMapLayout({
  width,
  projection,
  density = 150,
  grid = "hex",
  ocean = false,
}: {
  width: number
  projection: SignalMapProjection
  density?: number
  grid?: SignalMapGrid
  ocean?: boolean
}): SignalMapLayout {
  const frame = getFrame(projection)
  const scale = width / (frame.right * 2)
  const height = (frame.top - frame.bottom) * scale
  const spacing = Math.max(MIN_SPACING, width / Math.max(1, density))
  const rowStep = grid === "hex" ? (spacing * Math.sqrt(3)) / 2 : spacing
  const land: SignalDot[] = []
  const sea: SignalDot[] = []

  for (let row = 0, y = rowStep / 2; y < height; row++, y += rowStep) {
    const offset = grid === "hex" && row % 2 === 1 ? spacing / 2 : 0
    for (let x = spacing / 2 + offset; x < width; x += spacing) {
      const place = invertSignalProjection(
        projection,
        x / scale - frame.right,
        frame.top - y / scale
      )
      if (!place) continue
      if (isSignalLand(place.lat, place.lng)) land.push({ x, y })
      else if (ocean) sea.push({ x, y })
    }
  }

  return {
    width,
    height,
    spacing,
    land,
    ocean: sea,
    project: (lat, lng) => {
      const point = projectSignalPoint(projection, lng, lat)
      return {
        x: (point.x + frame.right) * scale,
        y: (frame.top - point.y) * scale,
      }
    },
  }
}

/**
 * Dots as one path, so the whole land is one element: circles as two arcs,
 * squares as a box. `radius` is half a dot's width.
 */
export function getSignalDotsPath(
  dots: readonly SignalDot[],
  radius: number,
  shape: SignalMapDotShape = "circle"
) {
  const r = radius.toFixed(2)
  const d = (radius * 2).toFixed(2)
  let path = ""
  for (const dot of dots) {
    const x = (dot.x - radius).toFixed(2)
    if (shape === "square") {
      path += `M${x} ${(dot.y - radius).toFixed(2)}h${d}v${d}h-${d}z`
    } else {
      path += `M${x} ${dot.y.toFixed(2)}a${r} ${r} 0 1 0 ${d} 0a${r} ${r} 0 1 0 -${d} 0`
    }
  }
  return path
}

// --- Routes --------------------------------------------------------------------

/**
 * Routes as point indices. Without routes, every ordered pair of points is
 * one. A route naming an unknown point throws `SignalMapRouteError`.
 */
export function getSignalRoutes(
  points: readonly SignalPoint[],
  routes?: readonly (readonly [string, string])[]
): SignalRouteIndex[] {
  if (!routes) {
    return points.flatMap((_, from) =>
      points.flatMap((__, to) => (from === to ? [] : [[from, to] as const]))
    )
  }
  const byId = new Map(points.map((point, index) => [point.id, index]))
  return routes.map(([from, to]) => {
    const fromIndex = byId.get(from)
    const toIndex = byId.get(to)
    if (fromIndex === undefined) throw new SignalMapRouteError(from)
    if (toIndex === undefined) throw new SignalMapRouteError(to)
    return [fromIndex, toIndex] as const
  })
}

/** A small seeded generator (mulberry32): the same seed, the same signals. */
export function createSignalRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

export function pickSignalRoute(
  routes: readonly SignalRouteIndex[],
  random: () => number
): SignalRouteIndex | null {
  if (routes.length === 0) return null
  return (
    routes[Math.min(routes.length - 1, Math.floor(random() * routes.length))] ??
    null
  )
}

/**
 * Where a burst from point `from` goes: the other ends of its routes, else
 * the next points in order; at most four.
 */
export function getBurstTargets(
  from: number,
  routes: readonly SignalRouteIndex[],
  count: number
) {
  const targets = new Set<number>()
  for (const [a, b] of routes) {
    if (a === from && b !== from) targets.add(b)
    if (b === from && a !== from) targets.add(a)
  }
  if (targets.size === 0) {
    for (let step = 1; step < count && targets.size < BURST_SIZE - 1; step++) {
      targets.add((from + step) % count)
    }
  }
  return [...targets].slice(0, BURST_SIZE)
}

// --- Signals -------------------------------------------------------------------

/** A route's arc: a quadratic curve bowing upward by its length. */
export function getSignalCurve(from: ChartPoint, to: ChartPoint): SignalCurve {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  return {
    from,
    to,
    control: {
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2 - length * ARC_HEIGHT,
    },
  }
}

/** The route as a path, for its trace. */
export function getSignalRoutePath({ from, control, to }: SignalCurve) {
  return `M${from.x.toFixed(2)} ${from.y.toFixed(2)}Q${control.x.toFixed(2)} ${control.y.toFixed(2)} ${to.x.toFixed(2)} ${to.y.toFixed(2)}`
}

/**
 * How long a signal flies: `base` (the theme's reveal role) for a route
 * half the map wide, less for short hops and more for long hauls.
 */
export function getSignalDuration(base: number, length: number, width: number) {
  return base * (0.7 + 0.6 * Math.min(1.5, length / Math.max(1, width)))
}

function getCurvePoint({ from, control, to }: SignalCurve, t: number) {
  const u = 1 - t
  return {
    x: u * u * from.x + 2 * u * t * control.x + t * t * to.x,
    y: u * u * from.y + 2 * u * t * control.y + t * t * to.y,
  }
}

const TRAIL_SAMPLES = 12

/**
 * A signal at `progress`, in flights since launch: the head flies 0 to 1
 * with its trail behind; then the trail drains into the landing point, the
 * ripple spreads and the trace fades, all gone by `SIGNAL_FLIGHT_END`.
 * Flight eases in and out, so the head leaves and lands gently.
 */
export function getSignalFrame(
  curve: SignalCurve,
  progress: number
): SignalFrame {
  const hasLanded = progress >= 1
  const eased = (t: number) => {
    const clamped = Math.min(1, Math.max(0, t))
    return clamped * clamped * (3 - 2 * clamped)
  }
  const headT = eased(progress)
  const tailT = eased(progress - TRAIL)
  let trail = ""
  if (headT - tailT > 1e-4) {
    for (let step = 0; step <= TRAIL_SAMPLES; step++) {
      const point = getCurvePoint(
        curve,
        tailT + ((headT - tailT) * step) / TRAIL_SAMPLES
      )
      trail += `${step === 0 ? "M" : "L"}${point.x.toFixed(2)} ${point.y.toFixed(2)}`
    }
  }
  const after = progress - 1
  return {
    head: hasLanded ? null : getCurvePoint(curve, headT),
    trail,
    trailFrom: getCurvePoint(curve, tailT),
    trailTo: getCurvePoint(curve, headT),
    trace: hasLanded
      ? Math.max(0, 1 - after / TRACE_FADE)
      : Math.min(1, progress / 0.2),
    ripple:
      hasLanded && after < RIPPLE_LENGTH
        ? Math.max(1e-3, after / RIPPLE_LENGTH)
        : null,
    hasLanded,
  }
}

// How far a ripple spreads and how wide its ring is, in dots.
const RIPPLE_REACH = 7
const RIPPLE_BAND = 2

/** The dots a landing at `target` can light, so a frame visits only those. */
export function getSignalRippleDots(
  layout: Pick<SignalMapLayout, "land" | "ocean" | "spacing">,
  target: ChartPoint
) {
  const reach = layout.spacing * (RIPPLE_REACH + RIPPLE_BAND)
  const isNear = (dot: SignalDot) =>
    Math.hypot(dot.x - target.x, dot.y - target.y) < reach
  return {
    land: layout.land.filter(isNear),
    ocean: layout.ocean.filter(isNear),
  }
}

/**
 * The dots a landing lights at `progress` (0 to 1): a ring that widens from
 * the point and fades as it goes.
 */
export function getSignalRipple(
  layout: Pick<SignalMapLayout, "land" | "ocean" | "spacing">,
  target: ChartPoint,
  progress: number
) {
  const reach = layout.spacing * RIPPLE_REACH
  const band = layout.spacing * RIPPLE_BAND
  const radius = progress * reach
  const fade = 1 - progress
  const lit: { x: number; y: number; opacity: number }[] = []
  const visit = (dot: SignalDot) => {
    const distance = Math.hypot(dot.x - target.x, dot.y - target.y)
    const away = Math.abs(distance - radius)
    if (away >= band) return
    lit.push({ x: dot.x, y: dot.y, opacity: fade * (1 - away / band) })
  }
  layout.land.forEach(visit)
  layout.ocean.forEach(visit)
  return lit
}

/** Lit dots grouped into a few opacity steps, one path each. */
export function getSignalRipplePaths(
  dots: readonly { x: number; y: number; opacity: number }[],
  radius: number,
  shape: SignalMapDotShape = "circle"
) {
  const steps = 4
  const groups = new Map<number, SignalDot[]>()
  for (const dot of dots) {
    const step = Math.ceil(dot.opacity * steps)
    if (step <= 0) continue
    groups.set(step, [...(groups.get(step) ?? []), dot])
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([step, group]) => ({
      opacity: step / steps,
      d: getSignalDotsPath(group, radius, shape),
    }))
}

// --- Inspection ----------------------------------------------------------------

/** The point nearest the pointer within 16px, else -1. */
export function getSignalPointAt(
  placed: readonly ChartPoint[],
  pointer: ChartPoint,
  reach = 16
) {
  let nearest = -1
  let best = reach
  placed.forEach((point, index) => {
    const distance = Math.hypot(point.x - pointer.x, point.y - pointer.y)
    if (distance <= best) {
      best = distance
      nearest = index
    }
  })
  return nearest
}

function formatDefault(value: number) {
  return formatChartNumber(value)
}

export function getSignalTooltip(
  points: readonly SignalPoint[],
  index: number,
  paint: ChartPaint,
  formatValue: (value: number, key: string) => string = formatDefault
): ChartTooltipContent {
  const point = points[index]
  if (!point) return { title: "", rows: [] }
  return {
    title: point.label,
    rows:
      point.value === undefined
        ? []
        : [
            {
              key: point.id,
              label: "Value",
              paint,
              dashed: false,
              value: formatValue(point.value, point.id),
            },
          ],
  }
}

function formatCoordinate(value: number, positive: string, negative: string) {
  return `${Math.abs(value).toFixed(2)}°${value >= 0 ? positive : negative}`
}

/** Every point as a table: its value and where it is. */
export function getSignalMapTable(
  points: readonly SignalPoint[],
  formatValue: (value: number, key: string) => string = formatDefault
): ChartTableData {
  return {
    columns: ["Value", "Latitude", "Longitude"],
    rows: points.map((point) => ({
      header: point.label,
      cells: [
        point.value === undefined
          ? MISSING_VALUE
          : formatValue(point.value, point.id),
        formatCoordinate(point.lat, "N", "S"),
        formatCoordinate(point.lng, "E", "W"),
      ],
    })),
  }
}
