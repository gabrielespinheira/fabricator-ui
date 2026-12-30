// The surfaces: how light the page is in each theme, and one colour it leans
// towards. Every surface derives from four numbers in CSS.
//
// - --surface-hue     the colour's OKLCH hue, in degrees
// - --surface-chroma  how strongly surfaces lean towards it, 0 (neutral) to
//                     surfaceMaxChroma(hue)
// - --surface-light   the light page's lightness, 0.92 to 1
// - --surface-dark    the dark page's lightness, 0 (true black) to 0.29
//
// The other levels sit a fixed step above the page. In light they stop just
// below white, lower as the tint grows: colour needs room below white to
// exist. In dark they climb in small steps, so text keeps its contrast to the
// top, and on true black they start from a floor that can still be seen.
//
// Muted text, coloured text and marks follow the page's lightness, so they
// keep 7:1 (3:1 for marks) up to dialogs on any page.
// __tests__/surface-tint.test.ts checks gamut and contrast across the wheel.
//
// Plain oklch() with calc() and var(), so it works everywhere oklch() does
// (no relative colour syntax).

type Mode = "light" | "dark"

/** A tint, and the pages' lightness when it isn't the default. */
export type SurfaceTint = {
  hue: number
  chroma: number
  light?: number
  dark?: number
}

export const NEUTRAL_TINT: SurfaceTint = { hue: 0, chroma: 0 }

/** The pages' lightness: soft grey under white cards, and charcoal. */
export const SURFACE_LIGHTNESS = { light: 0.965, dark: 0.205 } as const

/** How light each page may be. */
export const SURFACE_LIGHTNESS_RANGE = {
  light: [0.92, 1],
  dark: [0, 0.29],
} as const

export const SURFACE_MAX_CHROMA = 0.045

/** Yellows to greens hold more colour near white, so they may tint more. */
export function surfaceMaxChroma(hue: number) {
  return hue >= 75 && hue <= 160 ? 0.08 : SURFACE_MAX_CHROMA
}

/** The page's lightness in one theme. */
export function surfaceLightness(mode: Mode, tint?: SurfaceTint) {
  return tint?.[mode] ?? SURFACE_LIGHTNESS[mode]
}

/**
 * One surface. `up` is its lightness above the page. Light: `share` of the
 * chroma, and a ceiling (`top`, less `drop` per unit of chroma). Dark: `share`
 * of the chroma, up to DARK_CHROMA, and a `floor` for a page near black.
 */
type LightStep = { up: number; share: number; top: number; drop: number }
type DarkStep = { up: number; share: number; floor?: number }

export const SURFACE_STEPS: { light: LightStep[]; dark: DarkStep[] } = {
  light: [
    { up: 0, share: 0.44, top: 1, drop: 0.75 },
    { up: 0.012, share: 0.395, top: 1, drop: 0.68 },
    { up: 0.035, share: 0.36, top: 1, drop: 0.55 },
    { up: 0.045, share: 0.325, top: 1, drop: 0.5 },
    { up: 0.055, share: 0.29, top: 1, drop: 0.45 },
    { up: 0.06, share: 0.265, top: 1, drop: 0.41 },
    { up: 0.065, share: 0.24, top: 1, drop: 0.37 },
    { up: 0.07, share: 0.215, top: 1, drop: 0.33 },
  ],
  dark: [
    { up: 0, share: 0.9 },
    { up: 0.025, share: 0.85, floor: 0.155 },
    { up: 0.05, share: 0.8, floor: 0.175 },
    { up: 0.07, share: 0.75, floor: 0.19 },
    { up: 0.088, share: 0.7, floor: 0.203 },
    { up: 0.105, share: 0.65, floor: 0.216 },
    { up: 0.115, share: 0.6, floor: 0.226 },
    { up: 0.125, share: 0.55, floor: 0.236 },
  ],
}

/**
 * The most chroma dark surfaces take: more reads as a colour, not a ground. A
 * dark yellow is brown, so warm hues stop sooner (`warm` less, at hue `at`).
 */
const DARK_CHROMA = { most: 0.045, warm: 0.026, at: 80 }

/** Tint past this no longer lowers the light surfaces' ceiling. */
const LIGHT_DROP_CHROMA = SURFACE_MAX_CHROMA

// Level 0, below the page: a screen that stands alone, with nothing raised
// around it (sign in, sign up, a password reset). Light: white, lighter than
// every level even at full tint, so a tinted page still reads as paper.
// Dark: one step under the page, the darkest ground. Both carry a little
// less tint than the page: near white and near black, more would leave sRGB.
// It has no shadow; nothing sits beneath it.
export const SURFACE_BASE_STEP: { light: LightStep; dark: DarkStep } = {
  light: { up: 0.08, share: 0.2, top: 1, drop: 0.3 },
  dark: { up: -0.03, share: 0.8 },
}

