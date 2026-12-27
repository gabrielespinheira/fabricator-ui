// A project's look: the Make it yours settings that install with it.
//
// The setup page (/create) writes them into the CLI's flags and the init URL,
// and /init turns them into the payload's cssVars. A colour is a preset name
// (`primary=violet`, `surface=slate`; each role has its own, LOOK_COLOR_NAMES),
// a hex (`#7c3aed`, or `7c3aed` in a URL), `oklch(55% 0.2 300)`, or the exact
// `<hue>_<chroma>_<lightness>`. A role's fill is the colour itself and a preset
// is written as its name, any other colour as a hex. A surface keeps a colour's
// hue and strength; its exact form is `<hue>_<chroma>_<light>_<dark>`, with the
// lightness of the two pages. The rest: `radius=small|large|xlarge`,
// `motion=<speed>`, `density=<compact|spacious>`, `loader=blueprint`,
// `spinner=<pattern>`, `iconStyle=<fill|duotone>` for Fabricator Icons,
// `font=<geist|sf-pro|noto-sans>` and, for headings in another face, `fontHeading=<typeface>`. Only values that differ from the defaults are
// written. `font` and `fontHeading` are also the shadcn params that install
// the fonts (withInstallFont).

import {
  COLOR_ROLES,
  type ColorRole,
  normalizeRoleColor,
  ROLE_DEFAULTS,
  ROLE_PALETTE_LINKS,
  type RoleColor,
  roleSeeds,
  roleToHex,
  sameRoleColor,
} from "@/registry/fabricator/color-roles"
import {
  DEFAULT_DENSITY,
  DENSITIES,
  DENSITY_NAMES,
  type DensityName,
  toDensityVars,
} from "@/registry/fabricator/density"
import { SURFACE_PALETTE_LINKS } from "@/registry/fabricator/foundation-tokens"
import {
  DEFAULT_ICON_STYLE,
  getIconStyleVars,
  ICON_STYLES,
  type IconStyle,
} from "@/registry/fabricator/icon-style"
import {
  DEFAULT_LOADER,
  LOADER_NAMES,
  type LoaderName,
  LOADERS,
} from "@/registry/fabricator/loader"
import {
  LEGACY_ROLE_PRESETS,
  ROLE_PRESETS,
  SURFACE_PRESETS,
} from "@/registry/fabricator/look-presets"
import {
  DEFAULT_MOTION_SPEED,
  MOTION_SPEED_NAMES,
  MOTION_SPEEDS,
  toMotionVars,
} from "@/registry/fabricator/motion"
import {
  DEFAULT_RADIUS_SIZE,
  RADIUS_SIZES,
  type RadiusSize,
  ROOT_RADIUS,
  toChangedRadiusVars,
  toRadiusSize,
} from "@/registry/fabricator/radius"
import {
  DEFAULT_SPINNER,
  SPINNER_NAMES,
  type SpinnerName,
} from "@/registry/fabricator/spinner"
import {
  hexToOklch,
  isNeutralTint,
  NEUTRAL_TINT,
  normalizeTint,
  sameTint,
  SURFACE_LIGHTNESS,
  type SurfaceTint,
  surfaceVariables,
} from "@/registry/fabricator/surface-tint"
import {
  DEFAULT_TYPEFACE,
  isTypeface,
  type Typeface,
  typefaceCssVars,
} from "@/registry/fabricator/typeface"

export type LookRadius = RadiusSize

export const LOOK_MOTIONS = [...MOTION_SPEED_NAMES, "off"] as const
export type LookMotion = (typeof LOOK_MOTIONS)[number]

export type FabricatorLook = {
  surface: SurfaceTint
  colors: Record<ColorRole, RoleColor>
  radius: LookRadius
  motion: LookMotion
  density: DensityName
  loader: LoaderName
  /** The pattern of every Spinner without a `variant`. */
  spinner: SpinnerName
  /** The style of Fabricator's icons: outline, fill or duotone. */
  iconStyle: IconStyle
  font: Typeface
  /** The headings' face, when it isn't `font`'s: a typeface or a shadcn font. */
  fontHeading?: string
}

