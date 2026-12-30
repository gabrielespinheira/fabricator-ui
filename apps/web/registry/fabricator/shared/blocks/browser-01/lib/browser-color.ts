import {
  formatHex,
  oklchToRgb,
  parseColor,
  rgbToOklch,
} from "@/registry/bases/__base__/lib/color-model"

// A space's colour is any colour a person picks. The window takes its hue and
// as much of its strength as text on it can stand, at a lightness of its own
// in each mode, so names stay readable on yellow as on navy.

export type SpaceShades = {
  /** The window behind the pages. */
  frame: string
  /** Quiet text and icons on it. */
  muted: string
}

const toHex = (lightness: number, chroma: number, hue: number) =>
  formatHex({ ...oklchToRgb(lightness, chroma, hue), a: 1 })

export function getSpaceShades(color: string): {
  light: SpaceShades
  dark: SpaceShades
} {
  const { r, g, b } = parseColor(color) ?? { r: 128, g: 128, b: 128 }
  const { C, H } = rgbToOklch(r, g, b)
  return {
    light: {
      frame: toHex(0.88, Math.min(C, 0.07), H),
      muted: toHex(0.42, Math.min(C, 0.06), H),
    },
    dark: {
      frame: toHex(0.29, Math.min(C, 0.06), H),
      muted: toHex(0.8, Math.min(C, 0.05), H),
    },
  }
}

/** Colours to start a space from. */
export const SPACE_COLORS = [
  { label: "Indigo", color: "#6272f5" },
  { label: "Sky", color: "#2ea6e0" },
  { label: "Mint", color: "#22a887" },
  { label: "Leaf", color: "#7cab33" },
  { label: "Amber", color: "#e5a01f" },
  { label: "Coral", color: "#f26d4f" },
  { label: "Rose", color: "#e5568d" },
  { label: "Plum", color: "#a45bd6" },
]
