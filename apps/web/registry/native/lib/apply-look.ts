import { Uniwind } from "uniwind"

import type { FabricatorLook } from "@/registry/fabricator/look"
import { getNativeRuntimeVariables } from "@/registry/fabricator/native-theme"
import {
  DEFAULT_THEME,
  mergeTheme,
  type Theme,
  type ThemeInput,
} from "@/registry/fabricator/theme"

type NativeVariables = Record<string, string | number>

/** A look's sizes on this device: `look` is undefined while the stylesheet's is drawn. */
type FitSizes = (look: Theme | undefined) => NativeVariables | null

let applied: Theme | undefined
let fitSizes: FitSizes | undefined
/** What the last fit wrote, to know whether the theme still has it. */
let fitted: NativeVariables | null = null
const listeners = new Set<() => void>()

/** Changes the app's whole look at runtime: surface, roles, shape, density, motion. */
export function applyLook(look: FabricatorLook) {
  applied = look
  fitted = fitSizes?.(look) ?? null
  for (const mode of ["light", "dark"] as const) {
    Uniwind.updateCSSVariables(mode, {
      ...getNativeRuntimeVariables(mode, look),
      ...fitted,
    })
  }
  writeSizes(Uniwind.themes.filter((name) => !/^(light|dark)$/.test(name)))
  for (const listener of listeners) listener()
}

/** Changes part of the look; what `patch` leaves out keeps its value. */
export function patchLook(patch: ThemeInput) {
  applyLook(mergeTheme(getAppliedLook(), patch))
}

/** The look last applied (FabricatorRoot's `theme`, applyLook or patchLook), or the default. */
export function getAppliedLook(): Theme {
  return applied ?? DEFAULT_THEME
}

export function subscribeToLook(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function writeSizes(themes: typeof Uniwind.themes) {
  if (!fitted) return
  for (const theme of themes) Uniwind.updateCSSVariables(theme, fitted)
}

function isFitDrawn() {
  return Object.entries(fitted ?? {}).every(
    ([name, value]) => Uniwind.getCSSVariable(name) === value
  )
}

/**
 * Fits every look to this device from here on, and the one on screen now.
 * FabricatorRoot calls it. The sizes go into the theme itself: in a
 * ScopedVariables around the app, every token read would copy them all, and
 * the key of every class it resolves would hold them all.
 */
export function fitLook(fit: FitSizes) {
  fitSizes = fit
  const isLost = !isFitDrawn()
  // A stylesheet reloaded in development takes the whole look with it.
  if (isLost && applied) return applyLook(applied)
  const next = fit(applied)
  if (!isLost && JSON.stringify(next) === JSON.stringify(fitted)) return
  fitted = next
  writeSizes(Uniwind.themes)
}
