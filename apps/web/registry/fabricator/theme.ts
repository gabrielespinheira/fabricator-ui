// One theme for every renderer: the look (look.ts) as a typed input, a text
// form, and what it puts on a page. A page carries a theme as a few `data-*`
// attributes and colour seeds; the stylesheet does the rest, so a package update
// reaches every app. Pure: no React, no DOM. Published as @fabricator-ui/theme.

import {
  COLOR_ROLES,
  type ColorRole,
  roleSeeds,
  roleVariables,
} from "@/registry/fabricator/color-roles"
import {
  DEFAULT_DENSITY,
  type DensityName,
} from "@/registry/fabricator/density"
import {
  DEFAULT_ICON_STYLE,
  type IconStyle,
} from "@/registry/fabricator/icon-style"
import { DEFAULT_LOADER, type LoaderName } from "@/registry/fabricator/loader"
import {
  DEFAULT_LOOK,
  type FabricatorLook,
  type LookMotion,
  type LookRadius,
  lookToSearchParams,
  parseLook,
} from "@/registry/fabricator/look"
import { DEFAULT_MOTION_SPEED } from "@/registry/fabricator/motion"
import { DEFAULT_RADIUS_SIZE } from "@/registry/fabricator/radius"
import {
  DEFAULT_SPINNER,
  type SpinnerName,
} from "@/registry/fabricator/spinner"
import {
  SURFACE_LIGHTNESS,
  surfaceVariables,
} from "@/registry/fabricator/surface-tint"
import { DEFAULT_TYPEFACE, type Typeface } from "@/registry/fabricator/typeface"

/** A resolved theme: every field set, colours as hue and chroma. */
export type Theme = FabricatorLook

/**
 * What a project writes in `fabricator.theme.ts`: the params of `/create` and
 * the CLI's flags, each optional. A colour is a preset name (`violet`, and
 * `slate` for the surface), a hex (`#7c3aed`), `oklch(55% 0.2 300)` or the
 * exact `<hue>_<chroma>_<lightness>`. A role's fill is that exact colour in
 * both themes; its label is white or black, whichever reads on it.
 */
export type ThemeInput = Partial<Record<ColorRole | "surface", string>> & {
  radius?: LookRadius
  motion?: LookMotion
  density?: DensityName
  loader?: LoaderName
  /** The pattern of every Spinner without a `variant`. */
  spinner?: SpinnerName
  /** The style of icons from `@fab-js/icons/themed`: outline, fill or duotone. */
  iconStyle?: IconStyle
  font?: Typeface
  /** The headings' face, when it isn't `font`'s. */
  fontHeading?: string
  /** @deprecated Use `radius`: `rounded` and `squircle` read as `medium`, `pill` as `xlarge`. */
  shape?: "rounded" | "squircle" | "pill"
}

export type ThemeParseResult =
  { success: true; theme: Theme } | { success: false; error: string }

/** The attributes a theme can set on a page, in the order they're written. */
export const THEME_ATTRIBUTES = [
  "data-radius",
  "data-density",
  "data-motion",
  "data-loader",
  "data-spinner",
  "data-icon-style",
  "data-font",
  "data-font-heading",
] as const
export type ThemeAttribute = (typeof THEME_ATTRIBUTES)[number]

type ThemeSeed = (typeof THEME_SEEDS)[number]

/** The colour seeds a theme can set, as custom properties. */
export const THEME_SEEDS = [
  "--surface-hue",
  "--surface-chroma",
  "--surface-light",
  "--surface-dark",
  ...COLOR_ROLES.flatMap((role) => [
    `--${role}-hue`,
    `--${role}-chroma`,
    `--${role}-lightness`,
  ]),
] as const

export const DEFAULT_THEME: Theme = DEFAULT_LOOK

function toSearchParams(input: ThemeInput) {
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(input)) {
    if (value !== undefined && value !== "") params.set(name, String(value))
  }
  return params
}

/**
 * A theme from its input, with the defaults filled in. Throws on a value the
 * look doesn't know, so a typo fails at startup rather than looking wrong.
 */
export function defineTheme(input: ThemeInput = {}): Theme {
  const result = parseLook(toSearchParams(input))
  if (!result.success) throw new Error(`Fabricator theme: ${result.error}`)
  return result.look
}

/**
 * A theme from text: `primary=violet,radius=large`, or a query string
 * (`?primary=violet&radius=large`). HTML's `data-look` and `?look=` use the first.
 */
export function parseTheme(text: string | URLSearchParams): ThemeParseResult {
  const params =
    typeof text === "string"
      ? new URLSearchParams(text.trim().replace(/^\?/, "").replaceAll(",", "&"))
      : text
  const result = parseLook(params)
  return result.success
    ? { success: true, theme: result.look }
    : { success: false, error: result.error }
}

/** The params that differ from the default theme, as `/create` writes them. */
export function themeToSearchParams(theme: Theme) {
  return lookToSearchParams(theme)
}

/** The comma form of `parseTheme`, holding only what differs from the default. */
export function themeToString(theme: Theme) {
  return [...themeToSearchParams(theme)]
    .map(([name, value]) => `${name}=${value}`)
    .join(",")
}

