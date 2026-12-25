// Sweep's light, painted once per colour: a ring seen from above, with an uneven
// front, a pale core and colour pooled on either side. It is worked out by angle
// and distance, a table far smaller than the picture, and the picture is read
// from the table: here for a canvas, in Swift and Kotlin for React Native.

import type { PaletteHue } from "./palette-model"
import { SWEEP_FRONT, type SweepSize } from "./sweep-model"

type SweepLight = {
  /** Steps round the ring: the table's columns. */
  angles: number
  /** Steps from the middle to the edge of the square: the table's rows. */
  radii: number
  /** RGBA, not premultiplied. */
  data: Uint8Array
}

type Rgb = readonly [number, number, number]

const TURN = Math.PI * 2
// Colours change slowly round the ring; one step a degree has no visible seam.
const COLOR_STEPS = 360

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value))
}

function smooth(from: number, to: number, value: number) {
  const share = clamp((value - from) / (to - from))
  return share * share * (3 - 2 * share)
}

function mix(from: number, to: number, share: number) {
  return from + (to - from) * share
}

/** OKLCH to sRGB, 0 to 255. Out of gamut channels are clipped. */
function toRgb(lightness: number, chroma: number, hue: number): Rgb {
  const a = chroma * Math.cos((hue * Math.PI) / 180)
  const b = chroma * Math.sin((hue * Math.PI) / 180)
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const encode = (value: number) => {
    const linear = clamp(value)
    return (
      255 *
      (linear <= 0.0031308
        ? 12.92 * linear
        : 1.055 * linear ** (1 / 2.4) - 0.055)
    )
  }
  return [
    encode(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    encode(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    encode(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

/** The hue and chroma of an sRGB colour, 0 to 255 a channel. */
function getRgbHue(red: number, green: number, blue: number): PaletteHue {
  const decode = (value: number) =>
    value / 255 <= 0.04045
      ? value / 255 / 12.92
      : ((value / 255 + 0.055) / 1.055) ** 2.4
  const r = decode(red)
  const g = decode(green)
  const b = decode(blue)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const across = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const along = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const chroma = Math.hypot(across, along)
  // Below this it is rounding, and its angle means nothing.
  if (chroma < 0.004) return { hue: 0, chroma: 0 }
  return {
    hue: ((Math.atan2(along, across) / TURN) * 360 + 360) % 360,
    chroma,
  }
}

/** The colour at a place round the ring, from 0 to 1, easing between two. */
function getColorAt(colors: readonly Rgb[], place: number): Rgb {
  const position = (((place % 1) + 1) % 1) * colors.length
  const index = Math.floor(position)
  const from = colors[index % colors.length]
  const to = colors[(index + 1) % colors.length]
  if (!from || !to) return [0, 0, 0]
  const share = smooth(0, 1, position - index)
  return [
    mix(from[0], to[0], share),
    mix(from[1], to[1], share),
    mix(from[2], to[2], share),
  ]
}

/** How much of the screen the light takes. Gray reads brighter than a colour. */
function getStrength(hues: readonly PaletteHue[]) {
  return clamp(Math.max(0, ...hues.map(({ chroma }) => chroma)) / 0.1)
}

/**
 * The light's table. The glow is the same light without its core and turned
 * round, laid under the first so the two shimmer as they turn apart.
 */
function getSweepLight(
  hues: readonly PaletteHue[],
  { isDark, isGlow = false }: { isDark: boolean; isGlow?: boolean }
): SweepLight {
  const angles = isGlow ? 64 : 96
  const radii = isGlow ? 48 : 112
  const seed = isGlow ? 2.2 : 0
  const body = 0.62 + 0.38 * getStrength(hues)
  const shade = (lightness: number, chroma: number) =>
    hues.map(({ hue, chroma: own }) => toRgb(lightness, own * chroma, hue))
  const lead = shade(isDark ? 0.72 : 0.74, 1)
  const trail = shade(isDark ? 0.52 : 0.7, 1)
  const pale = shade(isDark ? 0.94 : 0.99, 0.2)
  const trailAlpha = isDark ? 0.84 : 0.62

  const ring = Array.from({ length: COLOR_STEPS }, (_, step) => {
    const angle = (step / COLOR_STEPS) * TURN
    // Twice round the colours, unevenly.
    const place =
      (step / COLOR_STEPS) * 2 + 0.1 * Math.sin(3 * angle + seed) + seed * 0.21
    return {
      lead: getColorAt(lead, place),
      trail: getColorAt(trail, place + 0.2),
      pale: getColorAt(pale, place),
    }
  })
  // How far out the front is at each angle, and how thick the light is there.
  const spokes = Array.from({ length: angles }, (_, step) => {
    const angle = (step / angles) * TURN
    const thickness =
      1 +
      0.35 * Math.sin(2 * angle - 0.6 + seed) +
      0.2 * Math.sin(3 * angle + 2 + seed)
    return {
      angle,
      front:
        SWEEP_FRONT *
        (1 +
          0.03 * Math.sin(2 * angle + 1.1 + seed) +
          0.026 * Math.sin(3 * angle - 0.7 + seed * 2) +
          0.011 * Math.sin(5 * angle + 2.1 - seed)),
      ahead: 0.17 * (0.8 + 0.3 * thickness),
      behind: 0.34 * (0.75 + 0.35 * thickness),
      core: 0.058 * thickness,
    }
  })

  const data = new Uint8Array(angles * radii * 4)
  // Thousands of cells, and React Native's engine compiles nothing on the way:
  // the loop makes no objects.
  for (let row = 0; row < radii; row++) {
    const radius = row / (radii - 1)
    // Nothing may reach the square's edge, or it would show.
    const reach = body * smooth(1, 0.82, radius)
    const circle = (radius - SWEEP_FRONT) / SWEEP_FRONT
    for (let column = 0; column < angles; column++) {
      const spoke = spokes[column]
      if (!spoke) continue
      const distance = (radius - spoke.front) / SWEEP_FRONT
      const falloff =
        distance > 0
          ? Math.exp(-((distance / spoke.ahead) ** 2)) * 0.92
          : Math.exp(-((-distance / spoke.behind) ** 1.35)) * trailAlpha
      const flow =
        0.88 + 0.12 * Math.sin(4 * spoke.angle + distance * 9 + seed * 3)
      const light = falloff * flow * reach
      // The new page is cut in a true circle, and the front is uneven. The pale
      // core fills what is between the two, so the cut never shows.
      const crest = distance + 0.03
      const beside = clamp(0, Math.min(crest, circle), Math.max(crest, circle))
      const core = isGlow ? 0 : Math.exp(-((beside / spoke.core) ** 2)) * 0.98
      // The colours turn with the distance, so they swirl in to the middle.
      const place =
        Math.round((column / angles + distance * 0.16) * COLOR_STEPS) %
        COLOR_STEPS
      const color = ring[place < 0 ? place + COLOR_STEPS : place]
      if (!color) continue
      const { lead, trail, pale } = color
      const side = smooth(-0.2, 0.06, distance)
      const index = (row * angles + column) * 4
      data[index] = 0.5 + mix(mix(trail[0], lead[0], side), pale[0], core)
      data[index + 1] = 0.5 + mix(mix(trail[1], lead[1], side), pale[1], core)
      data[index + 2] = 0.5 + mix(mix(trail[2], lead[2], side), pale[2], core)
      data[index + 3] = 0.5 + (light + (1 - light) * core) * 255
    }
  }
  return { angles, radii, data }
}

/** Calls back with each pixel's place in a square picture, -1 to 1 both ways. */
function forEachPixel(
  size: number,
  paint: (x: number, y: number, index: number) => void
) {
  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++)
      paint(
        ((column + 0.5) / size) * 2 - 1,
        ((row + 0.5) / size) * 2 - 1,
        (row * size + column) * 4
      )
}

/** The light as a square picture: RGBA, not premultiplied. */
function drawSweepLight({ angles, radii, data }: SweepLight, size: number) {
  const pixels = new Uint8ClampedArray(size * size * 4)
  forEachPixel(size, (x, y, index) => {
    const row = Math.hypot(x, y) * (radii - 1)
    const inner = Math.floor(row)
    if (inner >= radii - 1) return
    const column = ((Math.atan2(y, x) / TURN + 1) % 1) * angles
    const first = Math.floor(column) % angles
    const between = column - Math.floor(column)
    const above = inner * angles
    const next = (first + 1) % angles
    const a = (above + first) * 4
    const b = (above + next) * 4
    const c = a + angles * 4
    const d = b + angles * 4
    const outward = row - inner
    for (let channel = 0; channel < 4; channel++)
      pixels[index + channel] = mix(
        mix(data[a + channel] ?? 0, data[b + channel] ?? 0, between),
        mix(data[c + channel] ?? 0, data[d + channel] ?? 0, between),
        outward
      )
  })
  return pixels
}

/** The light left on the screen's edges, as a square picture of the screen. */
function drawSweepRim(
  { angles, radii, data }: SweepLight,
  hues: readonly PaletteHue[],
  { width, height }: SweepSize,
  size: number
) {
  const pixels = new Uint8ClampedArray(size * size * 4)
  const reach = Math.min(width, height) * 0.1
  const strength = 0.55 + 0.45 * getStrength(hues)
  // Just past the front, where the light's colours are at their fullest.
  const row = Math.round(0.64 * (radii - 1)) * angles
  forEachPixel(size, (x, y, index) => {
    const across = Math.exp((-(1 - Math.abs(x)) * width) / 2 / reach)
    const along = Math.exp((-(1 - Math.abs(y)) * height) / 2 / reach)
    const near = 1 - (1 - across) * (1 - along)
    const column = ((Math.atan2(y, x) / TURN + 1) % 1) * angles
    const first = Math.floor(column) % angles
    const from = (row + first) * 4
    const to = (row + ((first + 1) % angles)) * 4
    for (let channel = 0; channel < 3; channel++)
      pixels[index + channel] = mix(
        data[from + channel] ?? 0,
        data[to + channel] ?? 0,
        column - Math.floor(column)
      )
    pixels[index + 3] = 205 * near ** 1.6 * strength
  })
  return pixels
}

export {
  drawSweepLight,
  drawSweepRim,
  getRgbHue,
  getSweepLight,
  type SweepLight,
}
