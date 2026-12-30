// Colour roles: primary, secondary, info, success, warning and destructive.
// Each role is one colour held by three variables, its seed:
//
// - --<role>-hue        the colour's OKLCH hue, in degrees
// - --<role>-chroma     its strength: 0 is neutral, up to roleMaxChroma()
// - --<role>-lightness  how light the fill is, 0 to 1
//
// Primary and secondary take any hue. The statuses keep to their family
// (ROLE_HUE_RANGES): info blue, success green, warning orange to yellow,
// destructive red to orange. The CSS clamps the hue, so a hand-written value
// can't turn a warning purple.
//
// The fill is the seed itself, in light and in dark, so a brand colour stays
// that colour. The tokens around it follow:
//
// - --<role>              the fill, behind a label (secondary: a soft tint)
// - --<role>-foreground   the label: white or black, whichever keeps 4.5:1
// - --<role>-hover, -press  the fill a step away from its label, opaque
// - --<role>-text         coloured text, 7:1 on every surface up to dialogs
// - --<role>-mark         icons, dots, bars and edges, 3:1 on those surfaces
// - --<role>-border       a tinted hairline
// - --<role>-surface-1…8  the tinted ladder, level for level with the neutral
//                         one: light lifts towards white, dark a step lighter
//
// A yellow fill can't be yellow text on white, so a fill is only ever used
// behind its label and everything else takes the mark or the text.
//
// At strength 0 a role is neutral: the fill is near black, near white in dark.
//
// Plain oklch() with calc(), min(), max(), clamp(), cos() and sin(), like the
// surfaces: a theme holds seeds and never resolved colours (contract 11).
// roleLiterals() is the same recipe in TypeScript, for React Native and tests;
// __tests__/color-roles.test.ts compares the two and checks the contrast
// around the wheel.

import {
  oklchToHex,
  oklchToLinearRgb,
  ROLE_LIGHTNESS,
  surfaceLightness,
  type SurfaceTint,
} from "@/registry/fabricator/surface-tint"

export const COLOR_ROLES = [
  "primary",
  "secondary",
  "info",
  "success",
  "warning",
  "destructive",
] as const
export type ColorRole = (typeof COLOR_ROLES)[number]

/**
 * A role's seed. A colour saved before roles had a lightness has none, and
 * reads at the one every fill had then (LEGACY_LIGHTNESS).
 */
export type RoleColor = { hue: number; chroma: number; lightness?: number }

export const LEGACY_LIGHTNESS = 0.48

/** How light a role's fill is. */
export const roleLightness = (color: RoleColor) =>
  color.lightness ?? LEGACY_LIGHTNESS

type Mode = "light" | "dark"

export const ROLE_DEFAULTS: Record<ColorRole, RoleColor> = {
  primary: { hue: 0, chroma: 0, lightness: LEGACY_LIGHTNESS },
  secondary: { hue: 0, chroma: 0, lightness: LEGACY_LIGHTNESS },
  // The four fills differ in lightness as well as hue, so they stay apart for
  // colour-blind readers.
  info: { hue: 257, chroma: 0.195, lightness: 0.55 },
  success: { hue: 158, chroma: 0.15, lightness: 0.65 },
  warning: { hue: 76, chroma: 0.165, lightness: 0.81 },
  destructive: { hue: 27, chroma: 0.215, lightness: 0.54 },
}

/** The hues each role may take, in OKLCH degrees. */
export const ROLE_HUE_RANGES: Record<ColorRole, readonly [number, number]> = {
  primary: [0, 360],
  secondary: [0, 360],
  info: [215, 275],
  success: [125, 175],
  warning: [45, 100],
  destructive: [10, 50],
}

const isFullWheel = (role: ColorRole) => {
  const [from, to] = ROLE_HUE_RANGES[role]
  return from === 0 && to === 360
}

/** A hue moved into the role's range: wrapped for the wheel, else clamped. */
function roleHue(role: ColorRole, hue: number) {
  const [from, to] = ROLE_HUE_RANGES[role]
  const wrapped = ((hue % 360) + 360) % 360
  return isFullWheel(role) ? wrapped : Math.min(to, Math.max(from, wrapped))
}

function hueCss(role: ColorRole) {
  const [from, to] = ROLE_HUE_RANGES[role]
  const hue = `var(--${role}-hue)`
  return isFullWheel(role) ? hue : `clamp(${from}, ${hue}, ${to})`
}

/** The chroma at which a slot reaches its full lightness. */
const RAMP_CHROMA = 0.06

