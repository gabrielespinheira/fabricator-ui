// One theme for every renderer: the look (look.ts) as a typed input, a text
// form, and what it puts on a page. A page carries a theme as a few `data-*`
// attributes and colour seeds; the stylesheet does the rest, so a package update
// reaches every app. Pure: no React, no DOM. Published as @fabricator-ui/theme.

import {
  COLOR_ROLES,
  ROLE_DEFAULTS,
  sameRoleColor,
  type ColorRole,
} from "@/registry/fabricator/color-roles"
import {
  DEFAULT_DENSITY,
  type DensityName,
} from "@/registry/fabricator/density"
import { DEFAULT_LOADER, type LoaderName } from "@/registry/fabricator/loader"
import {
  DEFAULT_LOOK,
  lookToSearchParams,
  parseLook,
  type FabricatorLook,
  type LookMotion,
  type LookShape,
} from "@/registry/fabricator/look"
import { DEFAULT_MOTION_SPEED } from "@/registry/fabricator/motion"
import { DEFAULT_RADIUS_SHAPE } from "@/registry/fabricator/radius"
import { isNeutralTint } from "@/registry/fabricator/surface-tint"
import { DEFAULT_TYPEFACE, type Typeface } from "@/registry/fabricator/typeface"

/** A resolved theme: every field set, colours as hue and chroma. */
export type Theme = FabricatorLook

/**
 * What a project writes in `fabricator.theme.ts`: the params of `/create` and
 * the CLI's flags, each optional. A colour is a preset name (`violet`, and
 * `slate` for the surface), a hex (`#7c3aed`), `oklch(55% 0.2 300)` or the
 * exact `<hue>_<chroma>`. The theme keeps its hue and strength and sets the
 * lightness, so text on it stays readable.
 */
export type ThemeInput = Partial<Record<ColorRole | "surface", string>> & {
  shape?: LookShape
  motion?: LookMotion
  density?: DensityName
  loader?: LoaderName
  font?: Typeface
  /** The headings' face, when it isn't `font`'s. */
  fontHeading?: string
}

export type ThemeParseResult =
  | { success: true; theme: Theme }
  | { success: false; error: string }

/** The attributes a theme can set on a page, in the order they're written. */
export const THEME_ATTRIBUTES = [
  "data-shape",
  "data-density",
  "data-motion",
  "data-loader",
  "data-font",
  "data-font-heading",
] as const
export type ThemeAttribute = (typeof THEME_ATTRIBUTES)[number]

/** The colour seeds a theme can set, as custom properties. */
export const THEME_SEEDS = [
  "--surface-hue",
  "--surface-chroma",
  ...COLOR_ROLES.flatMap((role) => [`--${role}-hue`, `--${role}-chroma`]),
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
 * A theme from text: `primary=violet,shape=pill`, or a query string
 * (`?primary=violet&shape=pill`). HTML's `data-look` and `?look=` use the first.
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
  return Object.fromEntries(themeToSearchParams(theme)) as ThemeInput
}

/** `theme` with `patch` on top; a field the patch leaves out keeps its value. */
export function mergeTheme(theme: Theme, patch: ThemeInput): Theme {
  const result = parseLook(toSearchParams(patch), theme)
  if (!result.success) throw new Error(`Fabricator theme: ${result.error}`)
  return result.look
}

/**
 * The attributes for `<html>` (or any element), only where the theme differs
 * from what the stylesheet draws with none: Rounded, default density and speed,
 * the skeleton loader and Inter. Server-render them to avoid a flash.
 */
export function getThemeAttributes(
  theme: Theme
): Partial<Record<ThemeAttribute, string>> {
  const attributes: Partial<Record<ThemeAttribute, string>> = {}
  if (theme.radius !== DEFAULT_RADIUS_SHAPE)
    attributes["data-shape"] = theme.radius
  if (theme.density !== DEFAULT_DENSITY)
    attributes["data-density"] = theme.density
  if (theme.motion !== DEFAULT_MOTION_SPEED)
    attributes["data-motion"] = theme.motion
  if (theme.loader !== DEFAULT_LOADER) attributes["data-loader"] = theme.loader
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
): Partial<Record<(typeof THEME_SEEDS)[number], string>> {
  const style: Record<string, string> = {}
  if (!isNeutralTint(theme.surface)) {
    style["--surface-hue"] = String(theme.surface.hue)
    style["--surface-chroma"] = String(theme.surface.chroma)
  }
  for (const role of COLOR_ROLES) {
    const color = theme.colors[role]
    if (sameRoleColor(color, ROLE_DEFAULTS[role])) continue
    style[`--${role}-hue`] = String(color.hue)
    style[`--${role}-chroma`] = String(color.chroma)
  }
  return style
}
