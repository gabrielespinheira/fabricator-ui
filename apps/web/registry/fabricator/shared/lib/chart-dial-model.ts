// Instrument dials: a reading on a hairline scale, as a mechanical gauge
// draws it. A ring of ticks, every nth one longer, runs round a 270° arc, a
// full circle or a half circle; the ticks up to the reading light in the
// dial's colour and fade toward the start, and a needle points at the
// reading. The needle's motion is a spring the renderer steps; this model
// only places things for a given reading.

import {
  type ChartConfig,
  type ChartDatum,
  type ChartPaint,
  type ChartPoint,
  type ChartSize,
  type ChartTableData,
  formatChartNumber,
  getChartPaint,
  MISSING_VALUE,
  readChartNumber,
  readChartText,
} from "./chart-model"

export type DialShape = "arc" | "full" | "half"

export type DialPart = {
  id: string
  label: string
  paint: ChartPaint
  /** Null when the row has no reading: the scale draws, the needle doesn't. */
  value: number | null
  min: number
  max: number
  /** The data row it reads. */
  row: number
  /** The field the value comes from, passed to `formatValue`. */
  valueKey: string
}

export type DialTick = {
  /** Where on the scale it sits, 0 at the start and 1 at the end. */
  fraction: number
  /** Radians clockwise from 12 o'clock. */
  angle: number
  isMajor: boolean
}

export type DialNumeral = { fraction: number; position: ChartPoint }

export type DialLayout = {
  shape: DialShape
  center: ChartPoint
  /** The ticks' outer edge. */
  radius: number
  /** Where minor and major ticks start, from the centre. */
  minorInner: number
  majorInner: number
  ticks: DialTick[]
  numerals: DialNumeral[]
  /** The needle's reach, and where it starts: behind the hub (negative)
   * on an arc, at the hub on a half dial, out by the ticks on a circle. */
  needleLength: number
  needleStart: number
  /** 0 where there is no hub: a circle's needle is a pointer by its ticks. */
  hubRadius: number
  /** The readout's centre and size: in an arc's open foot, in a circle's
   * middle, under a half dial's baseline. */
  readout: { position: ChartPoint; fontSize: number }
}

type ShapeDefaults = {
  /** Radians clockwise from 12 o'clock where the scale starts. */
  start: number
  sweep: number
  ticks: number
  majorEvery: number
}

const SHAPES: Record<DialShape, ShapeDefaults> = {
  arc: {
    start: (-3 * Math.PI) / 4,
    sweep: (3 * Math.PI) / 2,
    ticks: 101,
    majorEvery: 10,
  },
  full: { start: 0, sweep: Math.PI * 2, ticks: 60, majorEvery: 5 },
  half: { start: -Math.PI / 2, sweep: Math.PI, ticks: 51, majorEvery: 10 },
}

/** An arc's height over its radius: the circle's top half and its foot
 * down to 45° below the centre, plus a sliver for the round caps. */
const ARC_DEPTH = 1 + Math.SQRT1_2 + 0.03
/** How many tick opacities the trail is drawn in: one path per step. */
export const TRAIL_STEPS = 8
/** A live reading drifts at most this share of its scale. */
const LIVE_AMOUNT = 0.02

export function getDialShapeDefaults(shape: DialShape): ShapeDefaults {
  return SHAPES[shape]
}

/** Each row with its name and an id unique among the rows. */
function getNamedRows<TDatum>(
  data: readonly TDatum[],
  readName: (datum: TDatum) => string
) {
  const seen = new Set<string>()
  return data.map((datum, row) => {
    const name = readName(datum)
    const id = seen.has(name) ? `${name}#${row}` : name
    seen.add(id)
    return { datum, name, id }
  })
}

/**
 * One dial per row: its reading, its scale and its colour. Dials share one
 * hue unless `config[name].color` gives one its own, since a dial's colour
 * says "lit", not which series.
 */
