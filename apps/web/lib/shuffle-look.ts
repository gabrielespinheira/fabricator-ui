import {
  DEFAULT_SITE_SETTINGS,
  ICON_LIBRARIES,
  ICON_STYLE_OPTIONS,
  MOTION_SPEEDS,
  RADIUS_OPTIONS,
  ROLE_PRESETS,
  type SiteSettings,
  SURFACE_PRESETS,
} from "@/lib/site-settings"
import {
  normalizeRoleColor,
  sameRoleColor,
} from "@/registry/fabricator/color-roles"
import { SPINNERS } from "@/registry/fabricator/shared/lib/spinner-model"
import { normalizeTint, sameTint } from "@/registry/fabricator/surface-tint"
import { TYPEFACE_OPTIONS } from "@/registry/fabricator/typeface"

type Mode = "light" | "dark"

// Off is for people who want no movement, so a shuffle never deals it.
const SPEEDS = MOTION_SPEEDS.filter(({ value }) => value !== "off")

const OTHER_PACKS = ICON_LIBRARIES.filter(({ value }) => value !== "fabricator")

/**
 * A new look from the options the look bar offers. A setting with three or
 * more options always changes; one with two (theme, loader, sound) flips a
 * coin, or every shuffle would swing between the same two. Density stays, and
 * so do the colour roles the bar doesn't show.
 *
 * Fabricator Icons stay too, in another style. Only someone who picked another
 * pack gets a new one, dealt from the others: landing on Fabricator would end
 * the shuffling.
 */
export function shuffleLook(
  settings: SiteSettings,
  mode: Mode,
  {
    random = Math.random,
  }: {
    random?: () => number
  } = {}
): { settings: Partial<SiteSettings>; mode: Mode } {
  function pick<T>(options: readonly T[], fallback: T) {
    return options[Math.floor(random() * options.length)] ?? fallback
  }
  function pickOther<T>(options: readonly { value: T }[], current: T) {
    const others = options.filter(({ value }) => value !== current)
    return pick(others, { value: current }).value
  }

  const primary = pick(
    ROLE_PRESETS.primary
      .map(({ color }) => normalizeRoleColor("primary", color))
      .filter((color) => !sameRoleColor(color, settings.colors.primary)),
    DEFAULT_SITE_SETTINGS.colors.primary
  )
  const surface = pick(
    SURFACE_PRESETS.map(({ tint }) => normalizeTint(tint)).filter(
      (tint) => !sameTint(tint, settings.surface)
    ),
    DEFAULT_SITE_SETTINGS.surface
  )

  const icons: Partial<SiteSettings> =
    settings.iconLibrary === "fabricator"
      ? { iconStyle: pickOther(ICON_STYLE_OPTIONS, settings.iconStyle) }
      : { iconLibrary: pickOther(OTHER_PACKS, settings.iconLibrary) }

  return {
    settings: {
      colors: { ...settings.colors, primary },
      surface,
      radius: pickOther(RADIUS_OPTIONS, settings.radius),
      font: pickOther(TYPEFACE_OPTIONS, settings.font),
      motion: pickOther(SPEEDS, settings.motion),
      loader: random() < 0.5 ? "skeleton" : "blueprint",
      sound: random() < 0.5,
      spinner: pickOther(SPINNERS, settings.spinner),
      ...icons,
    },
    mode: random() < 0.5 ? "light" : "dark",
  }
}
