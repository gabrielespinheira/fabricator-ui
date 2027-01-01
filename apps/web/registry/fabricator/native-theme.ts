// The website's theme resolved for React Native, which has no OKLCH, no CSS
// variables and no calc(). Everything derives from the modules the website's
// stylesheet is generated from, so a look renders the same on both;
// __tests__/native-theme.test.ts pins the result to values measured in a
// browser.

import { CHART_CSS_VARS } from "@/registry/fabricator/chart-colors"
import { COLOR_ROLES, roleLiterals } from "@/registry/fabricator/color-roles"
import { getNativeDensity } from "@/registry/fabricator/density"
import { getDensityVariables } from "@/registry/fabricator/density-variables"
import {
  FABRICATOR_PALETTE,
  FABRICATOR_TOKENS,
} from "@/registry/fabricator/foundation-tokens"
import { ICON_STYLES } from "@/registry/fabricator/icon-style"
import {
  DEFAULT_LOOK,
  type FabricatorLook,
  parseLook,
} from "@/registry/fabricator/look"
import {
  DEFAULT_MOTION_SPEED,
  MOTION_ROLES,
  MOTION_SPEED_NAMES,
  MOTION_SPEEDS,
} from "@/registry/fabricator/motion"
import {
  getNativeRadii,
  getNativeRadiusVariables,
  ROOT_RADIUS,
} from "@/registry/fabricator/radius"
import { SPINNER_NAMES } from "@/registry/fabricator/spinner"
import {
  inputEdgeLiteral,
  MUTED_STEPS,
  mutedForegroundLiteral,
  oklchToHex,
  SELECTED_STEPS,
  SURFACE_BASE_STEP,
  SURFACE_STEPS,
  surfaceLadder,
  surfaceLiteral,
  tintedLiteral,
} from "@/registry/fabricator/surface-tint"
import { syntaxLiterals } from "@/registry/fabricator/syntax-colors"

export type NativeMode = "light" | "dark"

// The App Shell's tokens are color-mix() rules in
// registry/styles/fabricator/app-shell.css. The test reads that file, so these
// can't drift from it.
export const APP_SHELL_FRAME_BLACK = { light: 0.04, dark: 0.22 }
export const APP_SHELL_FRAME_MUTED_BLACK = { light: 0.1, dark: 0 }
export const APP_SHELL_CARD_SHADOW_DARK = "0 1px 2px oklch(0 0 0/0.24)"

/** Multiples of --radius, as in app/globals.css. */
export const RADIUS_SCALE = { sm: 0.6, md: 0.8, lg: 1, xl: 1.4, "2xl": 1.8 }

const REM = 16

const OKLCH_PATTERN =
  /oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+%?)\s*)?\)/g

const BEZIER_PATTERN = /cubic-bezier\(([^)]+)\)/

class NativeThemeError extends Error {
  override name = "NativeThemeError"
}

type Oklch = { l: number; c: number; h: number; alpha?: number }

function parseShare(value: string) {
  return value.endsWith("%") ? Number.parseFloat(value) / 100 : Number(value)
}

function parseOklch(css: string): Oklch {
  const [match] = css.matchAll(OKLCH_PATTERN)
  if (!match) throw new NativeThemeError(`Not an oklch() colour: ${css}`)
  const [, lightness, chroma, hue, alpha] = match
  return {
    l: parseShare(lightness!),
    c: Number(chroma),
    h: Number(hue),
    ...(alpha === undefined ? {} : { alpha: parseShare(alpha) }),
  }
}

function withAlpha(hex: string, alpha: number) {
  const channels = [1, 3, 5].map((start) =>
    Number.parseInt(hex.slice(start, start + 2), 16)
  )
  return `rgba(${channels.join(", ")}, ${alpha})`
}

function toNativeColor(css: string) {
  const { l, c, h, alpha } = parseOklch(css)
  const hex = oklchToHex(l, c, h)
  return alpha === undefined ? hex : withAlpha(hex, alpha)
}

/** Resolves a canonical palette literal for a non-CSS renderer. */
export function resolveNativeColor(css: string) {
  return toNativeColor(css)
}

/** color-mix(in oklab, <css>, black <share>): OKLab scales towards black. */
function mixWithBlack(css: string, share: number) {
  const { l, c, h } = parseOklch(css)
  return oklchToHex(l * (1 - share), c * (1 - share), h)
}

