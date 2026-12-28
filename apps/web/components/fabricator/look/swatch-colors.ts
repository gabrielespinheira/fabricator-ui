import type * as React from "react"

import { type RoleColor, roleLiterals } from "@/registry/fabricator/color-roles"
import {
  surfaceLadder,
  type SurfaceTint,
  tintToGradient,
} from "@/registry/fabricator/surface-tint"

/**
 * A swatch drawn in the colour the site actually paints, in either theme.
 * Spread `style` on the element, add `className`, and paint it with
 * `var(--swatch)`: CSS picks the theme, so nothing waits for hydration.
 */
export type ThemedSwatch = {
  style: React.CSSProperties
  className: string
  color: string
}

const SWATCH_CLASS_NAME =
  "[--swatch:var(--swatch-light)] dark:[--swatch:var(--swatch-dark)]"

function themedSwatch(light: string, dark: string): ThemedSwatch {
  return {
    style: {
      "--swatch-light": light,
      "--swatch-dark": dark,
    } as React.CSSProperties,
    className: SWATCH_CLASS_NAME,
    color: "var(--swatch)",
  }
}

/** A surface as a small dot: its light page beside its dark one. */
export function tintDot(tint: SurfaceTint) {
  const pages = tintToGradient(tint)
  return themedSwatch(pages, pages)
}

/** The primary role's fill: what a primary button is painted. */
export function primarySwatch(color: RoleColor) {
  return themedSwatch(
    roleLiterals("primary", "light", color).primary,
    roleLiterals("primary", "dark", color).primary
  )
}

/** The page background a surface tint makes. */
export function surfaceSwatch(tint: SurfaceTint) {
  return themedSwatch(
    surfaceLadder("light", tint)[0],
    surfaceLadder("dark", tint)[0]
  )
}
