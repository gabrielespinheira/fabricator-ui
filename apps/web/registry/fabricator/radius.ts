// Fabricator radius: the look's four sizes and the corner roles.
//
// A size (Small, Medium, Large, Extra large) sets each role's corner as
// `control height × ratio + base`. The control height is `--density-36`, so
// corners follow the density and a component's `size`. The roles:
//
// - control: single-line controls (button, input, select trigger, toggle).
// - surface: containers (popover, menu, dialog, alert, toast, App Shell inset).
// - panel:   large frames (sheet and drawer edges).
// - card:    cards, rounder than popups and equal to the panel at the default
//            density, so a grid of cards reads soft without loosening menus.
// - mark:    small parts (checkbox, kbd, tooltip, inline code).
//
// Layered corners stay concentric: an inner corner is the outer one minus the
// distance between the two edges (`--radius-nested` for a row in a `p-1`
// popup, `--radius-inner` for a part inside a control), and a wrapper hugging
// one control is the control's corner plus the distance (`--radius-wrap` for
// a track with `p-(--density-4)`). Other gaps write the same sum inline:
// `rounded-[calc(var(--radius-control)+var(--density-8))]`.
//
// Style maps write `rounded-(--radius-control)` and friends: CSS variables, so
// class merging (cn) still lets a consumer's `rounded-none` win. The roles are
// declared on :root and again in every density scope, because a variable is
// resolved where it is declared.
//
// Every size draws squircles: a superellipse `corner-shape` where the browser
// supports it (Chromium 139+, Electron), with radii scaled by
// SQUIRCLE_CORNER_SCALE, since a superellipse at the same radius reads tighter
// than a round corner. Elsewhere the base radii draw round. React Native draws
// iOS's continuous corners at the base radii (`borderCurve`), and round
// corners on Android. `__tests__/radius-usage.test.ts` fails on fixed radii in
// the style maps.

import type { CssObject } from "@/registry/fabricator/css-object"

export const RADIUS_SIZES = ["small", "medium", "large", "xlarge"] as const
export type RadiusSize = (typeof RADIUS_SIZES)[number]

export const DEFAULT_RADIUS_SIZE: RadiusSize = "medium"

/**
 * Names a radius also answers to: the shapes the sizes replaced (0.14), so a
 * theme, link or command written for them keeps working, and shadcn's
 * `radius=none`.
 */
const RADIUS_ALIASES: Record<string, RadiusSize> = {
  rounded: "medium",
  squircle: "medium",
  pill: "xlarge",
  none: "small",
}

/** The size a name asks for, or undefined when it isn't one. */
export function toRadiusSize(name: unknown): RadiusSize | undefined {
  const size = RADIUS_SIZES.find((candidate) => candidate === name)
  if (size) return size
  return typeof name === "string" && Object.hasOwn(RADIUS_ALIASES, name)
    ? RADIUS_ALIASES[name]
    : undefined
}

export const RADIUS_ROLES = [
  "control",
  "surface",
  "panel",
  "mark",
  "card",
] as const
export type RadiusRole = (typeof RADIUS_ROLES)[number]

/** A role's corner: `control height × ratio + base`, in px. */
export type RoleRadius = { ratio: number; base: number }

export const SIZE_RADII: Record<RadiusSize, Record<RadiusRole, RoleRadius>> = {
  // Almost square. A 6px container is the least that holds 2px rows 4px in.
  small: {
    control: { ratio: 1 / 12, base: 0 },
    surface: { ratio: 0, base: 6 },
    panel: { ratio: 0, base: 8 },
    mark: { ratio: 0, base: 2 },
    card: { ratio: 0.25, base: -1 },
  },
  // The proportions of Apple's controls and cards.
  medium: {
    control: { ratio: 0.25, base: 0 },
    surface: { ratio: 0, base: 14 },
    panel: { ratio: 0, base: 20 },
    mark: { ratio: 0, base: 5 },
    card: { ratio: 0.5, base: 2 },
  },
  // A clear step up in containers and cards, a smaller one in controls, which
  // have little room left before their ends meet.
  large: {
    control: { ratio: 0.31, base: 0 },
    surface: { ratio: 0, base: 17 },
    panel: { ratio: 0, base: 26 },
    mark: { ratio: 0, base: 5.5 },
    card: { ratio: 0.5, base: 8 },
  },
  // As round as a squircle control goes: scaled, 0.37 of the height is half
  // of it, so its ends meet without becoming a capsule's half circles.
  xlarge: {
    control: { ratio: 0.37, base: 0 },
    surface: { ratio: 0, base: 20 },
    panel: { ratio: 0, base: 32 },
    mark: { ratio: 0, base: 6 },
    card: { ratio: 0.5, base: 14 },
  },
}