/** What a new project starts with, and what the compiled styles draw. */
export const DEFAULT_LOOK: FabricatorLook = {
  surface: NEUTRAL_TINT,
  colors: ROLE_DEFAULTS,
  radius: DEFAULT_RADIUS_SIZE,
  motion: DEFAULT_MOTION_SPEED,
  density: DEFAULT_DENSITY,
  loader: DEFAULT_LOADER,
  spinner: DEFAULT_SPINNER,
  iconStyle: DEFAULT_ICON_STYLE,
  font: DEFAULT_TYPEFACE,
}

/** Every param the look reads and writes. */
export const LOOK_PARAM_NAMES = [
  "surface",
  ...COLOR_ROLES,
  "radius",
  "motion",
  "density",
  "loader",
  "spinner",
  "iconStyle",
  "font",
  "fontHeading",
] as const

// The roles whose shadcn tokens (primary, secondary, destructive) the
// Fabricator palette writes as literals; changing one relinks them.
const PALETTE_ROLES: ColorRole[] = ["primary", "secondary", "destructive"]

type ColorKey = ColorRole | "surface"
type LookColor = RoleColor & SurfaceTint

/** The names each colour takes, as the settings and the Colors page show them. */
export const LOOK_COLOR_NAMES: Record<
  ColorKey,
  { name: string; color: LookColor }[]
> = {
  surface: SURFACE_PRESETS.map(({ value, tint }) => ({
    name: value,
    color: tint,
  })),
  ...(Object.fromEntries(
    COLOR_ROLES.map((role) => [
      role,
      ROLE_PRESETS[role].map(({ value, color }) => ({ name: value, color })),
    ])
  ) as Record<ColorRole, { name: string; color: LookColor }[]>),
}

const EXACT_PATTERN =
  /^(\d+(?:\.\d+)?)_(\d*\.?\d+)(?:_(\d*\.?\d+))?(?:_(\d*\.?\d+))?$/
const OKLCH_PATTERN =
  /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)(%?)\s+([\d.]+)(?:deg)?\s*(?:\/\s*[\d.]+%?\s*)?\)$/i

function normalizeColor(key: ColorKey, color: LookColor): LookColor {
  const normalized =
    key === "surface" ? normalizeTint(color) : normalizeRoleColor(key, color)
  // A grey has no hue to keep.
  return normalized.chroma === 0 ? { ...normalized, hue: 0 } : normalized
}

function sameColor(key: ColorKey, a: LookColor, b: LookColor) {
  return key === "surface" ? sameTint(a, b) : sameRoleColor(a, b)
}

function writeColor(key: ColorKey, color: LookColor) {
  const named = LOOK_COLOR_NAMES[key].find((option) =>
    sameColor(key, option.color, color)
  )
  if (named) return named.name
  if (key !== "surface") return roleToHex(color)
  // A page is never the colour of a hex, so a surface writes its numbers.
  const { hue, chroma, light, dark } = color
  return light === undefined && dark === undefined
    ? `${hue}_${chroma}`
    : [
        hue,
        chroma,
        light ?? SURFACE_LIGHTNESS.light,
        dark ?? SURFACE_LIGHTNESS.dark,
      ].join("_")
}

function readColor(key: ColorKey, rawValue: string): LookColor | undefined {
  const value = rawValue.trim().toLowerCase()
  const named = LOOK_COLOR_NAMES[key].find((option) => option.name === value)
  if (named) return named.color
  if (key !== "surface" && value in LEGACY_ROLE_PRESETS) {
    return normalizeColor(
      key,
      LEGACY_ROLE_PRESETS[value as keyof typeof LEGACY_ROLE_PRESETS]
    )
  }
  const exact = EXACT_PATTERN.exec(value)
  if (exact)
    return normalizeColor(key, {
      hue: Number(exact[1]),
      chroma: Number(exact[2]),
      ...(key === "surface"
        ? exact[4] && { light: Number(exact[3]), dark: Number(exact[4]) }
        : exact[3] && { lightness: Number(exact[3]) }),
    })
  const oklch = OKLCH_PATTERN.exec(value)
  if (oklch) {
    const lightness = Number(oklch[1]) * (oklch[2] ? 0.01 : 1)
    const chroma = Number(oklch[3]) * (oklch[4] ? 0.004 : 1)
    return normalizeColor(key, { hue: Number(oklch[5]), chroma, lightness })
  }
  const hex = hexToOklch(value)
  if (hex) {
    return normalizeColor(key, { hue: hex.h, chroma: hex.c, lightness: hex.l })
  }
  return undefined
}