/** A token by name. A missing one is an error here, not a blank style later. */
function getToken(tokens: Record<string, string | undefined>, name: string) {
  const value = tokens[name]
  if (value === undefined) {
    throw new NativeThemeError(`Unknown token: --${name}`)
  }
  return value
}

/** A CSS shadow with its variables and colours resolved, as boxShadow takes it. */
function resolveShadow(shadow: string, vars: Record<string, string>) {
  return shadow
    .replace(/var\(--([\w-]+)\)/g, (_match, name: string) =>
      getToken(vars, name)
    )
    .replace(OKLCH_PATTERN, (color) => toNativeColor(color))
    .replace(/,(?=\S)/g, ", ")
}

/** Uniwind splits a shadow list on commas, so its colours can't contain any. */
function toHexAlphaColors(shadow: string) {
  return shadow.replace(
    /rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/g,
    (_match, red: string, green: string, blue: string, alpha: string) => {
      const channels = [red, green, blue, Number(alpha) * 255].map((channel) =>
        Math.round(Number(channel)).toString(16).padStart(2, "0")
      )
      return `#${channels.join("")}`
    }
  )
}

function getBezier(easing: string) {
  const match = BEZIER_PATTERN.exec(easing)
  if (!match) throw new NativeThemeError(`Not a cubic-bezier(): ${easing}`)
  return match[1]!.split(",").map(Number)
}

function getRadiusScale(look: FabricatorLook) {
  const base = Number.parseFloat(ROOT_RADIUS[look.radius]) * REM
  return {
    sm: base * RADIUS_SCALE.sm,
    md: base * RADIUS_SCALE.md,
    lg: base * RADIUS_SCALE.lg,
    xl: base * RADIUS_SCALE.xl,
    "2xl": base * RADIUS_SCALE["2xl"],
  }
}

function getColors(mode: NativeMode, look: FabricatorLook) {
  const palette = FABRICATOR_PALETTE[mode]
  const foundations = FABRICATOR_TOKENS[mode]
  const surface = (level: 1 | 3 | 4) =>
    surfaceLiteral(mode, SURFACE_STEPS[mode][level - 1]!, look.surface)
  const muted = mutedForegroundLiteral(mode, look.surface)
  const main = toNativeColor(surface(1))
  const foreground = toNativeColor(getToken(palette, "foreground"))
  const hover = parseOklch(getToken(foundations, "hover"))
  const role = roleLiterals("primary", mode, look.colors.primary, look.surface)

  return {
    frame: mixWithBlack(surface(1), APP_SHELL_FRAME_BLACK[mode]),
    main,
    panel: main,
    popover: toNativeColor(surface(3)),
    tabActive: toNativeColor(surface(4)),
    foreground,
    foregroundSoft: withAlpha(foreground, 0.8),
    muted: toNativeColor(muted),
    mutedOnFrame: mixWithBlack(muted, APP_SHELL_FRAME_MUTED_BLACK[mode]),
    border: toNativeColor(getToken(palette, "border")),
    hover: toNativeColor(getToken(foundations, "hover")),
    active: toNativeColor(getToken(foundations, "active")),
    wash: withAlpha(
      oklchToHex(hover.l, hover.c, hover.h),
      (hover.alpha ?? 1) / 2
    ),
    tabTrack: withAlpha(foreground, 0.05),
    segmentedTrack: withAlpha(foreground, 0.06),
    segmentLabel: withAlpha(foreground, 0.7),
    switchThumb: "#ffffff",
    // The Sheet's scrim: bg-black/40, dark:bg-black/80.
    scrim: mode === "light" ? "rgba(0, 0, 0, 0.4)" : "rgba(0, 0, 0, 0.8)",
    placeholder: withAlpha(
      toNativeColor(surfaceLiteral(mode, MUTED_STEPS[mode], look.surface)),
      0.5
    ),
    primary: toNativeColor(getToken(role, "primary")),
    primaryForeground: toNativeColor(getToken(role, "primary-foreground")),
  }
}

function getShadows(mode: NativeMode) {
  const vars = {
    ...FABRICATOR_TOKENS.light,
    ...FABRICATOR_TOKENS[mode],
  }
  const selection = resolveShadow(getToken(vars, "shadow-2"), vars)
  return {
    /** The raised row and any selected fill (shadow-surface-2). */
    selection,
    /** The main column and the docked panel (--app-shell-card-shadow). */
    card:
      mode === "light"
        ? selection
        : resolveShadow(APP_SHELL_CARD_SHADOW_DARK, vars),
    /** The active tab and the floating button (shadow-surface-4). */
    raised: resolveShadow(getToken(vars, "shadow-4"), vars),
    /** The page beside a revealed sidebar (shadow-surface-6). */
    page: resolveShadow(getToken(vars, "shadow-6"), vars),
  }
}

