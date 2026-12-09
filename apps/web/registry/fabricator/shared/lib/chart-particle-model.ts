// Particle charts: bars of sand. Each bar is a glass of grain slots packed
// loosely from the bottom up, filled in an order that heaps the top into a
// mound; a value fills its share of the glass. When the data changes, grains
// fly from the piles that shrink to the piles that grow on ballistic arcs,
// missing grains pour in from above and spare ones lift away. A frame is a
// pure function of the transition's progress; only the slosh under a
// pointer keeps state, as small springs per grain.

import {
  formatChartNumber,
  getChartPaint,
  MISSING_VALUE,
  readChartNumber,
  readChartText,
  type ChartConfig,
  type ChartDatum,
  type ChartPaint,
  type ChartPoint,
  type ChartSize,
  type ChartTableData,
} from "./chart-model"

export type ParticleGrain = "circle" | "square"
export type ParticlePour = "stream" | "rain"

export type ParticlePart = {
  id: string
  label: string
  paint: ChartPaint
  value: number | null
  row: number
  valueKey: string
}

export type ParticleBar = ParticlePart & {
  /** The glass's left edge and width. */
  x: number
  width: number
  /** Grain centres in fill order, as x, y pairs. */
  slots: Float64Array
  capacity: number
  /** The pile's highest point after `k` grains, for k from 0 to capacity. */
  crest: Float64Array
  /** Grains for the value. */
  count: number
}

export type ParticleLayout = {
  parts: ParticlePart[]
  bars: ParticleBar[]
  /** The glasses' top and the floor they stand on. */
  top: number
  baseline: number
  spacing: number
  grainRadius: number
  size: ChartSize
}

export type ParticleFlight = {
  kind: "move" | "pour" | "leave"
  /** The bar it comes from, or -1 for a pour. */
  source: number
  /** The bar it lands in, or -1 when it leaves. */
  target: number
  fromX: number
  fromY: number
  toX: number
  toY: number
  /** Its start and length as shares of the transition. */
  delay: number
  duration: number
  /** How high a move arcs over its straight line. */
  apex: number
}

export type ParticleTransition = {
  from: readonly number[]
  to: readonly number[]
  flights: ParticleFlight[]
}

export type FlyingGrain = {
  x: number
  y: number
  /** The bar whose colour it wears. */
  bar: number
  opacity: number
}

export type GrainMotion = {
  offsetX: Float32Array
  offsetY: Float32Array
  velocityX: Float32Array
  velocityY: Float32Array
}

/** How much of the transition grains take to set off, and each flight. */
const SPREAD = 0.6
const FLIGHT = 1 - SPREAD
const JITTER = 0.35
const MOUND = 0.6
/** A grain's diameter as a share of the spacing. */
const GRAIN_SIZE = 0.8
/** Stiff enough to settle in about a second, loose enough to wobble. */
const GRAIN_STIFFNESS = 90
const GRAIN_DAMPING = 9

/** A packed number the layout put there itself; a gap is a bug, not data. */
function readPacked(values: ArrayLike<number>, index: number) {
  const value = values[index]
  if (value === undefined) throw new RangeError(`No packed value at ${index}`)
  return value
}

function getBar(layout: ParticleLayout, index: number) {
  const bar = layout.bars[index]
  if (!bar) throw new RangeError(`No particle bar at ${index}`)
  return bar
}

/** A repeatable 0 to 1 from two integers, so grains sit the same each time. */
function hash(a: number, b: number) {
  let value =
    Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35)
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d)
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296
}

/**
 * One bar per row. Bars share one hue, the first series, since they are one
 * measure; `config[name].color` gives one its own.
 */
export function getParticleParts<TDatum extends ChartDatum>({
  data,
  nameKey = "name",
  valueKey = "value",
  config = {},
}: {
  data: readonly TDatum[]
  nameKey?: string
  valueKey?: string
  config?: ChartConfig
}): ParticlePart[] {
  const seen = new Set<string>()
  return data.map((datum, row) => {
    const name = readChartText(datum, nameKey)
    const id = seen.has(name) ? `${name}#${row}` : name
    seen.add(id)
    const own = config[name]
    return {
      id,
      label: own?.label ?? name,
      paint: getChartPaint(own?.color, 0),
      value: readChartNumber(datum, valueKey),
      row,
      valueKey,
    }
  })
}