/** How one token derives from a role's hue and chroma. */
type Slot = {
  /** Lightness at strength 0, and once the chroma reaches RAMP_CHROMA. */
  l: readonly [number, number]
  /** Share of the role's chroma, and the most chroma the slot takes. */
  share: number
  cap?: number
  /** Opacity at strength 0 and at full colour, for translucent slots. */
  alpha?: readonly [number, number]
}

// The fixed mid-tone that hairlines and the soft fill are washes of.
const WASH: Record<Mode, Slot> = {
  light: { l: [0.205, 0.48], share: 1, cap: 0.2 },
  dark: { l: [0.97, 0.74], share: 1, cap: 0.13 },
}

const BORDER: Record<Mode, Slot> = {
  light: { ...WASH.light, alpha: [0.12, 0.3] },
  dark: { ...WASH.dark, alpha: [0.12, 0.32] },
}

// Secondary is the soft role, as in shadcn: its fill is a translucent tint
// (8% black, 22% white when neutral) and its foreground is its text.
const SECONDARY_FILL: Record<Mode, Slot> = {
  light: { l: [0, 0.48], share: 1, cap: 0.2, alpha: [0.08, 0.12] },
  dark: { l: [1, 0.74], share: 1, cap: 0.13, alpha: [0.22, 0.2] },
}

// The tinted ladders: the lightness of each level, 1 to 8, and a chroma that
// tapers as surfaces rise, so the top of the ladder stays calm.
const LADDER_L: Record<Mode, number[]> = {
  light: [0.97, 0.978, 0.986, 0.99, 0.993, 0.995, 0.997, 0.999],
  dark: [0.215, 0.24, 0.265, 0.285, 0.303, 0.32, 0.335, 0.35],
}
const LADDER_TAPER = [1, 0.85, 0.72, 0.62, 0.54, 0.48, 0.43, 0.39]
const LADDER_CHROMA: Record<Mode, { share: number; cap: number }> = {
  light: { share: 0.35, cap: 0.035 },
  dark: { share: 0.4, cap: 0.04 },
}

const SURFACE_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8] as const

function ladderSlot(mode: Mode, level: number): Slot {
  const l = LADDER_L[mode][level - 1]!
  const taper = LADDER_TAPER[level - 1]!
  const { share, cap } = LADDER_CHROMA[mode]
  return {
    l: [l, l],
    share: round(share * taper, 4),
    cap: round(cap * taper, 4),
  }
}

/** The tokens of a role that are slots; the fill's family is below. */
function roleSlots(role: ColorRole, mode: Mode): Record<string, Slot> {
  return {
    ...(role === "secondary" ? { secondary: SECONDARY_FILL[mode] } : {}),
    [`${role}-border`]: BORDER[mode],
    ...Object.fromEntries(
      SURFACE_LEVELS.map((level) => [
        `${role}-surface-${level}`,
        ladderSlot(mode, level),
      ])
    ),
  }
}

// A slot whose lightness moves with the strength also fades its chroma in
// over the same ramp: it starts at the neutral (near black or near white),
// where there is little room for colour.
const ramps = (slot: Slot) => slot.l[0] !== slot.l[1]

// --- CSS ---------------------------------------------------------------------

function lerpCss([from, to]: readonly [number, number], ramp: string) {
  if (from === to) return String(from)
  const sign = to > from ? "+" : "-"
  return `calc(${from} ${sign} ${round(Math.abs(to - from), 4)} * ${ramp})`
}

/** How a token derives from a hue and a chroma, for families built on roles. */
export type ColorSlot = Slot

/** A slot as CSS that reads --<role>-hue and, by default, --<role>-chroma. */
export function roleSlotCss(
  role: ColorRole,
  slot: Slot,
  chroma = `var(--${role}-chroma)`
) {
  return colorSlotCss(slot, hueCss(role), chroma)
}

/** A slot as CSS that reads a hue and a chroma (CSS expressions). */
export function colorSlotCss(slot: Slot, hue: string, chroma: string) {
  const ramp = `min(1, ${chroma} / ${RAMP_CHROMA})`
  const lightness = lerpCss(slot.l, ramp)
  if (slot.share === 0) return `oklch(${lightness} 0 0)`
  let c = chroma
  let isProduct = false
  if (slot.share !== 1) {
    c = `${c} * ${slot.share}`
    isProduct = true
  }
  if (slot.cap !== undefined) {
    c = `min(${c}, ${slot.cap})`
    isProduct = false
  }
  if (ramps(slot)) {
    c = `${c} * ${ramp}`
    isProduct = true
  }
  const alpha = slot.alpha ? ` / ${lerpCss(slot.alpha, ramp)}` : ""
  return `oklch(${lightness} ${isProduct ? `calc(${c})` : c} ${hue}${alpha})`
}