export function getDialParts<TDatum extends ChartDatum>({
  data,
  nameKey = "name",
  valueKey = "value",
  min = 0,
  max = 100,
  minKey,
  maxKey,
  config = {},
}: {
  data: readonly TDatum[]
  nameKey?: string
  valueKey?: string
  min?: number
  max?: number
  minKey?: string
  maxKey?: string
  config?: ChartConfig
}): DialPart[] {
  const rows = getNamedRows(data, (datum) => readChartText(datum, nameKey))
  return rows.map(({ datum, name, id }, row) => {
    const own = config[name]
    return {
      id,
      label: own?.label ?? name,
      paint: getChartPaint(own?.color, 0),
      value: readChartNumber(datum, valueKey),
      min: (minKey ? readChartNumber(datum, minKey) : null) ?? min,
      max: (maxKey ? readChartNumber(datum, maxKey) : null) ?? max,
      row,
      valueKey,
    }
  })
}

/** The dials to expect before any arrives: the ones the config names, else one. */
export function getAwaitedDialParts({
  valueKey = "value",
  min = 0,
  max = 100,
  config = {},
}: {
  valueKey?: string
  min?: number
  max?: number
  config?: ChartConfig
}): DialPart[] {
  const names = Object.keys(config)
  return (names.length > 0 ? names : [""]).map((name, row) => ({
    id: name,
    label: config[name]?.label ?? "\u00a0",
    paint: getChartPaint(config[name]?.color, 0),
    value: null,
    min,
    max,
    row,
    valueKey,
  }))
}

/** A value's place on its scale, pinned to the ends. */
export function getDialFraction(value: number, min: number, max: number) {
  if (!(max > min)) return 0
  return Math.min(1, Math.max(0, (value - min) / (max - min)))
}

/** A tick's place: a full circle doesn't draw its start twice. */
function getTickFraction(index: number, count: number, shape: DialShape) {
  if (count <= 1) return 0
  return shape === "full" ? index / count : index / (count - 1)
}

function polar(center: ChartPoint, radius: number, angle: number) {
  return {
    x: center.x + Math.sin(angle) * radius,
    y: center.y - Math.cos(angle) * radius,
  }
}

/**
 * Where the scale, its numerals and the needle sit in a dial of `size`.
 * Arcs and circles centre in a square; a half dial sits on its baseline.
 * Numerals take a ring outside the ticks, so the ticks shrink to make room.
 */
export function getDialLayout({
  size,
  shape,
  ticks,
  majorEvery,
  numerals = false,
  fontSize = 11,
}: {
  size: ChartSize
  shape: DialShape
  ticks?: number
  majorEvery?: number
  numerals?: boolean
  fontSize?: number
}): DialLayout {
  const defaults = SHAPES[shape]
  const count = Math.max(2, Math.round(ticks ?? defaults.ticks))
  const every = Math.max(1, Math.round(majorEvery ?? defaults.majorEvery))
  const isHalf = shape === "half"
  // A half dial keeps a floor under its baseline for the needle's tail and
  // the readout.
  const floor = isHalf ? Math.max(6, size.height * 0.3) : 0
  const isArc = shape === "arc"
  const outer = Math.max(
    1,
    isHalf
      ? Math.min(size.width / 2, size.height - floor) - 1
      : isArc
        ? Math.min(size.width / 2, size.height / ARC_DEPTH) - 1
        : Math.min(size.width, size.height) / 2 - 1
  )
  const numeralRoom = numerals ? fontSize * 2.2 : 0
  const radius = Math.max(1, outer - numeralRoom)
  // An arc's foot is open, so it hangs from the top of its box and stands
  // centred in whatever height is left.
  const center = isHalf
    ? { x: size.width / 2, y: size.height - floor }
    : isArc
      ? {
          x: size.width / 2,
          y: Math.max(0, (size.height - outer * ARC_DEPTH) / 2) + outer + 1,
        }
      : { x: size.width / 2, y: size.height / 2 }
  const minorLength = Math.max(3, radius * 0.07)
  const majorLength = Math.max(6, radius * 0.14)

  const tickList = Array.from({ length: count }, (_, index) => {
    const fraction = getTickFraction(index, count, shape)
    return {
      fraction,
      angle: defaults.start + fraction * defaults.sweep,
      isMajor: index % every === 0,
    }
  })
  const numeralRadius = radius + numeralRoom / 2
  const numeralList = numerals
    ? tickList
        .filter((tick) => tick.isMajor)
        .map((tick) => ({
          fraction: tick.fraction,
          position: polar(center, numeralRadius, tick.angle),
        }))
    : []
  // An open scale's last tick may not land on a major step; its end still
  // gets a numeral, so the scale reads to its max.
  const last = tickList.at(-1)
  if (
    numerals &&
    shape !== "full" &&
    last &&
    !last.isMajor &&
    numeralList.at(-1)?.fraction !== 1
  ) {
    numeralList.push({
      fraction: 1,
      position: polar(center, numeralRadius, last.angle),
    })
  }

  return {
    shape,
    center,
    radius,
    minorInner: radius - minorLength,
    majorInner: radius - majorLength,
    ticks: tickList,
    numerals: numeralList,
    needleLength: radius - majorLength - Math.max(2, radius * 0.04),
    // A circle's reading sits in its middle, so its needle is a short
    // pointer by the ticks that never crosses it; a half dial's sits under
    // the hub, so its needle has no tail.
    needleStart:
      shape === "full"
        ? radius * 0.6
        : isHalf
          ? 0
          : -Math.max(4, radius * 0.12),
    hubRadius: shape === "full" ? 0 : Math.max(2.5, radius * 0.035),
    readout: {
      position: isHalf
        ? { x: center.x, y: center.y + floor * 0.6 }
        : shape === "full"
          ? center
          : { x: center.x, y: center.y + radius * 0.46 },
      fontSize: Math.max(
        13,
        Math.min(32, radius * (isHalf ? 0.2 : shape === "full" ? 0.3 : 0.24))
      ),
    },
  }
}