function getBarSlots(
  barIndex: number,
  x: number,
  width: number,
  top: number,
  baseline: number,
  spacing: number
) {
  const cols = Math.max(1, Math.floor(width / spacing))
  const rowStep = spacing * 0.87
  const rows = Math.max(1, Math.floor((baseline - top) / rowStep))
  const half = width / 2
  const centre = x + half
  const left = centre - ((cols - 1) * spacing) / 2
  const moundRows = MOUND * Math.min(rows, cols) * 0.35
  const wobble = JITTER * spacing * 0.5
  const slots: { x: number; y: number; level: number; row: number }[] = []
  for (let row = 0; row < rows; row++) {
    // Rows shift a quarter step left and right, so grains nest.
    const shift = (row % 2 === 0 ? -1 : 1) * spacing * 0.25
    for (let col = 0; col < cols; col++) {
      const seed = row * cols + col
      const slotX =
        left + col * spacing + shift + (hash(barIndex, seed) - 0.5) * 2 * wobble
      const slotY =
        baseline -
        spacing / 2 -
        row * rowStep +
        (hash(barIndex + 97, seed) - 0.5) * 2 * wobble * 0.6
      const fromCentre = half > 0 ? (slotX - centre) / half : 0
      slots.push({
        x: slotX,
        y: Math.min(baseline - spacing * 0.3, slotY),
        level: row + moundRows * fromCentre * fromCentre,
        row,
      })
    }
  }
  slots.sort((a, b) => a.level - b.level || a.row - b.row || a.x - b.x)
  const packed = new Float64Array(slots.length * 2)
  const crest = new Float64Array(slots.length + 1)
  crest[0] = baseline
  slots.forEach((slot, index) => {
    packed[index * 2] = slot.x
    packed[index * 2 + 1] = slot.y
    crest[index + 1] = Math.min(readPacked(crest, index), slot.y - spacing / 2)
  })
  return { slots: packed, crest, capacity: slots.length }
}

/**
 * The glasses in `size`: one band per bar with the glass in its middle, room
 * above for values and below for names. `spacing` is the distance between
 * grain centres; the native renderer passes a coarser one.
 */
export function getParticleLayout({
  parts,
  size,
  spacing,
  max,
  fontSize = 11,
}: {
  parts: readonly ParticlePart[]
  size: ChartSize
  spacing: number
  max?: number
  fontSize?: number
}): ParticleLayout {
  const top = Math.round(fontSize * 2)
  const baseline = Math.max(
    top + spacing,
    size.height - Math.round(fontSize * 2.2)
  )
  const band = parts.length > 0 ? size.width / parts.length : size.width
  const width = Math.max(spacing, Math.min(band * 0.72, 120))
  const largest = Math.max(0, ...parts.map((part) => part.value ?? 0))
  const scaleMax = max ?? largest
  const bars = parts.map((part, index) => {
    const x = band * index + (band - width) / 2
    const glass = getBarSlots(index, x, width, top, baseline, spacing)
    const share =
      scaleMax > 0 ? Math.min(1, Math.max(0, (part.value ?? 0) / scaleMax)) : 0
    return {
      ...part,
      x,
      width,
      ...glass,
      count: Math.round(share * glass.capacity),
    }
  })
  return {
    parts: [...parts],
    bars,
    top,
    baseline,
    spacing,
    grainRadius: (spacing * GRAIN_SIZE) / 2,
    size,
  }
}

export function getParticleCounts(layout: ParticleLayout) {
  return layout.bars.map((bar) => bar.count)
}

function slotAt(bar: ParticleBar, index: number) {
  return {
    x: readPacked(bar.slots, index * 2),
    y: readPacked(bar.slots, index * 2 + 1),
  }
}

/** Grains in a list, ordered by how far through their bar's change they are. */
function interleave<T extends { rank: number }>(items: T[]) {
  return items.sort((a, b) => a.rank - b.rank)
}

/**
 * The flights from one set of counts to another, on the same layout. Grains
 * leave shrinking piles from the top and land in growing ones from the
 * bottom of the gap, every bar at once; what's missing pours in (a stream
 * from a column over the bar, or rain over the whole glass) and what's
 * spare lifts away.
 */