// The muted fill (tab lists, skeletons) sits just under the light page and one
// level above the dark one. The opaque selection fill keeps its own lightness.
export const MUTED_STEPS: { light: LightStep; dark: DarkStep } = {
  light: { up: -0.018, share: 0.4, top: 1, drop: 0.5 },
  dark: SURFACE_STEPS.dark[1]!,
}
export const SELECTED_STEPS = {
  light: { l: 0.87, share: 0.3 },
  dark: { l: 0.439, share: 0.6 },
} as const

function darkChroma(hue: number) {
  const { most, warm, at } = DARK_CHROMA
  return most - warm * Math.max(0, Math.cos(((hue - at) * Math.PI) / 180))
}

function surfaceValue(
  mode: Mode,
  step: LightStep | DarkStep,
  tint: SurfaceTint
) {
  const l = surfaceLightness(mode, tint) + step.up
  if ("top" in step) {
    return {
      l: Math.min(
        l,
        step.top - Math.min(tint.chroma, LIGHT_DROP_CHROMA) * step.drop
      ),
      c: tint.chroma * step.share,
    }
  }
  return {
    l: Math.max(step.floor ?? 0, l),
    c: Math.min(tint.chroma, darkChroma(tint.hue)) * step.share,
  }
}

/** A surface as CSS that reads the four variables. */
export function surfaceCss(mode: Mode, step: LightStep | DarkStep) {
  const l = `var(--surface-${mode}) ${step.up < 0 ? "-" : "+"} ${Math.abs(step.up)}`
  return "top" in step
    ? `oklch(min(${l}, ${step.top} - min(var(--surface-chroma), ${LIGHT_DROP_CHROMA}) * ${step.drop}) calc(var(--surface-chroma) * ${step.share}) var(--surface-hue))`
    : `oklch(max(${step.floor ?? 0}, ${l}) calc(min(var(--surface-chroma), ${DARK_CHROMA.most} - ${DARK_CHROMA.warm} * max(0, cos((var(--surface-hue) - ${DARK_CHROMA.at}) * 1deg))) * ${step.share}) var(--surface-hue))`
}

function formatTinted(l: number, c: number, hue: number) {
  const chroma = round(c, 4)
  return chroma === 0
    ? `oklch(${round(l, 4)} 0 0)`
    : `oklch(${round(l, 4)} ${chroma} ${round(hue, 1)})`
}

/** A surface as a literal colour for one tint (tests, previews, native). */
export function surfaceLiteral(
  mode: Mode,
  step: LightStep | DarkStep,
  tint: SurfaceTint
) {
  const { l, c } = surfaceValue(mode, step, tint)
  return formatTinted(l, c, tint.hue)
}

/** A neutral with its own lightness that takes a share of the tint. */
type Step = { l: number; share: number; drop?: number }

/** A step as CSS that reads --surface-hue and --surface-chroma. */
export function tintedCss({ l, share, drop = 0 }: Step) {
  const lightness = drop
    ? `calc(${l} - var(--surface-chroma) * ${drop})`
    : String(l)
  if (share === 0) return `oklch(${lightness} 0 0)`
  return `oklch(${lightness} calc(var(--surface-chroma) * ${share}) var(--surface-hue))`
}

/** A step as a literal colour for one tint. */
export function tintedLiteral({ l, share, drop = 0 }: Step, tint: SurfaceTint) {
  return formatTinted(l - tint.chroma * drop, tint.chroma * share, tint.hue)
}

// --- Text and marks on the surfaces ---------------------------------------------
// How dark (light theme) or light (dark theme) text and marks must be, from the
// page's lightness: `at` on the default page, moving by `slope` with it. Light
// pages up to the default share its value, dark pages down to it.

type Limit = { at: number; slope: number }

const TEXT_LIMITS = {
  light: {
    muted: { at: 0.427, slope: 0.72 },
    text: { at: 0.392, slope: 0.65 },
    mark: { at: 0.595, slope: 0.85 },
    edge: { at: 0.83, slope: 0.85 },
    edgeStrong: { at: 0.62, slope: 0.85 },
  },
  dark: {
    muted: { at: 0.795, slope: 1.1 },
    text: { at: 0.83, slope: 0.95 },
    mark: { at: 0.655, slope: 0.95 },
    edge: { at: 0.36, slope: 0.9 },
    edgeStrong: { at: 0.568, slope: 0.92 },
  },
} as const satisfies Record<
  Mode,
  Record<"muted" | "text" | "mark" | "edge" | "edgeStrong", Limit>
