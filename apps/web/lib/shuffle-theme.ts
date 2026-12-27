import {
  normalizeRoleColor,
  sameRoleColor,
} from "@/registry/fabricator/color-roles"
import { ICON_STYLES } from "@/registry/fabricator/icon-style"
import type { FabricatorLook } from "@/registry/fabricator/look"
import {
  MOTION_OPTIONS,
  RADIUS_OPTIONS,
  ROLE_PRESETS,
  SURFACE_PRESETS,
} from "@/registry/fabricator/look-presets"
import { SPINNERS } from "@/registry/fabricator/shared/lib/spinner-model"
import { normalizeTint, sameTint } from "@/registry/fabricator/surface-tint"
import { TYPEFACE_OPTIONS } from "@/registry/fabricator/typeface"

// Both look bars deal from the same choices. Leave density and the other
// colour roles alone, and never turn motion off in a shuffle.
const SPEEDS = MOTION_OPTIONS.filter(({ value }) => value !== "off")

export function shuffleTheme(
  look: FabricatorLook,
  random = Math.random,
  fonts = TYPEFACE_OPTIONS
) {
  function pick<T>(options: readonly T[], fallback: T) {
    return options[Math.floor(random() * options.length)] ?? fallback
  }
  function other<T>(options: readonly T[], current: T) {
    return pick(
      options.filter((option) => option !== current),
      current
    )
  }

  const primary = pick(
    ROLE_PRESETS.primary
      .map(({ color }) => normalizeRoleColor("primary", color))
      .filter((color) => !sameRoleColor(color, look.colors.primary)),
    look.colors.primary
  )
  const surface = pick(
    SURFACE_PRESETS.map(({ tint }) => normalizeTint(tint)).filter(
      (tint) => !sameTint(tint, look.surface)
    ),
    look.surface
  )

  return {
    colors: { ...look.colors, primary },
    surface,
    iconStyle: other(ICON_STYLES, look.iconStyle),
    radius: other(
      RADIUS_OPTIONS.map(({ value }) => value),
      look.radius
    ),
    font: other(
      fonts.map(({ value }) => value),
      look.font
    ),
    motion: other(
      SPEEDS.map(({ value }) => value),
      look.motion
    ),
    loader: random() < 0.5 ? "skeleton" : "blueprint",
    sound: random() < 0.5,
    spinner: other(
      SPINNERS.map(({ value }) => value),
      look.spinner
    ),
    mode: random() < 0.5 ? "light" : "dark",
  } as const
}
