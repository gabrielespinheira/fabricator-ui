import {
  type Density,
  DENSITY_GAP_STEPS,
  DENSITY_ICON_STEPS,
  DENSITY_SPACE_STEPS,
  DENSITY_TEXT_STEPS,
  getDensityGap,
  getIconStroke,
} from "@/registry/fabricator/density"
import { getNativeTypeVariables } from "@/registry/fabricator/type-scale"

/** A density's size tokens as numbers, the form React Native reads. */
export function getDensityVariables(density: Density) {
  return {
    ...getNativeTypeVariables(density.typeRung, density.code),
    ...Object.fromEntries(
      DENSITY_SPACE_STEPS.map((step) => [
        `--density-${step}`,
        density.space[step],
      ])
    ),
    ...Object.fromEntries(
      DENSITY_GAP_STEPS.map((step) => [
        `--density-gap-${step}`,
        getDensityGap(density, step),
      ])
    ),
    ...Object.fromEntries(
      DENSITY_TEXT_STEPS.map((step) => [
        `--density-text-${step}`,
        density.text[step],
      ])
    ),
    ...Object.fromEntries(
      DENSITY_ICON_STEPS.map((step) => [
        `--density-icon-${step}`,
        density.icon[step],
      ])
    ),
    ...Object.fromEntries(
      DENSITY_ICON_STEPS.map((step) => [
        `--density-icon-stroke-${step}`,
        getIconStroke(density.icon[step]),
      ])
    ),
  } as Record<string, number>
}