>

const limitValue = (mode: Mode, { at, slope }: Limit) => {
  return (page: number) =>
    mode === "light"
      ? at - slope * Math.max(0, SURFACE_LIGHTNESS.light - page)
      : at + slope * Math.max(0, page - SURFACE_LIGHTNESS.dark)
}

function limitCss(mode: Mode, { at, slope }: Limit) {
  const page = `var(--surface-${mode})`
  return mode === "light"
    ? `calc(${at} - ${slope} * max(0, ${SURFACE_LIGHTNESS.light} - ${page}))`
    : `calc(${at} + ${slope} * max(0, ${page} - ${SURFACE_LIGHTNESS.dark}))`
}

/** The lightness coloured text and marks may reach, for a page's lightness. */
export const ROLE_LIGHTNESS = {
  light: {
    text: limitValue("light", TEXT_LIMITS.light.text),
    mark: limitValue("light", TEXT_LIMITS.light.mark),
  },
  dark: {
    text: limitValue("dark", TEXT_LIMITS.dark.text),
    mark: limitValue("dark", TEXT_LIMITS.dark.mark),
  },
}

/** The same two as CSS, read by the colour roles. */
export function roleLightnessVars(mode: Mode) {
  return {
    "role-text": limitCss(mode, TEXT_LIMITS[mode].text),
    "role-mark": limitCss(mode, TEXT_LIMITS[mode].mark),
  }
}

/** Muted text: a neutral grey at 7:1 from the page up to dialogs. */
export function mutedForegroundCss(mode: Mode) {
  return `oklch(${limitCss(mode, TEXT_LIMITS[mode].muted)} 0 0)`
}

export function mutedForegroundLiteral(mode: Mode, tint: SurfaceTint) {
  const l = limitValue(mode, TEXT_LIMITS[mode].muted)
  return `oklch(${round(l(surfaceLightness(mode, tint)), 4)} 0 0)`
}

/** A field's edge (--input): a soft grey, a step firmer than a divider. */
export function inputEdgeCss(mode: Mode) {
  return `oklch(${limitCss(mode, TEXT_LIMITS[mode].edge)} 0 0)`
}

/** The same edge at 3:1 up to dialogs, for people who ask for more contrast. */
export function strongInputEdgeCss(mode: Mode) {
  return `oklch(${limitCss(mode, TEXT_LIMITS[mode].edgeStrong)} 0 0)`
}

export function inputEdgeLiteral(mode: Mode, tint: SurfaceTint) {
  const l = limitValue(mode, TEXT_LIMITS[mode].edge)
  return `oklch(${round(l(surfaceLightness(mode, tint)), 4)} 0 0)`
}

/** The eight surfaces for one tint, as literal colours. */
export function surfaceLadder(mode: Mode, tint: SurfaceTint) {
  return SURFACE_STEPS[mode].map((step) => surfaceLiteral(mode, step, tint))
}

// --- Swatches ---------------------------------------------------------------
// A tint drawn as a mid-tone dot: the hue at three times the tint's chroma,
// so a full-strength tint reads as a clear colour.

const SWATCH_CHROMA = 3

/** A mid-tone swatch that stands for a tint (what a colour input shows). */
export function tintToHex(tint: SurfaceTint) {
  return oklchToHex(0.62, tint.chroma * SWATCH_CHROMA, tint.hue)
}

/**
 * A dot split into the light and the dark page, each a step from its true
 * lightness and with more colour, so white, grey and true black grounds tell
 * apart as clearly as the tinted ones.
 */
export function tintToGradient(tint: SurfaceTint) {
  const light = surfaceLightness("light", tint) * 2.2 - 1.23
  const dark = surfaceLightness("dark", tint) * 1.3
  const half = (l: number, share: number) =>
    `oklch(${round(l, 4)} ${round(tint.chroma * share, 4)} ${tint.hue})`
  const [day, night] = [half(light, 1.8), half(dark, 1.4)]
  return `linear-gradient(90deg, ${day} 50%, ${night} 50%)`
}

function normalizeLightness(mode: Mode, value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return {}
  const [from, to] = SURFACE_LIGHTNESS_RANGE[mode]
  const lightness = round(Math.min(to, Math.max(from, value)), 4)
  return lightness === SURFACE_LIGHTNESS[mode] ? {} : { [mode]: lightness }
}