/** Everything the native example needs to draw one look in one mode. */
export function getNativeTheme(mode: NativeMode, look: FabricatorLook) {
  const density = getNativeDensity(look.density)
  const isOff = look.motion === "off"
  const speed =
    MOTION_SPEEDS[look.motion === "off" ? DEFAULT_MOTION_SPEED : look.motion]
  return {
    mode,
    isDark: mode === "dark",
    colors: getColors(mode, look),
    shadows: getShadows(mode),
    // shadcn's scale for a project's own classes, and the corner roles the
    // components use (radius.ts).
    radius: {
      ...getRadiusScale(look),
      ...getNativeRadii(look.radius, density),
    },
    space: density.space,
    text: density.text,
    icon: density.icon,
    /** A control's size="sm" pins it to compact and size="lg" to spacious. */
    compact: getNativeDensity("compact"),
    spacious: getNativeDensity("spacious"),
    motion: {
      sheetEnterMs: isOff ? 0 : speed.durations.sheet.enter,
      sheetExitMs: isOff ? 0 : speed.durations.sheet.exit,
      sheetEasing: getBezier(speed.easings.drawer),
      moveMs: isOff ? 0 : speed.durations.move.enter,
      moveEasing: getBezier(speed.easings.move),
    },
  }
}

export type NativeTheme = ReturnType<typeof getNativeTheme>

/**
 * A native app's default look: the website's, Default density included.
 * FabricatorRoot sizes each density for the device (lib/density-scale), so
 * Default draws 40pt controls on phones and 38pt on tablets.
 */
export const DEFAULT_NATIVE_LOOK: FabricatorLook = { ...DEFAULT_LOOK }

type NativeVariables = Record<string, string | number>

function getMotionVariables(motion: FabricatorLook["motion"]): NativeVariables {
  const isOff = motion === "off"
  const speed = MOTION_SPEEDS[isOff ? DEFAULT_MOTION_SPEED : motion]
  return {
    ...Object.fromEntries(
      MOTION_ROLES.flatMap((role) => [
        [`--motion-${role}`, isOff ? 0 : speed.durations[role].enter],
        [`--motion-${role}-exit`, isOff ? 0 : speed.durations[role].exit],
      ])
    ),
    "--motion-scale": isOff ? 0 : 1,
    // Uniwind's compiler can't hold a cubic-bezier() in a variable, so the
    // theme names the speed and lib/motion reads its curves and springs from
    // motion.ts.
    "--motion-speed": MOTION_SPEED_NAMES.indexOf(
      isOff ? DEFAULT_MOTION_SPEED : motion
    ),
    "--motion-press-scale": isOff ? 1 : speed.scales.press,
    "--motion-tooltip-scale": speed.scales.tooltip,
    "--motion-popup-scale": speed.scales.popup,
    "--motion-dialog-scale": speed.scales.dialog,
    "--motion-tooltip-travel": speed.travel.tooltip,
    "--motion-popup-travel": speed.travel.popup,
    "--motion-stagger": isOff ? 0 : speed.stagger,
  }
}

function getRoleVariables(mode: NativeMode, look: FabricatorLook) {
  return Object.fromEntries(
    COLOR_ROLES.flatMap((role) =>
      Object.entries(
        roleLiterals(role, mode, look.colors[role], look.surface)
      ).map(([name, value]) => [`--${name}`, toNativeColor(value)])
    )
  )
}

function getSyntaxVariables(mode: NativeMode, look: FabricatorLook) {
  return Object.fromEntries(
    Object.entries(syntaxLiterals(mode, look.colors, look.surface)).map(
      ([name, value]) => [`--syntax-${name}`, toNativeColor(value)]
    )
  )
}

/** The charts' series palette: literals, the same whatever the look. */
function getChartVariables(mode: NativeMode) {
  return Object.fromEntries(
    Object.keys(CHART_CSS_VARS[mode]).map((name) => [
      `--${name}`,
      toNativeColor(getToken(CHART_CSS_VARS[mode], name)),
    ])
  )
}