// --- The fill and what is solved around it --------------------------------------
// Each number here is used by the CSS and by the literals below.

/** The neutral fill's lightness, and the chroma where a fill is its seed. */
const NEUTRAL_FILL: Record<Mode, number> = { light: 0.205, dark: 0.97 }
const FILL_RAMP = 0.02

/**
 * The luminance at which black reads better than white. Both keep 4.5:1 on
 * either side of it, so every colour takes one of them unchanged.
 */
const LABEL_LUMINANCE = 0.179
const STEEP = 100_000

/**
 * Hover and press move away from the label, so its contrast only rises. A fill
 * near black or white has no room that way and moves back instead.
 */
const STATES = { hover: 0.035, press: 0.07 }
const STATE_TURN = { white: 0.35, black: 0.93 }

/** Yellow turns towards orange as it darkens; at one hue it goes olive. */
const YELLOW = { hue: 98, reach: 26, turn: 42 }

/**
 * The most chroma a colour lifted to a dark theme's text keeps: `extra` for
 * fills that were already light, and less (`fade`) once a lighter page lifts
 * the text towards white, where there is no room for it.
 */
const LIFTED_TEXT = {
  chroma: 0.085,
  extra: 0.075,
  from: 0.6,
  over: 0.2,
  fade: 5.8,
}

/** OKLab's lightness and chroma as WCAG luminance: cubes of three sums. */
const LUMINANCE = [
  [-0.04058018, 0.39633778, 0.21580376],
  [1.11225687, -0.10556135, -0.06385417],
  [-0.07167668, -0.08948418, -1.29148555],
] as const

const CONES = ["long", "medium", "short"] as const

/** The three sums, each its own variable: the label cubes them. */
function coneCss(role: ColorRole) {
  const l = `var(--${role}-fill)`
  const c = `var(--${role}-chroma)`
  const h = `${hueCss(role)} * 1deg`
  return Object.fromEntries(
    LUMINANCE.map(([, a, b], index) => [
      `${role}-${CONES[index]}`,
      `calc(${l} + ${c} * (${a} * cos(${h}) + ${b} * sin(${h})))`,
    ])
  )
}

/** The label switch, 0 for white and 1 for black, as CSS. */
function labelCss(role: ColorRole) {
  const luminance = LUMINANCE.map(([weight], index) => {
    const sum = `var(--${role}-${CONES[index]})`
    return `${weight} * ${sum} * ${sum} * ${sum}`
  }).join(" + ")
  return `clamp(0, (${luminance} - ${LABEL_LUMINANCE}) * ${STEEP}, 1)`
}

/** Values the role's colours share: the fill's lightness and its label. */
function roleHelpers(role: ColorRole, mode: Mode) {
  const from = NEUTRAL_FILL[mode]
  return {
    [`${role}-fill`]: `calc(${from} + (var(--${role}-lightness) - ${from}) * min(1, var(--${role}-chroma) / ${FILL_RAMP}))`,
    ...(role === "secondary"
      ? {}
      : { ...coneCss(role), [`${role}-label`]: labelCss(role) }),
  }
}

/** A colour at most (light) or at least (dark) as light as the surfaces need. */
function solvedCss(role: ColorRole, mode: Mode, kind: "text" | "mark") {
  const l = `var(--${role}-fill)`
  const c = `var(--${role}-chroma)`
  const h = hueCss(role)
  const limit = `var(--role-${kind})`
  if (mode === "light") {
    // Lightness and chroma shrink together, which keeps the hue and the gamut.
    const scale = `min(1, ${limit} / ${l})`
    const { hue, reach, turn } = YELLOW
    const near = `max(0, 1 - max(${h} - ${hue}, ${hue} - ${h}) / ${reach})`
    return `oklch(min(${l}, ${limit}) calc(${c} * ${scale}) calc(${h} - ${turn} * (1 - ${scale}) * ${near}))`
  }
  if (kind === "mark") return `oklch(max(${l}, ${limit}) ${c} ${h})`
  const { chroma, extra, from, over, fade } = LIFTED_TEXT
  return `oklch(max(${l}, ${limit}) min(${c}, (${chroma} + ${extra} * clamp(0, (${l} - ${from}) / ${over}, 1)) * min(1, (1 - ${limit}) * ${fade})) ${h})`
}

