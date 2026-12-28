// Shades of the colour a node was given: the paper of a note, the tint inside a
// shape and a highlighter's ink. The website's style map says the same in CSS;
// the exports and React Native take them from here, as values.

import { formatHex, oklchToRgb, parseColor, rgbToOklch } from "./color-model"

type CanvasScheme = "light" | "dark"

/** How much of a colour a shape's fill takes over the surface. */
const SHAPE_TINTS: Record<CanvasScheme, number> = { light: 0.1, dark: 0.16 }

type Shade = { lightness: number; chroma: number; most?: number }

/**
 * A colour's hue at another lightness: the paper of a note, and the ink of a
 * highlighter. The style map's `oklch(from …)` rules say the same.
 */
const CANVAS_SHADES: Record<"paper" | "marker", Record<CanvasScheme, Shade>> = {
  paper: {
    light: { lightness: 0.94, chroma: 0.42 },
    dark: { lightness: 0.36, chroma: 0.5 },
  },
  marker: {
    light: { lightness: 0.86, chroma: 1.5, most: 0.14 },
    dark: { lightness: 0.6, chroma: 1.5, most: 0.12 },
  },
}

const TEXT_SHADE: Shade = { lightness: 0.48, chroma: 1 }

function getShade(color: string, shade: Shade) {
  const rgba = parseColor(color)
  if (!rgba) return color
  const { C, H } = rgbToOklch(rgba.r, rgba.g, rgba.b)
  const { lightness, chroma, most = 1 } = shade
  const strength = Math.min(C * chroma, most)
  return formatHex({ ...oklchToRgb(lightness, strength, H), a: 1 })
}

/**
 * Words in a colour, straight on the canvas or a card. The colours are made
 * for fills and lines: in light mode most are too pale to read as text.
 */
function getTextShade(color: string, scheme: CanvasScheme) {
  return scheme === "light" ? getShade(color, TEXT_SHADE) : color
}

/** Hex, which every program that opens an SVG reads. */
function toHex(color: string, fallback: string) {
  const rgba = parseColor(color)
  return rgba ? formatHex(rgba) : fallback
}

/** `share` of one colour over another, mixed the way CSS mixes in OKLab. */
function mixColors(color: string, over: string, share: number) {
  const a = parseColor(color)
  const b = parseColor(over)
  if (!a || !b) return over
  const toLab = ({ r, g, b: blue }: { r: number; g: number; b: number }) => {
    const { L, C, H } = rgbToOklch(r, g, blue)
    const angle = (H * Math.PI) / 180
    return { l: L, a: C * Math.cos(angle), b: C * Math.sin(angle) }
  }
  const from = toLab(a)
  const to = toLab(b)
  const at = (x: number, y: number) => x * share + y * (1 - share)
  const mixed = {
    l: at(from.l, to.l),
    a: at(from.a, to.a),
    b: at(from.b, to.b),
  }
  return formatHex({
    ...oklchToRgb(
      mixed.l,
      Math.hypot(mixed.a, mixed.b),
      (Math.atan2(mixed.b, mixed.a) * 180) / Math.PI
    ),
    a: 1,
  })
}

export {
  CANVAS_SHADES,
  getShade,
  getTextShade,
  mixColors,
  SHAPE_TINTS,
  toHex,
  type CanvasScheme,
}