function colorHint(key: ColorKey) {
  const names = LOOK_COLOR_NAMES[key].map(({ name }) => name).join(", ")
  return `Use ${names}, or a hex like #7c3aed.`
}

function isOneOf<T extends string>(
  values: readonly T[],
  value: string
): value is T {
  return values.some((candidate) => candidate === value)
}

export function lookToSearchParams(look: FabricatorLook) {
  const params = new URLSearchParams()
  if (!sameTint(look.surface, NEUTRAL_TINT)) {
    params.set("surface", writeColor("surface", look.surface))
  }
  for (const role of COLOR_ROLES) {
    if (!sameRoleColor(look.colors[role], ROLE_DEFAULTS[role])) {
      params.set(role, writeColor(role, look.colors[role]))
    }
  }
  if (look.radius !== DEFAULT_LOOK.radius) params.set("radius", look.radius)
  if (look.motion !== DEFAULT_LOOK.motion) params.set("motion", look.motion)
  if (look.density !== DEFAULT_LOOK.density) {
    params.set("density", look.density)
  }
  if (look.loader !== DEFAULT_LOOK.loader) params.set("loader", look.loader)
  if (look.spinner !== DEFAULT_LOOK.spinner) {
    params.set("spinner", look.spinner)
  }
  if (look.iconStyle !== DEFAULT_LOOK.iconStyle) {
    params.set("iconStyle", look.iconStyle)
  }
  if (look.font !== DEFAULT_LOOK.font) params.set("font", look.font)
  if (look.fontHeading && look.fontHeading !== look.font) {
    params.set("fontHeading", look.fontHeading)
  }
  return params
}

type ParseResult =
  { success: true; look: FabricatorLook } | { success: false; error: string }

/**
 * A look from its params. Params it leaves out keep `base`'s value, the
 * defaults unless given, so a patch merges without a round trip through text.
 */
export function parseLook(
  searchParams: URLSearchParams,
  base: FabricatorLook = DEFAULT_LOOK
): ParseResult {
  let surface = base.surface
  const surfaceParam = searchParams.get("surface")
  if (surfaceParam !== null) {
    const color = readColor("surface", surfaceParam)
    if (!color) {
      return {
        success: false,
        error: `Invalid "surface": ${surfaceParam}. ${colorHint("surface")}`,
      }
    }
    surface = color
  }

  const colors = { ...base.colors }
  for (const role of COLOR_ROLES) {
    const roleParam = searchParams.get(role)
    if (roleParam === null) continue
    const color = readColor(role, roleParam)
    if (!color) {
      return {
        success: false,
        error: `Invalid "${role}": ${roleParam}. ${colorHint(role)}`,
      }
    }
    colors[role] = color
  }

  // shadcn has a `radius` param too: /init fills in its "default", which asks
  // for nothing. `shape` is the param's name before 0.14.
  const ownRadius = searchParams.get("radius")
  const radiusParam =
    (ownRadius === "default" ? null : ownRadius) ??
    searchParams.get("shape") ??
    base.radius
  const radius = toRadiusSize(radiusParam)
  if (!radius) {
    return {
      success: false,
      error: `Invalid "radius": ${radiusParam}. Use one of: ${RADIUS_SIZES.join(", ")}.`,
    }
  }

  const motion = searchParams.get("motion") ?? base.motion
  if (!isOneOf(LOOK_MOTIONS, motion)) {
    return {
      success: false,
      error: `Invalid "motion": ${motion}. Use one of: ${LOOK_MOTIONS.join(", ")}.`,
    }
  }

  const density = searchParams.get("density") ?? base.density
  if (!isOneOf(DENSITY_NAMES, density)) {
    return {
      success: false,
      error: `Invalid "density": ${density}. Use one of: ${DENSITY_NAMES.join(", ")}.`,
    }
  }

  const loader = searchParams.get("loader") ?? base.loader
  if (!isOneOf(LOADER_NAMES, loader)) {
    return {
      success: false,
      error: `Invalid "loader": ${loader}. Use one of: ${LOADER_NAMES.join(", ")}.`,
    }
  }

  const spinner = searchParams.get("spinner") ?? base.spinner
  if (!isOneOf(SPINNER_NAMES, spinner)) {
    return {
      success: false,
      error: `Invalid "spinner": ${spinner}. Use one of: ${SPINNER_NAMES.join(", ")}.`,
    }
  }

  const iconStyle = searchParams.get("iconStyle") ?? base.iconStyle
  if (!isOneOf(ICON_STYLES, iconStyle)) {
    return {
      success: false,
      error: `Invalid "iconStyle": ${iconStyle}. Use one of: ${ICON_STYLES.join(", ")}.`,
    }
  }

  // Any other shadcn font (`font=figtree`) is shadcn's to install, and the
  // look keeps its default typeface.
  const fontParam = searchParams.get("font")
  const font =
    fontParam === null
      ? base.font
      : isTypeface(fontParam)
        ? fontParam
        : DEFAULT_LOOK.font
  // shadcn validates the heading font; "inherit" is the body's face.
  const headingParam = searchParams.get("fontHeading") ?? base.fontHeading
  const fontHeading =
    headingParam && headingParam !== "inherit" && headingParam !== font
      ? headingParam
      : undefined

  return {
    success: true,
    look: {
      surface,
      colors,
      radius,
      motion,
      density,
      loader,
      spinner,
      iconStyle,
      font,
      ...(fontHeading && { fontHeading }),
    },
  }
}

