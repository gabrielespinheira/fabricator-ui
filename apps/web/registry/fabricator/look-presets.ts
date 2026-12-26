// The named choices the settings offer, shared by the website's settings menu
// and the React Native example. No React here: both import it.

import {
  type ColorRole,
  ROLE_DEFAULTS,
  type RoleColor,
  roleMaxChroma,
} from "@/registry/fabricator/color-roles"
import type { DensityName } from "@/registry/fabricator/density"
import {
  NEUTRAL_TINT,
  normalizeTint,
  type SurfaceTint,
} from "@/registry/fabricator/surface-tint"

/** The look's corner sizes (registry/fabricator/radius.ts). */
export const RADIUS_OPTIONS = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
  { value: "xlarge", label: "Extra large" },
] as const

/** The foundations' motion speeds (registry/fabricator/motion.ts), slowest first, then Off. */
export const MOTION_OPTIONS = [
  { value: "smooth", label: "Smooth" },
  { value: "default", label: "Default" },
  { value: "snappy", label: "Snappy" },
  { value: "instant", label: "Instant" },
  { value: "off", label: "Off" },
] as const

/** The foundations' densities (registry/fabricator/density.ts), smallest first. */
export const DENSITY_OPTIONS: { value: DensityName; label: string }[] = [
  { value: "compact", label: "Compact" },
  { value: "default", label: "Default" },
  { value: "spacious", label: "Spacious" },
]

/** A surface: its tint, then the light and dark pages' lightness. */
function ground(
  value: string,
  label: string,
  hue: number,
  chroma: number,
  light: number,
  dark: number
) {
  return { value, label, tint: normalizeTint({ hue, chroma, light, dark }) }
}

/**
 * Named surfaces for the settings menu and the Colors page: the neutrals, then
 * the tints from cold to warm. They differ in how light the page is as much as
 * in hue, which is what makes two apps look unlike each other.
 */
export const SURFACE_PRESETS: {
  value: string
  label: string
  tint: SurfaceTint
}[] = [
  { value: "neutral", label: "Neutral", tint: NEUTRAL_TINT },
  ground("contrast", "Contrast", 0, 0, 1, 0),
  ground("graphite", "Graphite", 0, 0, 0.946, 0.269),
  ground("slate", "Slate", 258, 0.017, 0.975, 0.203),
  ground("dim", "Dim", 258, 0.022, 0.94, 0.281),
  ground("indigo", "Indigo", 280, 0.036, 0.957, 0.225),
  ground("ocean", "Ocean", 220, 0.045, 0.958, 0.24),
  ground("forest", "Forest", 155, 0.06, 0.95, 0.206),
  ground("sage", "Sage", 145, 0.028, 0.962, 0.235),
  ground("paper", "Paper", 98, 0.01, 0.982, 0.19),
  ground("sepia", "Sepia", 88, 0.075, 0.955, 0.255),
  ground("sand", "Sand", 70, 0.024, 0.965, 0.225),
  ground("rose", "Rose", 14, 0.036, 0.965, 0.229),
  ground("plum", "Plum", 320, 0.042, 0.955, 0.226),
]

export type RolePreset = { value: string; label: string; color: RoleColor }

/** A named colour, its chroma capped at what sRGB holds there. */
function tone(
  value: string,
  label: string,
  lightness: number,
  chroma: number,
  hue: number
): RolePreset {
  return {
    value,
    label,
    color: {
      hue,
      chroma: Math.min(roleMaxChroma(hue, lightness), chroma),
      lightness,
    },
  }
}

// Bright and mid tones cold to warm, as a heat map runs, then the deep and
// the quiet ones.
const TONES = [
  tone("violet", "Violet", 0.53, 0.24, 295),
  tone("lavender", "Lavender", 0.77, 0.11, 300),
  tone("blue", "Blue", 0.56, 0.23, 261),
  tone("sky", "Sky", 0.77, 0.13, 232),
  tone("teal", "Teal", 0.545, 0.092, 188),
  tone("mint", "Mint", 0.87, 0.12, 165),
  tone("green", "Green", 0.68, 0.19, 149),
  tone("lime", "Lime", 0.9, 0.21, 128),
  tone("yellow", "Yellow", 0.89, 0.18, 97),
  tone("amber", "Amber", 0.77, 0.165, 70),
  tone("orange", "Orange", 0.69, 0.2, 44),
  tone("coral", "Coral", 0.76, 0.13, 18),
  tone("red", "Red", 0.56, 0.22, 27),
  tone("pink", "Pink", 0.64, 0.24, 358),
  tone("navy", "Navy", 0.34, 0.11, 266),
  tone("forest", "Forest", 0.39, 0.086, 153),
  tone("burgundy", "Burgundy", 0.38, 0.13, 12),
  tone("brown", "Brown", 0.45, 0.085, 58),
  tone("sage", "Sage", 0.66, 0.055, 145),
  tone("steel", "Steel", 0.47, 0.05, 250),
]

/** Names a theme may still hold, for tones the settings no longer offer. */
export const LEGACY_ROLE_PRESETS = {
  indigo: { hue: 277, chroma: 0.22, lightness: 0.53 },
} as const satisfies Record<string, RoleColor>

/**
 * Named colours for each role. Primary and secondary start neutral and take
 * any hue; each status offers tones of its own family, its default among them.
 */
export const ROLE_PRESETS: Record<ColorRole, RolePreset[]> = {
  primary: [
    { value: "neutral", label: "Neutral", color: ROLE_DEFAULTS.primary },
    ...TONES,
  ],
  secondary: [
    { value: "neutral", label: "Neutral", color: ROLE_DEFAULTS.secondary },
    ...TONES,
  ],
  info: [
    tone("sky", "Sky", 0.7, 0.14, 236),
    { value: "blue", label: "Blue", color: ROLE_DEFAULTS.info },
    tone("indigo", "Indigo", 0.52, 0.22, 272),
  ],
  success: [
    tone("lime", "Lime", 0.8, 0.2, 130),
    { value: "green", label: "Green", color: ROLE_DEFAULTS.success },
    tone("emerald", "Emerald", 0.72, 0.15, 166),
  ],
  warning: [
    tone("orange", "Orange", 0.75, 0.175, 54),
    { value: "amber", label: "Amber", color: ROLE_DEFAULTS.warning },
    tone("yellow", "Yellow", 0.88, 0.175, 95),
  ],
  destructive: [
    tone("rose", "Rose", 0.57, 0.22, 14),
    { value: "red", label: "Red", color: ROLE_DEFAULTS.destructive },
    tone("orange", "Orange", 0.63, 0.2, 40),
  ],
}
