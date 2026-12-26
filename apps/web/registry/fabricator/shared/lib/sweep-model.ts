// Sweep as numbers: where the light starts, how its front grows until it has
// left the screen, and what every layer does meanwhile. No React and no DOM.
// The website turns a plan into keyframes for the browser's compositor, and
// React Native hands the same numbers to Core Animation and to Android, so no
// code runs while a sweep plays.

import type { PaletteHue } from "./palette-model"

const SWEEP_EDGES = ["top", "right", "bottom", "left"] as const

/** The edge of the screen the light comes from. */
type SweepEdge = (typeof SWEEP_EDGES)[number]
type SweepPoint = { x: number; y: number }
type SweepSize = { width: number; height: number }

/** The light is drawn once in a square this wide, then only scaled. */
const SWEEP_BOX = 512
/** Where the light's front sits in that square, as a share of its half. */
const SWEEP_FRONT = 0.6
/** Input this soon after the call is the press that made it, a double tap. */
const SWEEP_OWN_PRESS = 300
/**
 * The page stands still while a change is loading. After this many milliseconds
 * it is let go, and changes without the light once it can.
 */
const SWEEP_LONGEST_HOLD = 1000

// Shares of the theme timing. The page can be used once the light has gathered
// and crossed; it rests on the edges of a page that is already live.
const GATHER = 0.36
const CROSS = 0.9
const REST = 1.2

// The crossing ends once every corner is inside this share of the front. Any
// sooner, and what is left of the old page would snap away.
const CLEARED = 0.78

// The page inside the front is scaled against it, and between two keyframes the
// two scales only nearly cancel. The next keyframe comes before that moves what
// can be seen by this many points, or after this share of the curve.
const DRIFT = 0.3
const LONGEST_STEP = 0.02

const STEPS = 24
const GATHER_STEPS = 8
// The light appears this many points out from its origin, and closes in on it.
const GATHER_REACH = 64

/** Keyframes with straight lines between them. `at` runs from 0 to 1. */
type SweepFrames<Key extends string> = ({ at: number } & Record<Key, number>)[]

type SweepPlan = {
  origin: SweepPoint
  /** Milliseconds until the new page is whole and can be used. */
  duration: number
  /** Milliseconds the light stays on the screen's edges after that. */
  rest: number
  /**
   * The new page, inside the front: how far that is open, as a scale of the
   * light's square, the page's own scale, and nothing while the light gathers.
   */
  front: SweepFrames<"x" | "y" | "page" | "opacity">
  /** The light: it closes in on its origin first, then moves with the front. */
  wave: SweepFrames<"x" | "y">
  /** The page that leaves, pushed away from the light. */
  leaving: SweepFrames<"scale">
  /** The light and the glow under it, which turn apart. */
  light: SweepFrames<"opacity" | "turn" | "glowTurn">
  /** Two sheets of dust, one closer than the other. */
  near: SweepFrames<"x" | "y" | "opacity">
  far: SweepFrames<"x" | "y" | "opacity">
  /** The light left on the edges of the screen. */
  rim: SweepFrames<"opacity">
}

type SweepSpeck = SweepPoint & {
  /** Its width in points. */
  size: number
  opacity: number
  /** Its colour, in OKLCH. */
  lightness: number
  chroma: number
  hue: number
}

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value))
}

function smooth(from: number, to: number, value: number) {
  const share = clamp((value - from) / (to - from))
  return share * share * (3 - 2 * share)
}

/** Up to 1 by `rise`, there until `fall`, and back to 0 at the end. */
function getFade(at: number, rise: number, fall: number) {
  return clamp(Math.min(at / rise, (1 - at) / (1 - fall)))
}

function isSweepEdge(value: unknown): value is SweepEdge {
  return SWEEP_EDGES.some((edge) => edge === value)
}

function getOrigin(
  from: SweepEdge | SweepPoint,
  { width, height }: SweepSize
): SweepPoint {
  if (typeof from !== "string")
    return { x: clamp(from.x, 0, width), y: clamp(from.y, 0, height) }
  if (from === "top") return { x: width / 2, y: 0 }
  if (from === "bottom") return { x: width / 2, y: height }
  return { x: from === "left" ? 0 : width, y: height / 2 }
}

