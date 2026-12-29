// Fabricator density: how much room the components take.
//
// Three densities set the same tokens: compact (dashboards, toolbars, dense
// tables), default (apps) and spacious (websites and landing pages). Default
// is the one in :root; `data-density="<name>"` on <html> or on any element
// switches everything inside it, and the `density-<name>` utilities do the
// same from a class (so `md:density-spacious` works). A component's
// `size="sm"` and `size="lg"` have their own scale (CONTROL_SIZES).
//
// Components size themselves with the tokens, never fixed pixels. Every token
// is named after its default value: `h-(--density-36)` is 36px at default,
// 34px compact and 38px spacious (44px on a touch screen); `px-(--density-16)`, `gap-(--density-6)`,
// `text-(length:--density-text-13)` and `size-(--density-icon-16)` work the
// same way, except that a component's own icons are never drawn under 16px:
// `--density-icon-16` and up are floored there (the extra-small Button,
// a fixed 24px floor, pins its own at 14px). The small steps may go
// below it, for auxiliary icons that serve something else: `--density-icon-14`
// beside a label (a trailing chevron, a reply's actions, a row's remove) and
// `--density-icon-12` in a caption-size header or row (a file header's
// chevron and open button). They are CSS variables rather than theme keys,
// so class merging (cn) knows them: a consumer's `h-12` still replaces
// `h-(--density-36)`.
//
// Density changes room, never size, but for code: a block of it goes from 14px
// to 16px with its line. Text and icons are the same at all three,
// controls move by 2px (34, 36, 38) and space by about 15%: 24px between a
// page's bands is 20 or 28. Text that changes with the density makes one look
// too small and the other too big.
//
// `--density-<px>` sizes a component: its height, its padding, the gaps
// between its parts. `--density-gap-<px>` spaces what is laid out around
// components (cards in a grid, fields in a form, the bands of a page) and is a
// multiple of the unit, so a 40px section gap moves by 6px where a 40px
// control moves by 2.
//
// `registry/fabricator/__tests__/density-usage.test.ts` fails on fixed
// control sizes in the style maps.

import type { CssObject } from "@/registry/fabricator/css-object"
import { RADIUS_ROLE_VARS } from "@/registry/fabricator/radius"
import {
  type CodeStep,
  getWebTypeVariables,
  type TypeRung,
} from "@/registry/fabricator/type-scale"

export const DENSITY_NAMES = ["compact", "default", "spacious"] as const

export type DensityName = (typeof DENSITY_NAMES)[number]

export const DEFAULT_DENSITY: DensityName = "default"

export function isDensityName(value: unknown): value is DensityName {
  return DENSITY_NAMES.some((name) => name === value)
}

/** Spacing and size steps, named by their default size in px. */
export const DENSITY_SPACE_STEPS = [
  2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 30, 32, 36, 40, 48,
] as const

/** Layout gaps, named by their default size in px: multiples of the unit. */
export const DENSITY_GAP_STEPS = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64] as const

/** Text sizes, named by their default size in px. */
export const DENSITY_TEXT_STEPS = [11, 12, 13, 14, 16, 24, 32] as const

/** Icon sizes, named by their default size in px. */
export const DENSITY_ICON_STEPS = [12, 14, 16, 18, 20] as const

/**
 * The smallest icon a component draws for itself (`--density-icon-16` and up),
 * in px, at any density: smaller glyphs stop reading on a control.
 */
export const DENSITY_ICON_MIN = 16

export type DensitySpaceStep = (typeof DENSITY_SPACE_STEPS)[number]
export type DensityTextStep = (typeof DENSITY_TEXT_STEPS)[number]
export type DensityIconStep = (typeof DENSITY_ICON_STEPS)[number]

export type Density = {
  typeRung: TypeRung
  /** The step code is set in (CODE_SCALE), apart from the text's. */
  code: CodeStep
  /** The px a 4px step of layout space becomes (`--density-gap-*`). */
  unit: number
  /** Px per spacing step. */
  space: Record<DensitySpaceStep, number>
  /** Px per text step. */
  text: Record<DensityTextStep, number>
  /** Px per icon step. */
  icon: Record<DensityIconStep, number>
}

