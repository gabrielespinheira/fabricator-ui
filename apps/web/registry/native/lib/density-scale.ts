// What a control's `size` means on a device held in the hand, and which rung of the
// scale a device starts on. No React Native imports, so it stays testable anywhere.

import {
  CONTROL_SIZES,
  DENSITIES,
  type Density as DensityTokens,
  DENSITY_ICON_MIN,
  type DensityName,
  getNativeDensity,
  isDensityName,
  TOUCH_DENSITY,
} from "@/registry/fabricator/density"
import { getDensityVariables } from "@/registry/fabricator/density-variables"
import {
  getNativeRadiusVariables,
  type RadiusSize,
} from "@/registry/fabricator/radius"

/** The touch target a control reaches, with `hitSlop` where it's drawn smaller. */
const TOUCH_TARGET = 44

/** Where a window stops being a phone: the App Shell changes layout here too. */
export const TABLET_MIN_WIDTH = 768

// Keep the old phone Compact height, but bring the type, glyphs and page
// insets down too. The 28 step fits inside a control with 4pt on each side.
export const PHONE_DENSITY: DensityTokens = {
  ...CONTROL_SIZES.lg,
  code: "default",
  unit: 4.25,
  space: {
    ...DENSITIES.default.space,
    20: 22,
    24: 26,
    28: 32,
    30: 36,
    32: 36,
    36: 40,
    40: 44,
    48: 52,
  },
  icon: DENSITIES.default.icon,
}

// The website's Default sizes, with Compact's code: code follows the density's
// name on every device (CODE_SCALE), and here the sizes come from another one.
export const PHONE_SMALL_DENSITY: DensityTokens = {
  ...DENSITIES.default,
  code: "compact",
}

// Tablet rows match the controls. Keep the compact and spacious steps
// distinct from the phone's so a control can recover its scale by height.
export const TABLET_DENSITY: DensityTokens = {
  ...DENSITIES.default,
  space: { ...DENSITIES.default.space, 28: 30, 30: 38, 32: 34, 36: 38 },
  text: { 11: 12, 12: 12, 13: 14, 14: 15, 16: 16, 24: 24, 32: 32 },
}

export const TABLET_SMALL_DENSITY: DensityTokens = {
  ...CONTROL_SIZES.sm,
  unit: 3.6,
  space: { ...DENSITIES.compact.space, 30: 34 },
  text: { ...CONTROL_SIZES.sm.text, 11: 12 },
}

export const TABLET_LARGE_DENSITY: DensityTokens = {
  ...CONTROL_SIZES.lg,
  unit: 4.5,
  space: {
    ...DENSITIES.spacious.space,
    28: 34,
    30: 42,
    32: 38,
    36: 42,
    40: 46,
    48: 52,
  },
}

/** One more step for a large control in a spacious region. */
export const LARGE_DENSITY: DensityTokens = {
  typeRung: 4,
  code: "spacious",
  unit: 5.5,
  space: {
    ...TOUCH_DENSITY.space,
    16: 22,
    20: 26,
    24: 30,
    28: 40,
    30: 42,
    32: 44,
    36: 48,
    40: 52,
    48: 60,
  },
  text: { 11: 13, 12: 14, 13: 16, 14: 17, 16: 20, 24: 30, 32: 40 },
  icon: { 12: 16, 14: 18, 16: 20, 18: 22, 20: 24 },
}

const NATIVE_DENSITIES = {
  phone: PHONE_DENSITY,
  "phone-sm": PHONE_SMALL_DENSITY,
  large: LARGE_DENSITY,
  tablet: TABLET_DENSITY,
  "tablet-sm": TABLET_SMALL_DENSITY,
  "tablet-lg": TABLET_LARGE_DENSITY,
} as const

export type SizeDensity = DensityName | keyof typeof NATIVE_DENSITIES

export function getDensityTokens(density: SizeDensity): DensityTokens {
  return density in NATIVE_DENSITIES
    ? NATIVE_DENSITIES[density as keyof typeof NATIVE_DENSITIES]
    : getNativeDensity(density as DensityName)
}