/** Colours the look leaves alone: the palette and the interaction tokens. */
const LITERAL_COLOR_TOKENS = [
  "foreground",
  "card-foreground",
  "popover-foreground",
  "accent",
  "accent-foreground",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
] as const

const SURFACE_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8] as const

/**
 * Every token for one look in one mode, under the website's names, as literal
 * values. The installed stylesheet is written from this, and a look set at
 * runtime goes through `getNativeRuntimeVariables`, so both draw the same.
 */
export function getNativeCssVariables(
  mode: NativeMode,
  look: FabricatorLook
): NativeVariables {
  const palette = FABRICATOR_PALETTE[mode]
  const tokens = { ...FABRICATOR_TOKENS.light, ...FABRICATOR_TOKENS[mode] }
  const surfaces = surfaceLadder(mode, look.surface).map(toNativeColor)
  const roles = getRoleVariables(mode, look)
  const radius = getRadiusScale(look)
  const appShell = getColors(mode, look)

  return {
    ...Object.fromEntries(
      LITERAL_COLOR_TOKENS.map((name) => [
        `--${name}`,
        toNativeColor(getToken(palette, name)),
      ])
    ),
    ...roles,
    "--sidebar-primary": roles["--primary"]!,
    "--sidebar-primary-foreground": roles["--primary-foreground"]!,
    "--surface-0": toNativeColor(
      surfaceLiteral(mode, SURFACE_BASE_STEP[mode], look.surface)
    ),
    ...Object.fromEntries(
      SURFACE_LEVELS.flatMap((level) => [
        [`--surface-${level}`, surfaces[level - 1]!],
        [
          `--shadow-${level}`,
          toHexAlphaColors(
            resolveShadow(getToken(tokens, `shadow-${level}`), tokens)
          ),
        ],
      ])
    ),
    "--background": surfaces[0]!,
    "--card": surfaces[2]!,
    "--popover": surfaces[2]!,
    "--sidebar": surfaces[1]!,
    "--muted": toNativeColor(
      surfaceLiteral(mode, MUTED_STEPS[mode], look.surface)
    ),
    "--muted-foreground": toNativeColor(
      mutedForegroundLiteral(mode, look.surface)
    ),
    "--input": toNativeColor(inputEdgeLiteral(mode, look.surface)),
    "--selected": toNativeColor(
      tintedLiteral(SELECTED_STEPS[mode], look.surface)
    ),
    "--hover": toNativeColor(getToken(tokens, "hover")),
    "--active": toNativeColor(getToken(tokens, "active")),
    "--tint": toNativeColor(getToken(tokens, "tint")),
    "--tint-hover": toNativeColor(getToken(tokens, "tint-hover")),
    "--skeleton-edge": toNativeColor(getToken(tokens, "skeleton-edge")),
    "--focus-ring": toNativeColor(getToken(tokens, "focus-ring")),
    ...getSyntaxVariables(mode, look),
    ...getChartVariables(mode),
    "--app-shell-frame": appShell.frame,
    "--app-shell-main": appShell.main,
    "--app-shell-panel": appShell.panel,
    "--app-shell-frame-muted": appShell.mutedOnFrame,
    "--app-shell-card-shadow": toHexAlphaColors(getShadows(mode).card),
    "--radius": radius.lg,
    "--radius-sm": radius.sm,
    "--radius-md": radius.md,
    "--radius-lg": radius.lg,
    "--radius-xl": radius.xl,
    "--radius-2xl": radius["2xl"],
    ...getNativeRadiusVariables(look.radius, getNativeDensity(look.density)),
    // iOS draws continuous (squircle) corners; Android ignores it.
    "--corner-curve": "continuous",
    // The website's fallback for a drawer's float. Drawer reads it at runtime.
    "--drawer-inset": 8,
    ...getDensityVariables(getNativeDensity(look.density)),
    ...getMotionVariables(look.motion),
    // Spinner reads its pattern by index.
    "--spinner-variant": SPINNER_NAMES.indexOf(look.spinner),
    // FabricatorRoot reads the icons' style the same way.
    "--icon-style": ICON_STYLES.indexOf(look.iconStyle),
  }
}

// Written with a unit in the stylesheet; Uniwind reads a bare number as one.
// Icon strokes are grid units, so they stay bare.
const PIXEL_TOKEN =
  /^--(type-|radius|density-(?!icon-stroke-)|motion-.*-travel)/