/** The needle's angle for a place on the scale. */
export function getDialAngle(layout: DialLayout, fraction: number) {
  const { start, sweep } = SHAPES[layout.shape]
  return start + fraction * sweep
}

/** How far the needle's tip travels from one end of the scale to the other. */
export function getDialNeedleTravel(layout: DialLayout) {
  return SHAPES[layout.shape].sweep * Math.max(1, layout.needleLength)
}

/** Each tick's line, written once per layout: a live needle asks every frame. */
const tickSegments = new WeakMap<DialLayout, string[]>()

function getTickSegments(layout: DialLayout) {
  const known = tickSegments.get(layout)
  if (known) return known
  const segments = layout.ticks.map((tick) => getTickSegment(layout, tick))
  tickSegments.set(layout, segments)
  return segments
}

function getTickSegment(layout: DialLayout, tick: DialTick) {
  const inner = tick.isMajor ? layout.majorInner : layout.minorInner
  const from = polar(layout.center, inner, tick.angle)
  const to = polar(layout.center, layout.radius, tick.angle)
  return `M${from.x.toFixed(2)} ${from.y.toFixed(2)}L${to.x.toFixed(2)} ${to.y.toFixed(2)}`
}

/**
 * The ticks as paths for a needle at `fraction`: the unlit ones in one
 * track path, the lit ones in a few paths of rising opacity, so a frame
 * redraws a handful of elements instead of a hundred. `trail` is how far
 * the first lit tick fades (0 lights evenly).
 */
export function getDialTickPaths(
  layout: DialLayout,
  fraction: number,
  trail: number
) {
  const fade = Math.min(1, Math.max(0, trail))
  // A tick lights once the needle reaches it, within rounding.
  const reach = fraction + 1e-6
  const layers = new Map<number, string>()
  let track = ""
  const segments = getTickSegments(layout)
  for (const [index, tick] of layout.ticks.entries()) {
    const segment = segments[index]!
    if (fraction <= 0 || tick.fraction > reach) {
      track += segment
      continue
    }
    const along = fraction > 0 ? tick.fraction / fraction : 1
    const step = fade === 0 ? TRAIL_STEPS : Math.ceil(along * TRAIL_STEPS) || 1
    layers.set(step, (layers.get(step) ?? "") + segment)
  }
  const lit = [...layers.entries()]
    .sort(([a], [b]) => a - b)
    .map(([step, d]) => ({
      d,
      opacity:
        Math.round((1 - fade * (1 - (step - 1) / (TRAIL_STEPS - 1))) * 1000) /
        1000,
    }))
  return { track, lit }
}