/** The front's radii: a ring from a point, a wide arc from an edge. */
function getRadii(
  from: SweepEdge | SweepPoint,
  { width, height }: SweepSize,
  farthest: number,
  progress: number
): SweepPoint {
  if (typeof from !== "string") {
    const radius = 6 + (farthest * 1.5 - 6) * progress
    return { x: radius, y: radius }
  }
  const isSide = from === "left" || from === "right"
  const across = (isSide ? height : width) * (0.4 + 1.05 * progress)
  const along = 3 + (isSide ? width : height) * 1.75 * progress
  return isSide ? { x: along, y: across } : { x: across, y: along }
}

/** A cubic Bézier from 0 to 1, by its own parameter: no search per point. */
function getBezier(first: number, second: number, parameter: number) {
  const rest = 1 - parameter
  return (
    3 * rest * rest * parameter * first +
    3 * rest * parameter * parameter * second +
    parameter ** 3
  )
}

/** How far a page scaled against the front strays between two of its scales. */
function getDrift(from: number, to: number, radius: number) {
  return ((to - from) ** 2 / (4 * from * to)) * radius
}

/** The crossing alone, 0 to 1, up to the moment the front clears the screen. */
function getCrossing(from: SweepEdge | SweepPoint, size: SweepSize) {
  const origin = getOrigin(from, size)
  const corners = [0, size.width].flatMap((x) =>
    [0, size.height].map((y) => ({ x: x - origin.x, y: y - origin.y }))
  )
  const farthest = Math.max(...corners.map(({ x, y }) => Math.hypot(x, y)))
  const parts = 1600
  const getFrame = (part: number) => {
    // Looks closest at the start, where a small front grows many times over.
    const place = (part / parts) ** 2
    // Fast away from its origin, slower as it widens. The curve's flat end is
    // never reached: the front is off the screen before that.
    return {
      at: getBezier(0.3, 0.25, place),
      ...getRadii(from, size, farthest, getBezier(0.7, 1, place)),
    }
  }
  let last = getFrame(0)
  const frames = [last]
  for (let part = 1; part <= parts; part++) {
    const frame = getFrame(part)
    const isCleared =
      part === parts ||
      corners.every(
        ({ x, y }) => Math.hypot(x / frame.x, y / frame.y) < CLEARED
      )
    if (
      isCleared ||
      frame.at - last.at >= LONGEST_STEP ||
      getDrift(last.x, frame.x, frame.x) >= DRIFT ||
      getDrift(last.y, frame.y, frame.y) >= DRIFT
    ) {
      frames.push(frame)
      last = frame
    }
    if (isCleared) break
  }
  const radius = (SWEEP_BOX / 2) * SWEEP_FRONT
  return frames.map(({ at, x, y }) => ({
    at: at / last.at,
    x: x / radius,
    y: y / radius,
  }))
}