export function getParticleTransition({
  layout,
  from,
  to,
  pour,
}: {
  layout: ParticleLayout
  from: readonly number[]
  to: readonly number[]
  pour: ParticlePour
}): ParticleTransition {
  const sources: { bar: number; slot: number; rank: number }[] = []
  const sinks: { bar: number; slot: number; rank: number }[] = []
  layout.bars.forEach((bar, index) => {
    const start = Math.min(bar.capacity, from[index] ?? 0)
    const end = Math.min(bar.capacity, to[index] ?? 0)
    const change = Math.abs(end - start)
    for (let step = 0; step < change; step++) {
      const rank = (step + 0.5) / change
      if (end < start)
        sources.push({ bar: index, slot: start - 1 - step, rank })
      else sinks.push({ bar: index, slot: start + step, rank })
    }
  })
  interleave(sources)
  interleave(sinks)

  const flights: Omit<ParticleFlight, "delay" | "duration">[] = []
  const paired = Math.min(sources.length, sinks.length)
  for (let index = 0; index < paired; index++) {
    const source = sources[index]
    const sink = sinks[index]
    if (!source || !sink) break
    const start = slotAt(getBar(layout, source.bar), source.slot)
    const end = slotAt(getBar(layout, sink.bar), sink.slot)
    flights.push({
      kind: "move",
      source: source.bar,
      target: sink.bar,
      fromX: start.x,
      fromY: start.y,
      toX: end.x,
      toY: end.y,
      apex: Math.abs(end.x - start.x) * 0.25 + layout.spacing * 4,
    })
  }
  for (const sink of sinks.slice(paired)) {
    const bar = getBar(layout, sink.bar)
    const end = slotAt(bar, sink.slot)
    const chance = hash(sink.bar + 31, sink.slot)
    const fromX =
      pour === "stream"
        ? bar.x + bar.width / 2 + (chance - 0.5) * layout.spacing * 1.5
        : end.x
    flights.push({
      kind: "pour",
      source: -1,
      target: sink.bar,
      fromX,
      fromY: pour === "stream" ? 0 : chance * layout.top,
      toX: end.x,
      toY: end.y,
      apex: 0,
    })
  }
  for (const source of sources.slice(paired)) {
    const start = slotAt(getBar(layout, source.bar), source.slot)
    const chance = hash(source.bar + 53, source.slot)
    flights.push({
      kind: "leave",
      source: source.bar,
      target: -1,
      fromX: start.x,
      fromY: start.y,
      toX: start.x + (chance - 0.5) * layout.spacing * 8,
      toY: start.y - layout.spacing * (8 + chance * 6),
      apex: 0,
    })
  }

  const last = Math.max(1, flights.length - 1)
  return {
    from: [...from],
    to: [...to],
    flights: flights.map((flight, index) => ({
      ...flight,
      delay: flights.length > 1 ? (SPREAD * index) / last : 0,
      duration: FLIGHT,
    })),
  }
}

/** A flight's end off the chart (-1), or past a layout that shrank, counts nowhere. */
function shiftCount(counts: number[], index: number, change: number) {
  const count = counts[index]
  if (count === undefined) return
  counts[index] = count + change
}

/**
 * The transition at `progress` (0 to 1): how many grains rest in each pile,
 * and where the ones in the air are.
 */
export function getParticleFrame(
  layout: ParticleLayout,
  transition: ParticleTransition,
  progress: number
) {
  const counts = layout.bars.map((bar, index) =>
    Math.min(bar.capacity, transition.from[index] ?? 0)
  )
  const flying: FlyingGrain[] = []
  for (const flight of transition.flights) {
    const local = (progress - flight.delay) / flight.duration
    if (local <= 0) continue
    shiftCount(counts, flight.source, -1)
    if (local >= 1) {
      shiftCount(counts, flight.target, 1)
      continue
    }
    if (flight.kind === "move") {
      flying.push({
        x: flight.fromX + (flight.toX - flight.fromX) * local,
        y:
          flight.fromY +
          (flight.toY - flight.fromY) * local -
          flight.apex * 4 * local * (1 - local),
        bar: flight.source,
        opacity: 1,
      })
    } else if (flight.kind === "pour") {
      // Falling: it gathers speed, and a stream fans out only near the pile.
      const fall = local * local
      const spread = fall * fall
      flying.push({
        x: flight.fromX + (flight.toX - flight.fromX) * spread,
        y: flight.fromY + (flight.toY - flight.fromY) * fall,
        bar: flight.target,
        opacity: 1,
      })
    } else {
      const ease = 1 - (1 - local) * (1 - local)
      flying.push({
        x: flight.fromX + (flight.toX - flight.fromX) * ease,
        y: flight.fromY + (flight.toY - flight.fromY) * ease,
        bar: flight.source,
        opacity: 1 - local,
      })
    }
  }
  return { counts, flying }
}