function fillCss(role: ColorRole) {
  const label = `var(--${role}-label)`
  const state = (step: number) => {
    const { white, black } = STATE_TURN
    const turn = `${white} + ${round(black - white, 4)} * ${label}`
    return `oklch(calc(var(--${role}-fill) + ${step} * clamp(-1, (${turn} - var(--${role}-fill)) * ${STEEP}, 1)) var(--${role}-chroma) ${hueCss(role)})`
  }
  return {
    [role]: `oklch(var(--${role}-fill) var(--${role}-chroma) ${hueCss(role)})`,
    [`${role}-foreground`]: `oklch(calc(1 - ${label}) 0 0)`,
    [`${role}-hover`]: state(STATES.hover),
    [`${role}-press`]: state(STATES.press),
  }
}

/** A role's colours as CSS that follows its seed. */
export function roleCss(role: ColorRole, mode: Mode): Record<string, string> {
  const text = solvedCss(role, mode, "text")
  return {
    ...(role === "secondary"
      ? { "secondary-foreground": text }
      : fillCss(role)),
    [`${role}-text`]: text,
    [`${role}-mark`]: solvedCss(role, mode, "mark"),
    ...Object.fromEntries(
      Object.entries(roleSlots(role, mode)).map(([name, slot]) => [
        name,
        roleSlotCss(role, slot),
      ])
    ),
  }
}

// --- Literal colours ---------------------------------------------------------

type Oklch = { l: number; c: number; h: number; alpha?: number }

function slotValue(slot: Slot, color: RoleColor): Oklch {
  const ramp = Math.min(1, color.chroma / RAMP_CHROMA)
  const lerp = ([from, to]: readonly [number, number]) =>
    from + (to - from) * ramp
  const c =
    Math.min(color.chroma * slot.share, slot.cap ?? Infinity) *
    (ramps(slot) ? ramp : 1)
  return {
    l: round(lerp(slot.l), 4),
    c: round(c, 4),
    h: c === 0 ? 0 : round(color.hue, 2),
    ...(slot.alpha ? { alpha: round(lerp(slot.alpha), 3) } : {}),
  }
}

function formatOklch({ l, c, h, alpha }: Oklch) {
  const base = c === 0 ? `${l} 0 0` : `${l} ${c} ${h}`
  return alpha === undefined ? `oklch(${base})` : `oklch(${base} / ${alpha})`
}

/** A slot as a literal colour for one hue and chroma. */
export function colorSlotLiteral(slot: Slot, color: RoleColor) {
  return formatOklch(slotValue(slot, color))
}

/** A slot as a literal colour for one setting of a role. */
export function roleSlotLiteral(role: ColorRole, slot: Slot, color: RoleColor) {
  return colorSlotLiteral(slot, { ...color, hue: roleHue(role, color.hue) })
}

/** The seed as the fill draws it: neutral at no chroma, itself from FILL_RAMP. */
function fillValue(mode: Mode, color: RoleColor): Oklch {
  const from = NEUTRAL_FILL[mode]
  const ramp = Math.min(1, color.chroma / FILL_RAMP)
  return {
    l: from + (roleLightness(color) - from) * ramp,
    c: color.chroma,
    h: color.hue,
  }
}

function hasBlackLabel({ l, c, h }: Oklch) {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const luminance = LUMINANCE.reduce(
    (sum, [weight, onA, onB]) => sum + weight * (l + onA * a + onB * b) ** 3,
    0
  )
  return luminance > LABEL_LUMINANCE
}

function solvedValue(
  mode: Mode,
  kind: "text" | "mark",
  fill: Oklch,
  surface: SurfaceTint | undefined
): Oklch {
  const { l, c, h } = fill
  const limit = ROLE_LIGHTNESS[mode][kind](surfaceLightness(mode, surface))
  if (mode === "light") {
    const scale = Math.min(1, limit / l)
    const { hue, reach, turn } = YELLOW
    const near = Math.max(0, 1 - Math.abs(h - hue) / reach)
    return {
      l: Math.min(l, limit),
      c: c * scale,
      h: h - turn * (1 - scale) * near,
    }
  }
  if (kind === "mark") return { l: Math.max(l, limit), c, h }
  const { chroma, extra, from, over, fade } = LIFTED_TEXT
  const room = Math.min(1, Math.max(0, (l - from) / over))
  const cap = (chroma + extra * room) * Math.min(1, (1 - limit) * fade)
  return { l: Math.max(l, limit), c: Math.min(c, cap), h }
}

