import { Uniwind } from "uniwind"

import type { FabricatorLook } from "@/registry/fabricator/look"
import { getNativeRuntimeVariables } from "@/registry/fabricator/native-theme"
import {
  DEFAULT_THEME,
  mergeTheme,
  type Theme,
  type ThemeInput,
} from "@/registry/fabricator/theme"

let applied: Theme = DEFAULT_THEME
const listeners = new Set<() => void>()

/** Changes the app's whole look at runtime: surface, roles, shape, density, motion. */
export function applyLook(look: FabricatorLook) {
  applied = look
  Uniwind.updateCSSVariables("light", getNativeRuntimeVariables("light", look))
  Uniwind.updateCSSVariables("dark", getNativeRuntimeVariables("dark", look))
  for (const listener of listeners) listener()
}

/** Changes part of the look; what `patch` leaves out keeps its value. */
export function patchLook(patch: ThemeInput) {
  applyLook(mergeTheme(applied, patch))
}

/** The look last applied (FabricatorRoot's `theme`, applyLook or patchLook), or the default. */
export function getAppliedLook(): Theme {
  return applied
}

export function subscribeToLook(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
