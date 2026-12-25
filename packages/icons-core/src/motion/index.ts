/**
 * Every animated icon's rig: a hero written for it, else its family's, else
 * one found in its parts, else the archetype for its kind of motion. See
 * CONTRIBUTING.md (Animated icons).
 */
import type { IconWeight } from "../runtime/types"
import { getUiIconData, type UiIcon } from "../ui-icons"
import { getArchetype } from "./archetypes"
import { type CompiledMotion, compileRig, type RigInput } from "./compile"
import { getFamilyRig } from "./families"
import { heroes } from "./heroes"
import { getPartRig } from "./parts"
import type { RigSpec } from "./spec"

export { compileRig, getUnits, PLAY_LIMITS, REST, RigError } from "./compile"
export type { CompiledMotion, RigInput, SplitDrawing } from "./compile"
export type { RigSpec } from "./spec"

const WEIGHTS: readonly IconWeight[] = ["outline", "fill", "duotone"]

export type RigSource = "hero" | "family" | "parts" | "archetype"

/** The icons whose animated version is its own component, not a rig. */
export function hasOwnAnimation(icon: Pick<UiIcon, "motion">) {
  return (
    icon.motion === "sidebar-toggle" ||
    icon.motion === "panel-left" ||
    icon.motion === "panel-right"
  )
}

export function getRigSpec(
  icon: UiIcon,
  icons: ReadonlyMap<string, UiIcon>
): { spec: RigSpec; source: RigSource } {
  const hero = Object.hasOwn(heroes, icon.name) ? heroes[icon.name] : undefined
  if (hero) return { spec: hero, source: "hero" }
  const family = getFamilyRig(icon, icons)
  if (family) return { spec: family, source: "family" }
  const parts = getPartRig(icon)
  if (parts) return { spec: parts, source: "parts" }
  return { spec: getArchetype(icon.motion, icon.name), source: "archetype" }
}

export function getRigInput(icon: UiIcon): RigInput {
  const weights = Object.fromEntries(
    WEIGHTS.map((weight) => {
      const { node, cutout, secondary } = getUiIconData(icon, weight)
      return [weight, { node, cutout, secondary }]
    })
  ) as RigInput["weights"]
  return { name: icon.name, outline: icon.node, weights }
}

/** Icon units ink may reach past the 24-unit box while playing. */
export const MAX_REACH = 2

/**
 * The same story, smaller: every move toward rest by `amount`. A symmetric
 * turn keeps its angle, so it shrinks the part while it turns instead.
 */
export function softenRig(spec: RigSpec, amount: number): RigSpec {
  const resets = spec.reset ?? {}
  const play = spec.play.map((track) => {
    const turns = resets[track.part]?.rotate !== undefined
    const values: Record<string, readonly number[]> = {}
    for (const [key, frames] of Object.entries(track.values)) {
      if (
        key === "opacity" ||
        key === "pathLength" ||
        (turns && key === "rotate")
      ) {
        values[key] = frames
        continue
      }
      const rest = key.startsWith("scale") ? 1 : 0
      values[key] = frames.map(
        (value) => Math.round((rest + (value - rest) * amount) * 1000) / 1000
      )
    }
    if (turns) {
      const scale = values.scale ?? track.values.rotate!.map(() => 1)
      values.scale = scale.map((value, index) =>
        index === 0 || index === scale.length - 1
          ? value
          : Math.round(value * amount * 1000) / 1000
      )
    }
    return { ...track, values }
  })
  return { ...spec, play }
}

export function compileIconMotion(
  icon: UiIcon,
  icons: ReadonlyMap<string, UiIcon>
): CompiledMotion & { source: RigSource } {
  const { spec, source } = getRigSpec(icon, icons)
  const input = getRigInput(icon)
  let compiled = compileRig(input, spec)
  // Composed and archetype moves shrink until they keep near the box; heroes
  // are written to fit.
  for (const amount of [0.85, 0.7, 0.55, 0.4]) {
    if (source === "hero" || compiled.reach <= MAX_REACH) break
    compiled = compileRig(input, softenRig(spec, amount))
  }
  return { ...compiled, source }
}