/** A needle that ratchets: the tick at or under `fraction`. */
export function getSteppedDialFraction(
  fraction: number,
  ticks: number,
  shape: DialShape
) {
  const steps = shape === "full" ? ticks : Math.max(1, ticks - 1)
  return Math.min(1, Math.floor(fraction * steps + 1e-9) / steps)
}

/** The needle from its start (its tail behind the hub on an arc) to its
 * tip at `fraction`. */
export function getDialNeedle(layout: DialLayout, fraction: number) {
  const angle = getDialAngle(layout, fraction)
  return {
    tail: polar(layout.center, layout.needleStart, angle),
    tip: polar(layout.center, layout.needleLength, angle),
  }
}

/**
 * A live reading: the value plus a slow, smooth wander of at most 2 % of
 * the scale, different for each `seed` and exactly the value at time 0.
 */
export function getLiveDialValue({
  value,
  min,
  max,
  seconds,
  seed,
}: {
  value: number
  min: number
  max: number
  seconds: number
  seed: number
}) {
  const phase = seed * 1.7
  // Two incommensurate waves never repeat visibly; minus their value at 0
  // so a dial starts on its reading.
  const wave = (time: number) =>
    0.6 * Math.sin(time * 1.3 + phase) +
    0.4 * Math.sin(time * 2.9 + phase * 2.3)
  const drift = (wave(seconds) - wave(0)) / 2
  return value + drift * LIVE_AMOUNT * (max - min)
}

/**
 * The readout for a needle at `needle` (a place on the scale) that set off
 * from `origin`: it counts with the needle but stops at the reading while
 * the needle overshoots, since the swing belongs to the needle, not the
 * number. A live reading drifts with the needle; a needle at rest shows the
 * exact reading, in range or not.
 */
export function getDialReading({
  part,
  needle,
  origin,
  live,
}: {
  part: Pick<DialPart, "value" | "min" | "max">
  needle: number
  origin: number
  live: boolean
}) {
  if (part.value === null) return null
  const span = part.max - part.min
  if (live) return part.min + needle * span
  const target = getDialFraction(part.value, part.min, part.max)
  if (Math.abs(needle - target) < 5e-4) return part.value
  const counted = Math.min(
    Math.max(origin, target),
    Math.max(Math.min(origin, target), needle)
  )
  return part.min + counted * span
}

function formatDefault(value: number) {
  return formatChartNumber(value)
}

/** The figure in the dial's middle. */
export function getDialReadout(
  part: DialPart,
  value: number | null,
  formatValue: (value: number, key: string) => string = formatDefault
) {
  return value === null ? MISSING_VALUE : formatValue(value, part.id)
}

/** The meter's value text: the reading against its scale. */
export function getDialValueText(
  part: DialPart,
  formatValue: (value: number, key: string) => string = formatDefault
) {
  if (part.value === null) return "No value"
  return `${formatValue(part.value, part.id)} of ${formatValue(part.max, part.id)}`
}

/** Every dial as a table: its reading and its scale. */
export function getDialTable(
  parts: readonly DialPart[],
  formatValue: (value: number, key: string) => string = formatDefault
): ChartTableData {
  return {
    columns: ["Value", "Min", "Max"],
    rows: parts.map((part) => ({
      header: part.label,
      cells: [
        getDialReadout(part, part.value, formatValue),
        formatValue(part.min, part.id),
        formatValue(part.max, part.id),
      ],
    })),
  }
}

/**
 * Each dial's width in a row `width` wide: as many equal columns as fit at
 * `min` and `gap` apart, no more than there are dials, each up to `max`.
 * React Native has no grid, so the native dial sizes its items with this;
 * whole points, so columns that fit exactly don't wrap on a rounding error.
 */
export function getDialColumnWidth({
  width,
  count,
  min,
  max,
  gap,
}: {
  width: number
  count: number
  min: number
  max: number
  gap: number
}) {
  const fits = Math.floor((width + gap) / (min + gap))
  const columns = Math.max(1, Math.min(count, fits))
  return Math.min(max, Math.floor((width - gap * (columns - 1)) / columns))
}