const literal = ({ l, c, h }: Oklch) => {
  const chroma = round(c, 4)
  return formatOklch({
    l: round(l, 4),
    c: chroma,
    h: chroma === 0 ? 0 : round(h, 2),
  })
}

/**
 * A role's colours as literals for one seed. Text and marks also depend on how
 * light the surfaces are, so pass the surface when it isn't the default.
 */
export function roleLiterals(
  role: ColorRole,
  mode: Mode,
  color: RoleColor,
  surface?: SurfaceTint
): Record<string, string> {
  const inRange = { ...color, hue: roleHue(role, color.hue) }
  const fill = fillValue(mode, inRange)
  const isBlack = hasBlackLabel(fill)
  const direction =
    fill.l < (isBlack ? STATE_TURN.black : STATE_TURN.white) ? 1 : -1
  const state = (step: number) =>
    literal({ ...fill, l: fill.l + step * direction })
  const text = literal(solvedValue(mode, "text", fill, surface))

  return {
    ...(role === "secondary"
      ? { "secondary-foreground": text }
      : {
          [role]: literal(fill),
          [`${role}-foreground`]: `oklch(${isBlack ? 0 : 1} 0 0)`,
          [`${role}-hover`]: state(STATES.hover),
          [`${role}-press`]: state(STATES.press),
        }),
    [`${role}-text`]: text,
    [`${role}-mark`]: literal(solvedValue(mode, "mark", fill, surface)),
    ...Object.fromEntries(
      Object.entries(roleSlots(role, mode)).map(([name, slot]) => [
        name,
        formatOklch(slotValue(slot, inRange)),
      ])
    ),
  }
}

// --- Strength -----------------------------------------------------------------
// The most chroma a hue can take at a lightness inside sRGB. The Colors page
// shows strength as a share of it.

const CHROMA_STEP = 0.0025
const CHROMA_LIMIT = 0.4

function inSrgb({ l, c, h }: Oklch) {
  return oklchToLinearRgb(l, c, h).every((v) => v >= -0.002 && v <= 1.002)
}

export function roleMaxChroma(hue: number, lightness = LEGACY_LIGHTNESS) {
  let chroma = 0
  while (chroma + CHROMA_STEP <= CHROMA_LIMIT) {
    const next = round(chroma + CHROMA_STEP, 4)
    if (!inSrgb({ l: lightness, c: next, h: hue })) break
    chroma = next
  }
  return chroma
}

/** Strength as a share of the seed's maximum, 0 to 1. */
export function roleStrength(color: RoleColor) {
  const max = roleMaxChroma(color.hue, roleLightness(color))
  return max === 0 ? 0 : Math.min(1, color.chroma / max)
}

/** How light a fill may be; past these no hue has colour left. */
export const ROLE_LIGHTNESS_RANGE = [0.25, 0.95] as const

/**
 * Parses a stored colour for a role: the hue moved into the role's range, the
 * chroma capped at that hue's maximum. Anything invalid is the role's default.
 */
export function normalizeRoleColor(role: ColorRole, value: unknown): RoleColor {
  const fallback = ROLE_DEFAULTS[role]
  if (!value || typeof value !== "object") return fallback
  const hue = "hue" in value ? value.hue : undefined
  const chroma = "chroma" in value ? value.chroma : undefined
  const stored = "lightness" in value ? value.lightness : undefined
  if (typeof hue !== "number" || typeof chroma !== "number") return fallback
  if (!Number.isFinite(hue) || !Number.isFinite(chroma)) return fallback
  const [darkest, lightest] = ROLE_LIGHTNESS_RANGE
  const lightness =
    typeof stored === "number" && Number.isFinite(stored)
      ? round(Math.min(lightest, Math.max(darkest, stored)), 4)
      : LEGACY_LIGHTNESS
  const normalizedHue = round(roleHue(role, hue), 2)
  // One step past the maximum still draws as sRGB's own edge, so a colour on
  // that edge (#ffd400) keeps its exact chroma.
  const max = roleMaxChroma(normalizedHue, lightness) + CHROMA_STEP
  return {
    hue: normalizedHue,
    chroma: round(Math.min(max, Math.max(0, chroma)), 4),
    lightness,
  }
}