const CONTROL_HEIGHTS = new Map<number, SizeDensity>([
  [CONTROL_SIZES.sm.space[36], "compact"],
  [TABLET_SMALL_DENSITY.space[36], "tablet-sm"],
  [TABLET_DENSITY.space[36], "tablet"],
  [PHONE_DENSITY.space[36], "phone"],
  [TOUCH_DENSITY.space[36], "spacious"],
  [TABLET_LARGE_DENSITY.space[36], "tablet-lg"],
  [LARGE_DENSITY.space[36], "large"],
])

/**
 * Which density a control height belongs to: what `--density-36` says it's in.
 * A phone's Compact reads as `default`, whose sizes it shares.
 */
export function getDensityName(controlHeight: number): SizeDensity {
  return CONTROL_HEIGHTS.get(controlHeight) ?? "default"
}

const isTabletRung = (density: SizeDensity) =>
  density === "tablet" || density === "tablet-sm" || density === "tablet-lg"

const DEVICE_RUNGS: Record<
  "phone" | "tablet",
  Record<DensityName, SizeDensity>
> = {
  phone: { compact: "phone-sm", default: "phone", spacious: "spacious" },
  tablet: { compact: "tablet-sm", default: "tablet", spacious: "tablet-lg" },
}

/**
 * The rung a device takes in place of its look's density, if any. A window
 * narrower than a tablet (Split View) is a phone's.
 */
export function getDeviceDensity(
  density: SizeDensity,
  windowWidth: number
): SizeDensity | undefined {
  if (!isDensityName(density)) return undefined
  const device = windowWidth >= TABLET_MIN_WIDTH ? "tablet" : "phone"
  return DEVICE_RUNGS[device][density]
}

// Step relative to the region, including at Compact and Spacious. Only
// nested size overrides at the outer limits can land on the same step.
const CONTROL_STEPS: Record<SizeDensity, Record<"sm" | "lg", SizeDensity>> = {
  compact: { sm: "compact", lg: "default" },
  default: { sm: "compact", lg: "phone" },
  "phone-sm": { sm: "compact", lg: "phone" },
  phone: { sm: "default", lg: "spacious" },
  spacious: { sm: "phone", lg: "large" },
  large: { sm: "spacious", lg: "large" },
  "tablet-sm": { sm: "compact", lg: "tablet" },
  tablet: { sm: "tablet-sm", lg: "tablet-lg" },
  "tablet-lg": { sm: "tablet", lg: "large" },
}

export function getSizeDensity(
  size: string | null | undefined,
  around: SizeDensity
): SizeDensity | undefined {
  return size === "sm" || size === "lg"
    ? CONTROL_STEPS[around][size]
    : undefined
}

/**
 * The fixed floor below `sm`, which a tablet's distance takes a step up. Its
 * icon keeps the proportion `sm` gives its own (16 in 28), so it's the one
 * place a component's icon goes under the 16pt floor: 14pt in 24pt beside
 * 12pt text. A trailing icon draws a step smaller, as at every other size.
 */
export function getXsSize(around: SizeDensity) {
  const isTablet = isTabletRung(around)
  return {
    height: isTablet ? 28 : 24,
    icon: isTablet ? DENSITY_ICON_MIN : DENSITY_ICON_MIN - 2,
    smallIcon: isTablet ? DENSITY_ICON_MIN - 2 : DENSITY_ICON_MIN - 4,
  }
}

/** The `hitSlop` that takes a control this tall to a full touch target. */
export function getTouchSlop(height: number) {
  return Math.max(0, Math.ceil((TOUCH_TARGET - height) / 2))
}

/**
 * What FabricatorRoot scopes for this window, or null where the device keeps the
 * look's density: the device's sizes, and the look's corners at those sizes, so a
 * control keeps its proportions at every height.
 */
export function getDeviceVariables(
  base: SizeDensity,
  radius: RadiusSize,
  windowWidth: number
) {
  const density = getDeviceDensity(base, windowWidth)
  if (!density) return null
  const tokens = getDensityTokens(density)
  return {
    ...getDensityVariables(tokens),
    ...getNativeRadiusVariables(radius, tokens),
  }
}