/**
 * The cssVars a look adds on top of the Fabricator palette. A tinted surface
 * or a changed role also points the theme tokens at the live recipes, so they
 * follow `--surface-*` and `--<role>-*` (what the Colors page tells a
 * project to paste). The spinner's variables come from its own model, which
 * /init adds (fabricator-init.ts).
 */
export function lookCssVars(look: FabricatorLook) {
  const light: Record<string, string> = {}
  const dark: Record<string, string> = {}
  const typeface = typefaceCssVars(look.font, look.fontHeading)

  if (!isNeutralTint(look.surface)) {
    Object.assign(light, {
      ...surfaceVariables(look.surface),
      ...SURFACE_PALETTE_LINKS.light,
    })
    Object.assign(dark, SURFACE_PALETTE_LINKS.dark)
  }

  const changedRoles = COLOR_ROLES.filter(
    (role) => !sameRoleColor(look.colors[role], ROLE_DEFAULTS[role])
  )
  Object.assign(light, roleSeeds(look.colors))
  if (changedRoles.some((role) => PALETTE_ROLES.includes(role))) {
    Object.assign(light, ROLE_PALETTE_LINKS.light)
    Object.assign(dark, ROLE_PALETTE_LINKS.dark)
  }

  if (look.radius !== DEFAULT_RADIUS_SIZE) {
    Object.assign(light, toChangedRadiusVars(look.radius), {
      radius: ROOT_RADIUS[look.radius],
    })
  }

  if (look.motion === "off") {
    light["motion-scale"] = "0"
  } else if (look.motion !== DEFAULT_MOTION_SPEED) {
    Object.assign(light, toMotionVars(MOTION_SPEEDS[look.motion]))
  }

  // The project's density sits in :root; data-density still switches any
  // part of the page.
  if (look.density !== DEFAULT_DENSITY) {
    Object.assign(light, toDensityVars(DENSITIES[look.density]))
  }

  // Likewise the loader: data-loader still switches any part of the page.
  if (look.loader !== DEFAULT_LOADER) Object.assign(light, LOADERS[look.loader])

  // The icons' layers: data-icon-style still switches any part of the page.
  if (look.iconStyle !== DEFAULT_ICON_STYLE) {
    Object.assign(light, getIconStyleVars(look.iconStyle))
  }

  // The fonts install through the shadcn `font` and `fontHeading` params;
  // SF Pro adds the system font in front of them.
  Object.assign(light, typeface.light)

  return { theme: typeface.theme, light, dark, css: typeface.css }
}