/** A bar's value as its pile fills: it counts with the grains. */
export function getParticleValueAt({
  from,
  to,
  fromCount,
  toCount,
  count,
}: {
  from: number
  to: number
  fromCount: number
  toCount: number
  count: number
}) {
  if (fromCount === toCount) return to
  const share = Math.min(
    1,
    Math.max(0, (count - fromCount) / (toCount - fromCount))
  )
  return from + (to - from) * share
}

/**
 * A glass's grains as one path in fill order, with where each grain starts
 * in it: the first `k` grains are `d.slice(0, offsets[k])` and the empty
 * glass above them is the rest, so a renderer that draws paths (React
 * Native) slices a string per frame instead of building one.
 */
export function getParticleGrainPath(
  bar: Pick<ParticleBar, "slots" | "capacity">,
  radius: number,
  grain: ParticleGrain
) {
  const offsets = new Uint32Array(bar.capacity + 1)
  const r = radius.toFixed(2)
  const size = (radius * 2).toFixed(2)
  let d = ""
  for (let index = 0; index < bar.capacity; index++) {
    offsets[index] = d.length
    const x = readPacked(bar.slots, index * 2)
    const y = readPacked(bar.slots, index * 2 + 1)
    d +=
      grain === "square"
        ? `M${(x - radius).toFixed(2)} ${(y - radius).toFixed(2)}h${size}v${size}h-${size}z`
        : `M${(x - radius).toFixed(2)} ${y.toFixed(2)}a${r} ${r} 0 1 0 ${size} 0a${r} ${r} 0 1 0 -${size} 0`
  }
  offsets[bar.capacity] = d.length
  return { d, offsets }
}

/** Loose grains (in flight, or kicked off their slots) as one path. */
export function getLooseGrainPath(
  grains: readonly { x: number; y: number }[],
  radius: number,
  grain: ParticleGrain
) {
  return getParticleGrainPath(
    {
      capacity: grains.length,
      slots: Float64Array.from(grains.flatMap((point) => [point.x, point.y])),
    },
    radius,
    grain
  ).d
}

// --- Slosh and burst -----------------------------------------------------------

export function createGrainMotion(capacity: number): GrainMotion {
  return {
    offsetX: new Float32Array(capacity),
    offsetY: new Float32Array(capacity),
    velocityX: new Float32Array(capacity),
    velocityY: new Float32Array(capacity),
  }
}

/**
 * A pointer moving through a pile kicks the grains within `reach` away from
 * it and along its path, harder the faster it moves. Grains are only ever
 * kicked up: the sand below them holds.
 */
export function pushGrains({
  motion,
  bar,
  count,
  pointer,
  velocity,
  reach,
}: {
  motion: GrainMotion
  bar: Pick<ParticleBar, "slots">
  count: number
  pointer: ChartPoint
  velocity: ChartPoint
  reach: number
}) {
  const speed = Math.min(1500, Math.hypot(velocity.x, velocity.y))
  if (speed < 1) return
  for (let index = 0; index < count; index++) {
    const slotX = bar.slots[index * 2]
    const slotY = bar.slots[index * 2 + 1]
    const offsetX = motion.offsetX[index]
    const offsetY = motion.offsetY[index]
    const velocityX = motion.velocityX[index]
    const velocityY = motion.velocityY[index]
    // The pile can outgrow motion made for an older layout; those grains stay put.
    if (
      slotX === undefined ||
      slotY === undefined ||
      offsetX === undefined ||
      offsetY === undefined ||
      velocityX === undefined ||
      velocityY === undefined
    ) {
      continue
    }
    const x = slotX + offsetX
    const y = slotY + offsetY
    const distance = Math.hypot(x - pointer.x, y - pointer.y)
    if (distance >= reach) continue
    const falloff = 1 - distance / reach
    const awayX = distance > 0 ? (x - pointer.x) / distance : velocity.x / speed
    const awayY = distance > 0 ? (y - pointer.y) / distance : 0
    const kick = speed * 0.3 * falloff
    motion.velocityX[index] =
      velocityX + awayX * kick + velocity.x * 0.12 * falloff
    motion.velocityY[index] =
      velocityY + Math.min(0, awayY) * kick - kick * 0.25
  }
}