/** What every layer does, for a screen and the place the light comes from. */
function getSweepPlan({
  from,
  width,
  height,
  duration,
}: SweepSize & {
  from: SweepEdge | SweepPoint
  /** The theme timing in milliseconds, `--motion-theme` on the website. */
  duration: number
}): SweepPlan {
  const size = { width, height }
  const gather = GATHER / (GATHER + CROSS)
  const crossing = getCrossing(from, size)
  const crossed = crossing.map((frame) => ({
    ...frame,
    at: gather + (1 - gather) * frame.at,
    // The new page comes in a little large and settles as the light leaves.
    page: 1 + 0.045 * (1 - frame.at) ** 3,
    opacity: frame.at === 0 ? 0 : 1,
  }))
  const [start = { at: 0, x: 1, y: 1, page: 1, opacity: 0 }] = crossed
  // How much wider than its first ring the light is when it appears.
  const reach = GATHER_REACH / ((SWEEP_BOX / 2) * SWEEP_FRONT)
  const gathering = Array.from({ length: GATHER_STEPS }, (_, step) => {
    const open = 1 - smooth(0, 1, step / GATHER_STEPS)
    return {
      at: (gather * step) / GATHER_STEPS,
      x: start.x + reach * open,
      y: start.y + reach * open,
    }
  })

  // Every other layer changes slowly enough for even steps.
  const steps = Array.from({ length: STEPS + 1 }, (_, step) => {
    const at = step / STEPS
    return { at, share: clamp((at - gather) / (1 - gather)) }
  })
  const isSide = from === "left" || from === "right"
  // Dust flies out from the light and is left behind by it.
  const getSheet = (reach: number, late: number) =>
    steps.map(({ at, share }) => {
      const flown = clamp((share - late) / (1 - late))
      const scale = 0.04 + reach * (1 - (1 - flown) ** 3)
      const drift = 0.8 + scale * 0.2
      return {
        at,
        x: typeof from !== "string" || isSide ? scale : drift,
        y: typeof from !== "string" || !isSide ? scale : drift,
        opacity: getFade(at, 0.35, 0.7) * 0.95,
      }
    })
  return {
    origin: getOrigin(from, size),
    duration: (GATHER + CROSS) * duration,
    rest: REST * duration,
    front: [{ ...start, at: 0 }, ...crossed],
    wave: [...gathering, ...crossed.map(({ at, x, y }) => ({ at, x, y }))],
    // It only ever grows. Drawn back by a point, it would leave the screen's
    // edges bare, and nobody knows what colour belongs there.
    leaving: steps.map(({ at, share }) => ({
      at,
      scale: 1 + 0.065 * (1 - (1 - share) ** 3),
    })),
    light: steps.map(({ at }) => ({
      at,
      opacity: getFade(at, gather * 0.9, 0.72),
      turn: -14 + 34 * at,
      glowTurn: 20 - 52 * at,
    })),
    near: getSheet(1.18, 0),
    far: getSheet(0.94, 0.08),
    rim: steps.map(({ at, share }) => ({
      at,
      opacity: smooth(0.35, 1, share),
    })),
  }
}

/**
 * The dust of one sheet, spread over the screen. The same for the same screen:
 * white on a dark page, the light's own colours on a light one.
 */
function getSweepDust(
  { width, height }: SweepSize,
  {
    sheet,
    hues,
    isDark,
  }: { sheet: "near" | "far"; hues: readonly PaletteHue[]; isDark: boolean }
): SweepSpeck[] {
  const area = width * height
  const count = Math.round(clamp(area / 42_000, 10, 26))
  const grain =
    clamp(Math.sqrt(area / (393 * 852)) * 0.8, 0.9, 1.5) *
    (sheet === "near" ? 2.1 : 1.4)
  let state = sheet === "near" ? 7 : 1213
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  // The generator's first values follow its seed.
  for (let skip = 0; skip < 4; skip++) random()
  return Array.from({ length: count }, (_, index) => {
    const color = isDark ? undefined : hues[index % hues.length]
    return {
      x: random() * width,
      y: random() * height,
      size: grain * (0.7 + random() * 0.9),
      opacity: 0.45 + random() * 0.55,
      lightness: isDark ? 1 : 0.62,
      chroma: color?.chroma ?? 0,
      hue: color?.hue ?? 0,
    }
  })
}

/**
 * The hues round the light. Light is brighter than ink, so each gets more
 * chroma than the palette gives a label. One colour brings its neighbours, or
 * the light would be a flat ring; gray stays gray.
 */
function getSweepHues(colors: readonly PaletteHue[]): PaletteHue[] {
  const hues = colors.map(({ hue, chroma }) => ({
    hue,
    chroma: clamp(chroma * 1.4, 0, 0.24),
  }))
  const [only] = hues
  if (!only) return [{ hue: 0, chroma: 0 }]
  if (hues.length > 1 || only.chroma < 0.01) return hues
  return [-24, 0, 24].map((turn) => ({
    hue: (only.hue + turn + 360) % 360,
    chroma: only.chroma * (turn === 0 ? 1 : 0.9),
  }))
}

export {
  getSweepDust,
  getSweepHues,
  getSweepPlan,
  isSweepEdge,
  SWEEP_BOX,
  SWEEP_EDGES,
  SWEEP_FRONT,
  SWEEP_LONGEST_HOLD,
  SWEEP_OWN_PRESS,
  type SweepEdge,
  type SweepPlan,
  type SweepPoint,
  type SweepSize,
  type SweepSpeck,
}