/** shadcn's `--radius` per size, for a project's own `rounded-lg`. */
export const ROOT_RADIUS: Record<RadiusSize, string> = {
  small: "0.25rem",
  medium: "0.625rem",
  large: "0.75rem",
  xlarge: "0.875rem",
}

/**
 * The CSS curve of every corner. `squircle` (superellipse(2)) covers as much
 * of a corner as a circle about half its radius; superellipse(1.5) scaled by
 * 1.35 covers what a circle of the base radius does, eased into the edges like
 * Apple's continuous corners.
 */
export const SQUIRCLE_CORNER_SHAPE = "superellipse(1.5)"

/** How much larger a superellipse radius is than the round one it matches. */
export const SQUIRCLE_CORNER_SCALE = 1.35

/** The padding of menus, selects and other popups around their rows. */
export const POPUP_INSET = 4

/** A role's corner in px, before the squircle scale (what native draws). */
export function getRoleRadius(
  size: RadiusSize,
  role: RadiusRole,
  controlHeight: number
) {
  const { ratio, base } = SIZE_RADII[size][role]
  return controlHeight * ratio + base
}

/** The corner of a layer inside another: outer minus the gap, at least a mark. */
export function getNestedRadius({
  outer,
  inset,
  mark,
}: {
  outer: number
  inset: number
  mark: number
}) {
  return Math.max(mark, outer - inset)
}

/** The corner of a wrapper hugging one control: the control's plus the gap. */
export function getWrappingRadius({
  inner,
  inset,
}: {
  inner: number
  inset: number
}) {
  return inner + inset
}

/** Every corner in px for React Native, which has no calc(). */
export function getNativeRadii(
  size: RadiusSize,
  density: { space: { 4: number; 20: number; 24: number; 36: number } }
) {
  const height = density.space[36]
  const control = getRoleRadius(size, "control", height)
  const surface = getRoleRadius(size, "surface", height)
  const panel = getRoleRadius(size, "panel", height)
  const mark = getRoleRadius(size, "mark", height)
  const card = getRoleRadius(size, "card", height)
  return {
    control,
    surface,
    panel,
    mark,
    card,
    cardSmall: Math.max(surface, card - density.space[4]),
    cardInner: getNestedRadius({ outer: card, inset: density.space[4], mark }),
    nested: getNestedRadius({ outer: surface, inset: POPUP_INSET, mark }),
    inner: getNestedRadius({ outer: control, inset: density.space[4], mark }),
    wrap: getWrappingRadius({ inner: control, inset: density.space[4] }),
    // Chat Input's controls (chat-input.css has the website's formula).
    chatControl: Math.min(
      getWrappingRadius({ inner: control, inset: density.space[4] }),
      control * 1.5
    ),
    // Native's small buttons are the density's 24 at every density (the
    // website floors them at 24px), so their inset is the density's own.
    addon: getNestedRadius({
      outer: control,
      inset: (height - density.space[24]) / 2,
      mark,
    }),
    addonKey: getNestedRadius({
      outer: control,
      inset: (height - density.space[20]) / 2,
      mark,
    }),
  }
}

const NATIVE_RADIUS_VAR_NAMES: Record<string, string> = {
  cardSmall: "card-sm",
  cardInner: "card-inner",
  addonKey: "addon-key",
  chatControl: "chat-control",
}

/** `getNativeRadii` as the `--radius-*` variables native components read. */
export function getNativeRadiusVariables(
  size: RadiusSize,
  density: Parameters<typeof getNativeRadii>[1]
): Record<string, number> {
  return Object.fromEntries(
    Object.entries(getNativeRadii(size, density)).map(([role, value]) => [
      `--radius-${NATIVE_RADIUS_VAR_NAMES[role] ?? role}`,
      value,
    ])
  )
}