export function sameRoleColor(a: RoleColor, b: RoleColor) {
  return (
    (a.chroma === 0 && b.chroma === 0) ||
    (a.hue === b.hue &&
      a.chroma === b.chroma &&
      roleLightness(a) === roleLightness(b))
  )
}

/** The role's light fill as hex, for swatches and colour inputs. */
export function roleToHex(color: RoleColor) {
  const { l, c, h } = fillValue("light", color)
  return oklchToHex(l, c, h)
}

// --- Tokens for the registry ---------------------------------------------------
// shadcn already owns five of these names. The foundations never define them
// (installing them must not overwrite a project's palette, AGENTS.md contract
// item 4): the `fabricator` preset writes them as literal colours at the
// defaults, and a project that sets its roles points them at the recipe
// (ROLE_PALETTE_LINKS), as the website and the Colors page do.

export const SHADCN_ROLE_TOKENS = [
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "destructive",
] as const

const isShadcnToken = (name: string) =>
  (SHADCN_ROLE_TOKENS as readonly string[]).includes(name)

function foundationTokens(mode: Mode) {
  return Object.fromEntries(
    COLOR_ROLES.flatMap((role) =>
      Object.entries(roleCss(role, mode)).filter(
        ([name]) => !isShadcnToken(name)
      )
    )
  )
}

/** The variables of the roles that differ from their default. */
export function roleSeeds(colors: Record<ColorRole, RoleColor>) {
  const changed = COLOR_ROLES.filter(
    (role) => !sameRoleColor(colors[role], ROLE_DEFAULTS[role])
  )
  const all = roleVariables(colors)
  return Object.fromEntries(
    changed.flatMap((role) =>
      ["hue", "chroma", "lightness"].map((part) => {
        const name = `${role}-${part}`
        return [name, all[name]!]
      })
    )
  )
}

/** The variables that set each role, at their defaults. */
export function roleVariables(
  colors: Record<ColorRole, RoleColor> = ROLE_DEFAULTS
) {
  return Object.fromEntries(
    COLOR_ROLES.flatMap((role) => [
      [`${role}-hue`, String(colors[role].hue)],
      [`${role}-chroma`, String(colors[role].chroma)],
      [`${role}-lightness`, String(roleLightness(colors[role]))],
    ])
  )
}

function helperVariables(mode: Mode) {
  return Object.assign(
    {},
    ...COLOR_ROLES.map((role) => roleHelpers(role, mode))
  )
}

/** cssVars for the foundations item: Tailwind colours plus light/dark values. */
export const ROLE_CSS_VARS = {
  theme: Object.fromEntries(
    Object.keys(foundationTokens("light")).map((name) => [
      `color-${name}`,
      `var(--${name})`,
    ])
  ),
  light: {
    ...roleVariables(),
    ...helperVariables("light"),
    ...foundationTokens("light"),
  },
  dark: { ...helperVariables("dark"), ...foundationTokens("dark") },
}

// The shadcn names, plus the sidebar's copies of primary.
type PaletteToken =
  | (typeof SHADCN_ROLE_TOKENS)[number]
  | "sidebar-primary"
  | "sidebar-primary-foreground"

function paletteEntries(
  tokens: Record<string, string>
): Record<PaletteToken, string> {
  return {
    primary: tokens.primary!,
    "primary-foreground": tokens["primary-foreground"]!,
    secondary: tokens.secondary!,
    "secondary-foreground": tokens["secondary-foreground"]!,
    destructive: tokens.destructive!,
    "sidebar-primary": tokens.primary!,
    "sidebar-primary-foreground": tokens["primary-foreground"]!,
  }
}

function allRoleCss(mode: Mode) {
  return Object.assign({}, ...COLOR_ROLES.map((role) => roleCss(role, mode)))
}

function allRoleLiterals(mode: Mode, colors: Record<ColorRole, RoleColor>) {
  return Object.assign(
    {},
    ...COLOR_ROLES.map((role) => roleLiterals(role, mode, colors[role]))
  )
}

/** The shadcn role tokens pointed at the recipe, so they follow the roles. */
export const ROLE_PALETTE_LINKS = {
  light: paletteEntries(allRoleCss("light")),
  dark: paletteEntries(allRoleCss("dark")),
}

/** The shadcn role tokens as literal colours, for the `fabricator` preset. */
export function rolePalette(
  mode: Mode,
  colors: Record<ColorRole, RoleColor> = ROLE_DEFAULTS
) {
  return paletteEntries(allRoleLiterals(mode, colors))
}

function round(value: number, digits: number) {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}