/** Parses a surface from storage; anything invalid is neutral. */
export function normalizeTint(value: unknown): SurfaceTint {
  if (!value || typeof value !== "object") return NEUTRAL_TINT
  const { hue, chroma, light, dark } = value as Partial<SurfaceTint>
  if (typeof hue !== "number" || typeof chroma !== "number") return NEUTRAL_TINT
  if (!Number.isFinite(hue) || !Number.isFinite(chroma)) return NEUTRAL_TINT
  const normalizedHue = round(((hue % 360) + 360) % 360, 1)
  return {
    hue: normalizedHue,
    chroma: round(
      Math.min(surfaceMaxChroma(normalizedHue), Math.max(0, chroma)),
      4
    ),
    ...normalizeLightness("light", light),
    ...normalizeLightness("dark", dark),
  }
}

const hasSamePages = (a: SurfaceTint, b: SurfaceTint) =>
  surfaceLightness("light", a) === surfaceLightness("light", b) &&
  surfaceLightness("dark", a) === surfaceLightness("dark", b)

/** The default surface: no tint, on the default pages. */
export function isNeutralTint(tint: SurfaceTint) {
  return tint.chroma === 0 && hasSamePages(tint, NEUTRAL_TINT)
}

export function sameTint(a: SurfaceTint, b: SurfaceTint) {
  return (
    hasSamePages(a, b) &&
    ((a.chroma === 0 && b.chroma === 0) ||
      (a.hue === b.hue && a.chroma === b.chroma))
  )
}

/** The variables a surface sets where it differs from the default. */
export function surfaceVariables(tint: SurfaceTint): Record<string, string> {
  return {
    ...(tint.chroma === 0
      ? {}
      : {
          "surface-hue": String(tint.hue),
          "surface-chroma": String(tint.chroma),
        }),
    ...(tint.light === undefined
      ? {}
      : { "surface-light": String(tint.light) }),
    ...(tint.dark === undefined ? {} : { "surface-dark": String(tint.dark) }),
  }
}

function round(value: number, digits: number) {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

// --- Colour maths (OKLab, Björn Ottosson) ----------------------------------

function fromLinear(channel: number) {
  return channel <= 0.0031308
    ? channel * 12.92
    : 1.055 * channel ** (1 / 2.4) - 0.055
}

function toLinear(channel: number) {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4
}

/**
 * `#rgb` or `#rrggbb` as OKLCH, undefined when it isn't hex. Six digits may
 * drop the `#`, which a URL would read as its fragment.
 */
export function hexToOklch(hex: string) {
  const match = /^(?:#([0-9a-f]{3})|#?([0-9a-f]{6}))$/i.exec(hex.trim())
  const short = match?.[1]
  const digits = short
    ? Array.from(short)
        .map((d) => d + d)
        .join("")
    : match?.[2]
  if (!digits) return undefined
  const [r, g, b] = [0, 2, 4].map((at) =>
    toLinear(parseInt(digits.slice(at, at + 2), 16) / 255)
  ) as [number, number, number]
  const lp = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const mp = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const sp = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const l = 0.2104542553 * lp + 0.793617785 * mp - 0.0040720468 * sp
  const a = 1.9779984951 * lp - 2.428592205 * mp + 0.4505937099 * sp
  const bb = 0.0259040371 * lp + 0.7827717662 * mp - 0.808675766 * sp
  const c = Math.hypot(a, bb)
  const h = ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360
  return { l, c, h }
}

/** OKLCH to linear sRGB, unclamped (out of gamut when a channel leaves 0–1). */
export function oklchToLinearRgb(l: number, c: number, h: number) {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const lp = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const mp = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const sp = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * lp - 3.3077115913 * mp + 0.2309699292 * sp,
    -1.2684380046 * lp + 2.6097574011 * mp - 0.3413193965 * sp,
    -0.0041960863 * lp - 0.7034186147 * mp + 1.707614701 * sp,
  ] as const
}

export function oklchToHex(l: number, c: number, h: number) {
  // Reduce chroma until the colour fits sRGB, so the hue stays true.
  let chroma = c
  let rgb = oklchToLinearRgb(l, chroma, h)
  // A colour on sRGB's edge lands a hair outside it: clip that, or a brand's
  // hex would come back a shade duller.
  while (chroma > 0 && rgb.some((v) => v < -0.002 || v > 1.002)) {
    chroma = Math.max(0, chroma - 0.005)
    rgb = oklchToLinearRgb(l, chroma, h)
  }
  return `#${rgb
    .map((v) =>
      Math.round(fromLinear(Math.min(1, Math.max(0, v))) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`
}