export const DENSITIES: Record<DensityName, Density> = {
  // The same text and icons with less room: 34px controls.
  compact: {
    typeRung: 1,
    code: "compact",
    unit: 3.4,
    space: {
      2: 2,
      4: 4,
      6: 5,
      8: 7,
      10: 9,
      12: 10,
      14: 12,
      16: 14,
      20: 18,
      24: 22,
      28: 26,
      30: 28,
      32: 30,
      36: 34,
      40: 38,
      48: 46,
    },
    text: { 11: 11, 12: 12, 13: 13, 14: 14, 16: 16, 24: 24, 32: 32 },
    icon: { 12: 12, 14: 14, 16: 16, 18: 18, 20: 20 },
  },
  // 36px controls, 15px text: Fabricator's own sizes.
  default: {
    typeRung: 1,
    code: "default",
    unit: 4,
    space: {
      2: 2,
      4: 4,
      6: 6,
      8: 8,
      10: 10,
      12: 12,
      14: 14,
      16: 16,
      20: 20,
      24: 24,
      28: 28,
      30: 30,
      32: 32,
      36: 36,
      40: 40,
      48: 48,
    },
    text: { 11: 11, 12: 12, 13: 13, 14: 14, 16: 16, 24: 24, 32: 32 },
    icon: { 12: 12, 14: 14, 16: 16, 18: 18, 20: 20 },
  },
  // The same text and icons with more room: 38px controls.
  spacious: {
    typeRung: 1,
    code: "spacious",
    unit: 4.6,
    space: {
      2: 2,
      4: 4,
      6: 7,
      8: 9,
      10: 11,
      12: 14,
      14: 16,
      16: 18,
      20: 22,
      24: 26,
      28: 30,
      30: 32,
      32: 34,
      36: 38,
      40: 42,
      48: 50,
    },
    text: { 11: 11, 12: 12, 13: 13, 14: 14, 16: 16, 24: 24, 32: 32 },
    icon: { 12: 12, 14: 14, 16: 16, 18: 18, 20: 20 },
  },
}

export type ControlSize = "sm" | "lg"

/**
 * What a component's `size` pins it to, whatever the density around it
 * (`control-sm`, `control-lg`). A size changes the control itself, text
 * included, so it moves further than a density: 32px with 14px text, or 40px
 * with 16px.
 */
export const CONTROL_SIZES: Record<ControlSize, Density> = {
  sm: {
    typeRung: 0,
    code: "compact",
    unit: 3,
    space: {
      // A hairline gap between joined parts: the same 2px in every density.
      2: 2,
      4: 3,
      6: 4,
      8: 6,
      10: 8,
      12: 9,
      14: 11,
      16: 12,
      20: 16,
      24: 20,
      28: 26,
      30: 28,
      32: 28,
      36: 32,
      40: 36,
      48: 44,
    },
    text: { 11: 11, 12: 12, 13: 13, 14: 13, 16: 15, 24: 22, 32: 28 },
    icon: { 12: 12, 14: 14, 16: 16, 18: 16, 20: 18 },
  },
  lg: {
    typeRung: 2,
    code: "spacious",
    unit: 5,
    space: {
      2: 2,
      4: 5,
      6: 8,
      8: 10,
      10: 12,
      12: 15,
      14: 17,
      16: 20,
      20: 24,
      24: 28,
      28: 30,
      30: 34,
      32: 36,
      36: 40,
      40: 44,
      48: 52,
    },
    text: { 11: 12, 12: 13, 13: 14, 14: 15, 16: 18, 24: 26, 32: 36 },
    icon: { 12: 12, 14: 14, 16: 18, 18: 20, 20: 22 },
  },
}

/**
 * A finger's size: 44pt controls (Apple's touch target) and iOS's 17pt body.
 * It is the Spacious setting on a React Native phone
 * (registry/native/lib/density-scale.ts). The website never uses it.
 */
export const TOUCH_DENSITY: Density = {
  typeRung: 3,
  code: "spacious",
  unit: 5,
  space: {
    2: 2,
    4: 4,
    6: 8,
    8: 10,
    10: 12,
    12: 14,
    14: 16,
    16: 20,
    20: 24,
    24: 28,
    28: 36,
    30: 38,
    32: 40,
    36: 44,
    40: 48,
    48: 56,
  },
  text: { 11: 12, 12: 13, 13: 15, 14: 16, 16: 18, 24: 28, 32: 36 },
  icon: { 12: 14, 14: 16, 16: 18, 18: 20, 20: 22 },
}