/** A press bursts a pile's top `layer` grains up into the air. */
export function burstGrains({
  motion,
  count,
  layer,
  random,
}: {
  motion: GrainMotion
  count: number
  layer: number
  random: () => number
}) {
  for (let index = Math.max(0, count - layer); index < count; index++) {
    const velocityX = motion.velocityX[index]
    const velocityY = motion.velocityY[index]
    if (velocityX === undefined || velocityY === undefined) break
    motion.velocityY[index] = velocityY - (120 + random() * 160)
    motion.velocityX[index] = velocityX + (random() - 0.5) * 120
  }
}

/**
 * Steps every grain's spring back to its slot. A grain never sinks below
 * its slot: it lands on the sand and stops falling.
 */
export function stepGrainMotion(motion: GrainMotion, elapsedSeconds: number) {
  const elapsed = Math.min(Math.max(elapsedSeconds, 0), 1 / 30)
  const steps = Math.max(1, Math.ceil(elapsed * 240))
  const step = elapsed / steps
  const { offsetX, offsetY, velocityX, velocityY } = motion
  for (let index = 0; index < offsetX.length; index++) {
    let x = offsetX[index]
    let y = offsetY[index]
    let vx = velocityX[index]
    let vy = velocityY[index]
    if (
      x === undefined ||
      y === undefined ||
      vx === undefined ||
      vy === undefined
    )
      continue
    if (x === 0 && y === 0 && vx === 0 && vy === 0) continue
    for (let substep = 0; substep < steps; substep++) {
      vx += (-GRAIN_STIFFNESS * x - GRAIN_DAMPING * vx) * step
      vy += (-GRAIN_STIFFNESS * y - GRAIN_DAMPING * vy) * step
      x += vx * step
      y += vy * step
      if (y > 0) {
        y = 0
        vy = 0
      }
    }
    const isResting =
      Math.abs(x) < 0.05 &&
      Math.abs(y) < 0.05 &&
      Math.abs(vx) < 0.5 &&
      Math.abs(vy) < 0.5
    offsetX[index] = isResting ? 0 : x
    offsetY[index] = isResting ? 0 : y
    velocityX[index] = isResting ? 0 : vx
    velocityY[index] = isResting ? 0 : vy
  }
}

export function isGrainMotionAtRest(motion: GrainMotion) {
  const { offsetX, offsetY, velocityX, velocityY } = motion
  for (let index = 0; index < offsetX.length; index++) {
    if (offsetX[index] !== 0 || offsetY[index] !== 0) return false
    if (velocityX[index] !== 0 || velocityY[index] !== 0) return false
  }
  return true
}

// --- Inspection ----------------------------------------------------------------

/** The bar whose band holds the pointer, else -1. */
export function getParticleBarAt(layout: ParticleLayout, point: ChartPoint) {
  const count = layout.bars.length
  if (count === 0) return -1
  if (point.x < 0 || point.x >= layout.size.width) return -1
  if (point.y < 0 || point.y > layout.size.height) return -1
  return Math.min(count - 1, Math.floor((point.x / layout.size.width) * count))
}

function formatDefault(value: number) {
  return formatChartNumber(value)
}

export function getParticleReadout(
  part: ParticlePart,
  value: number | null,
  formatValue: (value: number, key: string) => string = formatDefault
) {
  return value === null ? MISSING_VALUE : formatValue(value, part.valueKey)
}

export function getParticleTable(
  parts: readonly ParticlePart[],
  formatValue: (value: number, key: string) => string = formatDefault
): ChartTableData {
  return {
    columns: ["Value"],
    rows: parts.map((part) => ({
      header: part.label,
      cells: [getParticleReadout(part, part.value, formatValue)],
    })),
  }
}