function toCssBlock(variables: NativeVariables, indent: string): string {
  return Object.entries(variables)
    .map(([name, value]) => {
      const unit =
        typeof value === "number" && PIXEL_TOKEN.test(name) ? "px" : ""
      return `${indent}${name}: ${value}${unit};`
    })
    .join("\n")
}

/** The website's Tailwind names, minus the motion keys only CSS can read. */
function getThemeMapping() {
  const palette = Object.keys(FABRICATOR_PALETTE.light).filter(
    (name) => name !== "radius"
  )
  return {
    ...Object.fromEntries(
      palette.map((name) => [`--color-${name}`, `var(--${name})`])
    ),
    ...Object.fromEntries(
      Object.entries(FABRICATOR_TOKENS.theme)
        .filter(
          ([name]) =>
            name.startsWith("color-") || name.startsWith("shadow-surface-")
        )
        .map(([name, value]) => [`--${name}`, value])
    ),
    "--color-app-shell-frame": "var(--app-shell-frame)",
    "--color-app-shell-main": "var(--app-shell-main)",
    "--color-app-shell-panel": "var(--app-shell-panel)",
    "--shadow-app-shell-card": "var(--app-shell-card-shadow)",
    // React Native picks a weight's cut from the family, so one name is enough.
    "--font-sans": "Inter",
    "--font-heading": "Inter",
    "--font-mono": "var(--fabricator-font-mono)",
  }
}

/**
 * The installed theme file: every token per mode, nested the way Uniwind reads
 * themes, and the Tailwind names the components use.
 */
/**
 * The same tokens for `Uniwind.updateCSSVariables`. Uniwind adds `px` to every
 * number in a shadow as it resolves one, and turns a `-0.5px` it already has
 * into `-0px.5px`, which React Native rejects along with the whole shadow.
 */
export function getNativeRuntimeVariables(
  mode: NativeMode,
  look: FabricatorLook
): NativeVariables {
  return Object.fromEntries(
    Object.entries(getNativeCssVariables(mode, look)).map(([name, value]) => [
      name,
      name.includes("shadow") ? String(value).replace(/(\d)px/g, "$1") : value,
    ])
  )
}

/** Sizes, which a part of a screen takes from its density and its radius. */
const SIZE_VARIABLE = /^--(density|radius|type)-/

/**
 * What a part of a screen with a theme of its own sets over the app's: the
 * variables the two themes draw differently in this mode, and the ones
 * `around` has changed already. Sizes stay out, since the device adjusts them.
 */
export function getNativeScopeVariables(
  mode: NativeMode,
  look: FabricatorLook,
  app: FabricatorLook,
  around: NativeVariables = {}
): NativeVariables {
  const base = getNativeRuntimeVariables(mode, app)
  return Object.fromEntries(
    Object.entries(getNativeRuntimeVariables(mode, look)).filter(
      ([name, value]) =>
        !SIZE_VARIABLE.test(name) && (base[name] !== value || name in around)
    )
  )
}

export function toNativeStylesheet(look: FabricatorLook = DEFAULT_NATIVE_LOOK) {
  const mode = (name: NativeMode) =>
    `    @variant ${name} {\n${toCssBlock(getNativeCssVariables(name, look), "      ")}\n    }`
  return [
    "/* Fabricator UI's tokens for React Native. Generated; change the look with `fabcli init` or at runtime with applyLook. */",
    `@layer theme {\n  :root {\n${mode("light")}\n${mode("dark")}\n    --fabricator-font-mono: Menlo;\n    @media android { --fabricator-font-mono: monospace; }\n  }\n}`,
    `@theme inline {\n${toCssBlock(getThemeMapping(), "  ")}\n}`,
    // Every corner is continuous (a squircle) on iOS; Android draws
    // circular ones (radius.ts).
    "@utility corner-curve {\n  border-curve: var(--corner-curve);\n}",
    "",
  ].join("\n\n")
}

const LOOK_URL_PATTERN = /^fabricator-ui:\/\/look\/?(?:\?(.*))?$/

/** The look a `fabricator-ui://look?<look params>` link carries, if it is one. */
export function getLookFromUrl(url: string) {
  const match = LOOK_URL_PATTERN.exec(url)
  if (!match) return null
  const result = parseLook(new URLSearchParams(match[1] ?? ""))
  return result.success ? result.look : null
}
