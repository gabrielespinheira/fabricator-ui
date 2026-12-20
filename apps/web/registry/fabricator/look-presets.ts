// The named choices the settings offer, shared by the website's settings menu
// and the React Native example. No React here: both import it.

import {
  ROLE_DEFAULTS,
  roleMaxChroma,
  type ColorRole,
  type RoleColor,
} from "@/registry/fabricator/color-roles"
import type { DensityName } from "@/registry/fabricator/density"
import {
  NEUTRAL_TINT,
  type SurfaceTint,
} from "@/registry/fabricator/surface-tint"

/** The look's shapes (registry/fabricator/radius.ts). */
export const RADIUS_OPTIONS = [
  { value: "rounded", label: "Rounded" },
  { value: "squircle", label: "Squircle" },
  { value: "pill", label: "Pill" },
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

/**
 * Named surface tints for the settings menu and the Colors page: neutral,
 * then cold to warm, as the primary tones run.
 */
export const SURFACE_PRESETS: {
  value: string
  label: string
  tint: SurfaceTint
}[] = [
  { value: "neutral", label: "Neutral", tint: NEUTRAL_TINT },
  { value: "indigo", label: "Indigo", tint: { hue: 272, chroma: 0.04 } },
  { value: "slate", label: "Slate", tint: { hue: 260, chroma: 0.02 } },
  { value: "ocean", label: "Ocean", tint: { hue: 220, chroma: 0.035 } },
  { value: "sage", label: "Sage", tint: { hue: 145, chroma: 0.022 } },
  { value: "sand", label: "Sand", tint: { hue: 75, chroma: 0.018 } },
  { value: "rose", label: "Rose", tint: { hue: 15, chroma: 0.03 } },
  { value: "plum", label: "Plum", tint: { hue: 325, chroma: 0.035 } },
]

export type RolePreset = { value: string; label: string; color: RoleColor }

/** A named hue at a strong but calm chroma: its maximum, up to 0.22. */
function tone(value: string, label: string, hue: number): RolePreset {
  return {
    value,
    label,
    color: { hue, chroma: Math.min(roleMaxChroma(hue), 0.22) },
  }
}

// Cold to warm, as a heat map runs: down the wheel from violet, through
// blue, green and amber, to red and pink.
const WHEEL = [
  tone("violet", "Violet", 300),
  tone("indigo", "Indigo", 277),
  tone("blue", "Blue", 260),
  tone("teal", "Teal", 190),
  tone("green", "Green", 150),
  tone("amber", "Amber", 75),
  tone("orange", "Orange", 45),
  tone("red", "Red", 25),
  tone("pink", "Pink", 350),
]

/**
 * Named colours for each role. Primary and secondary start neutral and take
 * any hue; each status offers tones of its own family, its default among them.
 */
export const ROLE_PRESETS: Record<ColorRole, RolePreset[]> = {
  primary: [
    { value: "neutral", label: "Neutral", color: ROLE_DEFAULTS.primary },
    ...WHEEL,
  ],
  secondary: [
    { value: "neutral", label: "Neutral", color: ROLE_DEFAULTS.secondary },
    ...WHEEL,
  ],
  info: [
    tone("sky", "Sky", 232),
    { value: "blue", label: "Blue", color: ROLE_DEFAULTS.info },
    tone("indigo", "Indigo", 272),
  ],
  success: [
    tone("lime", "Lime", 132),
    { value: "green", label: "Green", color: ROLE_DEFAULTS.success },
    tone("emerald", "Emerald", 165),
  ],
  warning: [
    tone("orange", "Orange", 52),
    { value: "amber", label: "Amber", color: ROLE_DEFAULTS.warning },
    tone("yellow", "Yellow", 92),
  ],
  destructive: [
    tone("rose", "Rose", 14),
    { value: "red", label: "Red", color: ROLE_DEFAULTS.destructive },
    tone("orange", "Orange", 42),
  ],
}