/** The input that defines `theme`: only what differs from the default. */
export function themeToInput(theme: Theme): ThemeInput {
  return Object.fromEntries(themeToSearchParams(theme))
}

/** `theme` with `patch` on top; a field the patch leaves out keeps its value. */
export function mergeTheme(theme: Theme, patch: ThemeInput): Theme {
  const result = parseLook(toSearchParams(patch), theme)
  if (!result.success) throw new Error(`Fabricator theme: ${result.error}`)
  return result.look
}

/**
 * The attributes for `<html>` (or any element), only where the theme differs
 * from what the stylesheet draws with none: Medium corners, default density and speed,
 * the skeleton loader, the Orbit spinner, outline icons and Inter. Server-render them
 * to avoid a flash.
 */
export function getThemeAttributes(
  theme: Theme
): Partial<Record<ThemeAttribute, string>> {
  const attributes: Partial<Record<ThemeAttribute, string>> = {}
  if (theme.radius !== DEFAULT_RADIUS_SIZE)
    attributes["data-radius"] = theme.radius
  if (theme.density !== DEFAULT_DENSITY)
    attributes["data-density"] = theme.density
  if (theme.motion !== DEFAULT_MOTION_SPEED)
    attributes["data-motion"] = theme.motion
  if (theme.loader !== DEFAULT_LOADER) attributes["data-loader"] = theme.loader
  if (theme.spinner !== DEFAULT_SPINNER)
    attributes["data-spinner"] = theme.spinner
  if (theme.iconStyle !== DEFAULT_ICON_STYLE)
    attributes["data-icon-style"] = theme.iconStyle
  if (theme.font !== DEFAULT_TYPEFACE) attributes["data-font"] = theme.font
  if (theme.fontHeading && theme.fontHeading !== theme.font)
    attributes["data-font-heading"] = theme.fontHeading
  return attributes
}

/**
 * The colour seeds that differ from the default, as custom properties for a
 * `style` attribute. The palette is linked to them, so a seed recolours every
 * token that role drives.
 */
export function getThemeStyle(
  theme: Theme
): Partial<Record<ThemeSeed, string>> {
  const style: Record<string, string> = {}
  const seeds = {
    ...surfaceVariables(theme.surface),
    ...roleSeeds(theme.colors),
  }
  for (const [name, value] of Object.entries(seeds)) style[`--${name}`] = value
  return style
}

/** A theme for part of a page, and what that part wears to draw it. */
export type ScopedTheme = {
  theme: Theme
  attributes: Partial<Record<ThemeAttribute, string>>
  style: Partial<Record<ThemeSeed, string>>
  /** Whether it sets a colour, so the tokens linked to the seeds are declared again. */
  isRecolored: boolean
}

/** Whether a theme is a whole one, from `defineTheme`, and not a patch. */
function isWholeTheme(theme: Theme | ThemeInput): theme is Theme {
  return "colors" in theme
}

/**
 * `patch` over `theme` for one part of a page. Only what the patch names is
 * written, and it is written even at its default, because the page around may
 * have changed it. A whole theme names every field.
 */
export function scopeTheme(
  theme: Theme,
  patch: Theme | ThemeInput
): ScopedTheme {
  const isWhole = isWholeTheme(patch)
  const scoped = isWhole ? patch : mergeTheme(theme, patch)
  const names = (field: keyof ThemeInput) =>
    isWhole || (patch[field] !== undefined && patch[field] !== "")

  const attributes: ScopedTheme["attributes"] = {}
  if (names("radius") || names("shape"))
    attributes["data-radius"] = scoped.radius
  if (names("density")) attributes["data-density"] = scoped.density
  if (names("motion")) attributes["data-motion"] = scoped.motion
  if (names("loader")) attributes["data-loader"] = scoped.loader
  if (names("spinner")) attributes["data-spinner"] = scoped.spinner
  if (names("iconStyle")) attributes["data-icon-style"] = scoped.iconStyle
  if (names("font")) attributes["data-font"] = scoped.font
  // A font sets its headings too, so a heading face of its own follows it.
  if (scoped.fontHeading && (names("font") || names("fontHeading")))
    attributes["data-font-heading"] = scoped.fontHeading

  const { surface } = scoped
  const seeds: Record<string, string> = names("surface")
    ? {
        "surface-hue": String(surface.hue),
        "surface-chroma": String(surface.chroma),
        "surface-light": String(surface.light ?? SURFACE_LIGHTNESS.light),
        "surface-dark": String(surface.dark ?? SURFACE_LIGHTNESS.dark),
      }
    : {}
  const roles = roleVariables(scoped.colors)
  for (const role of COLOR_ROLES) {
    if (!names(role)) continue
    for (const part of ["hue", "chroma", "lightness"])
      seeds[`${role}-${part}`] = roles[`${role}-${part}`]!
  }
  return {
    theme: scoped,
    attributes,
    style: Object.fromEntries(
      Object.entries(seeds).map(([name, value]) => [`--${name}`, value])
    ),
    isRecolored: Object.keys(seeds).length > 0,
  }
}