const px = (value: number) => `${value}px`

/** The variables a size sets on :root, keyed by name without the `--`. */
export function toRadiusVars(size: RadiusSize): Record<string, string> {
  return Object.fromEntries(
    RADIUS_ROLES.flatMap((role) => [
      [`radius-${role}-ratio`, String(SIZE_RADII[size][role].ratio)],
      [`radius-${role}-base`, px(SIZE_RADII[size][role].base)],
    ])
  )
}

/** The variables that differ from the default size, for a look's cssVars. */
export function toChangedRadiusVars(size: RadiusSize) {
  const defaults = toRadiusVars(DEFAULT_RADIUS_SIZE)
  return Object.fromEntries(
    Object.entries(toRadiusVars(size)).filter(
      ([name, value]) => defaults[name] !== value
    )
  )
}

/**
 * The role corners, resolved wherever they are declared: :root and every
 * density scope (density.ts adds them to its switches and utilities).
 */
export const RADIUS_ROLE_VARS: Record<string, string> = {
  ...Object.fromEntries(
    RADIUS_ROLES.map((role) => [
      `radius-${role}`,
      `calc((var(--density-36) * var(--radius-${role}-ratio, 0) + var(--radius-${role}-base, 0px)) * var(--radius-corner-scale, 1))`,
    ])
  ),
  // A row in a popup's `p-1`.
  "radius-nested": `max(var(--radius-mark), calc(var(--radius-surface) - ${px(POPUP_INSET)}))`,
  // A small part inside a control: an input group's button, a chip.
  "radius-inner":
    "max(var(--radius-mark), calc(var(--radius-control) - var(--density-4)))",
  // A small button in an input group (24px, never below 24px for touch),
  // centred in the frame: the control corner minus the inset it leaves.
  "radius-addon":
    "max(var(--radius-mark), calc(var(--radius-control) - (var(--density-36) - max(1.5rem, var(--density-24))) / 2))",
  // A keycap (20px) centred in an input group's frame.
  "radius-addon-key":
    "max(var(--radius-mark), calc(var(--radius-control) - (var(--density-36) - var(--density-20)) / 2))",
  // A track or group hugging controls with `p-(--density-4)`.
  "radius-wrap": "calc(var(--radius-control) + var(--density-4))",
  // A `size="sm"` card: its inset is one step smaller, so its corner is too.
  "radius-card-sm":
    "max(var(--radius-surface), calc(var(--radius-card) - var(--density-4)))",
  // The lifted panel inside a tray card's `p-(--density-4)` shell.
  "radius-card-inner":
    "max(var(--radius-mark), calc(var(--radius-card) - var(--density-4)))",
}

/**
 * The radius switch: `data-radius` on <html> or any element draws everything
 * inside it at that size. Each block redeclares the role corners, which
 * resolve where they're declared, so a nested switch works too. The selectors
 * are one notch more specific than :root, so they win on <html>.
 */
export const RADIUS_SWITCH_CSS: CssObject = Object.fromEntries(
  RADIUS_SIZES.map((size) => [
    `:root[data-radius="${size}"], [data-radius="${size}"]`,
    Object.fromEntries(
      Object.entries({
        ...toRadiusVars(size),
        radius: ROOT_RADIUS[size],
        ...RADIUS_ROLE_VARS,
      }).map(([name, value]) => [`--${name}`, value])
    ),
  ])
)

/**
 * The squircle for every element, in the base layer (a variable, so a project
 * can change the curve in one place). Round things (`rounded-full`) stay
 * circles.
 */
export const RADIUS_BASE_CSS: CssObject = {
  "*, ::before, ::after": {
    "corner-shape": `var(--corner-shape, ${SQUIRCLE_CORNER_SHAPE})`,
  },
  "[class*='rounded-full'], [class*='rounded-full']::before, [class*='rounded-full']::after":
    { "corner-shape": "round" },
}

/** Scales the roles only where `corner-shape` draws, so a fallback stays put. */
export const RADIUS_SUPPORTS_CSS: CssObject = {
  "@supports (corner-shape: squircle)": {
    ":root": { "--radius-corner-scale": String(SQUIRCLE_CORNER_SCALE) },
  },
}