/**
 * The tokens a density name means in a React Native app, where `compact` is
 * also what a control's `size="sm"` takes.
 */
export function getNativeDensity(name: DensityName): Density {
  if (name === "spacious") return TOUCH_DENSITY
  return name === "compact" ? CONTROL_SIZES.sm : DENSITIES[name]
}

const toRem = (px: number) => `${px / 16}rem`

/**
 * The stroke, in grid units, an icon of `px` pixels draws when none is
 * given: Fabricator Icons' `getAutoStrokeWidth` for its 1.75 stroke, written
 * out because this file also ships to apps without the web icon package
 * (density.test.ts holds them equal). CSS can't divide by the size, so the
 * style maps read it per icon step from `--density-icon-stroke-<step>`.
 */
export function getIconStroke(px: number) {
  return Number(((1.75 * 4 * (px + 18)) / (7 * px)).toFixed(3))
}

/** A layout gap in whole px: the step's number of 4px units, at this density's unit. */
export function getDensityGap(
  density: Density,
  step: (typeof DENSITY_GAP_STEPS)[number]
) {
  return Math.round((step / 4) * density.unit)
}

/** A density's tokens, keyed by name without the `--`. */
export function toDensityVars(density: Density): Record<string, string> {
  return {
    ...getWebTypeVariables(density.typeRung, density.code),
    ...Object.fromEntries(
      DENSITY_SPACE_STEPS.map((step) => [
        `density-${step}`,
        toRem(density.space[step]),
      ])
    ),
    ...Object.fromEntries(
      DENSITY_GAP_STEPS.map((step) => [
        `density-gap-${step}`,
        toRem(getDensityGap(density, step)),
      ])
    ),
    ...Object.fromEntries(
      DENSITY_TEXT_STEPS.map((step) => [
        `density-text-${step}`,
        `${density.text[step]}px`,
      ])
    ),
    ...Object.fromEntries(
      DENSITY_ICON_STEPS.map((step) => [
        `density-icon-${step}`,
        toRem(density.icon[step]),
      ])
    ),
    ...Object.fromEntries(
      DENSITY_ICON_STEPS.map((step) => [
        `density-icon-stroke-${step}`,
        String(getIconStroke(density.icon[step])),
      ])
    ),
  }
}

const vars = (entries: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(entries).map(([name, value]) => [`--${name}`, value])
  )

// Under a finger, controls take Apple's and WCAG's 44px target, with the rows
// and segments that sit beside and inside them. Text and space stay.
const getTouchVars = (density: Density) => {
  const steps = {
    28: 44 - 2 * density.space[4],
    30: 38,
    32: 40,
    36: 44,
    40: 48,
    48: 56,
  }
  return vars(
    Object.fromEntries(
      Object.entries(steps).map(([step, px]) => [`density-${step}`, toRem(px)])
    )
  )
}

// A scope's tokens plus the corner roles, which derive from its control
// height and must be declared again where it changes (radius.ts).
const scopeVars = (density: Density, isTouchSized = false): CssObject => ({
  ...vars({ ...toDensityVars(density), ...RADIUS_ROLE_VARS }),
  ...(isTouchSized
    ? { "@media (pointer: coarse)": getTouchVars(density) }
    : {}),
})

/**
 * Density switches and utilities, in the shape of a registry item's `css`
 * field. The selectors are one notch more specific than :root, so they win
 * on <html>, and plain attribute selectors anywhere else.
 */
export const DENSITY_CSS: CssObject = {
  ...Object.fromEntries(
    DENSITY_NAMES.map((name) => [
      `:root[data-density="${name}"], [data-density="${name}"]`,
      scopeVars(DENSITIES[name], name === "spacious"),
    ])
  ),
  ...Object.fromEntries(
    DENSITY_NAMES.map((name) => [
      `@utility density-${name}`,
      scopeVars(DENSITIES[name], name === "spacious"),
    ])
  ),
  "@utility control-sm": scopeVars(CONTROL_SIZES.sm),
  "@utility control-lg": scopeVars(CONTROL_SIZES.lg, true),
}

/** The default density's tokens, for :root. */
export const DENSITY_ROOT_VARS: Record<string, string> = toDensityVars(
  DENSITIES[DEFAULT_DENSITY]
)
