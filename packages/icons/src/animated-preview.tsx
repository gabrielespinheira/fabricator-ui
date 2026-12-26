"use client"

import type { ReactElement } from "react"

import { AnimatedPanelArtwork } from "./animated-panel.js"
import {
  createAnimatedIcon as createRiggedIcon,
  RiggedIcon,
} from "./create-animated-icon.js"
import { recipeRigs } from "./generated/animated-recipes.js"
import type {
  AnimatedDrawing,
  AnimatedRig,
  IconData,
  IconMotion,
  IconWeight,
} from "./generated/runtime/types.js"
import type { AnimatedPanelIconProps } from "./panel-motion.js"
import { SidebarToggleIcon } from "./sidebar-toggle.js"

export { animatedImports } from "./generated/animated-imports.js"

/** Any animated icon: the rigged ones, the panels and the sidebar toggle. */
export type AnimatedIconComponent = (
  props: AnimatedPanelIconProps
) => ReactElement

const STILL: AnimatedRig = { parts: [], play: [] }

function getWeight(data: AnimatedDrawing): IconWeight {
  return data.paint === "fill" ? "fill" : data.secondary ? "duotone" : "outline"
}

type ArtworkProps = Omit<AnimatedPanelIconProps, "variant"> & {
  data: AnimatedDrawing
  /** The kind of motion, as the catalog's `motion` names it. */
  recipe?: IconMotion
  /** The rig to play; it overrides the recipe's whole-icon motion. */
  rig?: AnimatedRig
}

/** Plays any drawing with a rig, or with the whole-icon motion of a recipe. */
export function AnimatedArtworkIcon({
  data,
  recipe,
  rig,
  open,
  ...props
}: ArtworkProps) {
  if (recipe === "sidebar-toggle")
    return (
      <SidebarToggleIcon variant={getWeight(data)} open={open} {...props} />
    )
  if (recipe === "panel-left" || recipe === "panel-right")
    return (
      <AnimatedPanelArtwork
        data={data as IconData}
        side={recipe === "panel-left" ? "left" : "right"}
        open={open}
        {...props}
      />
    )
  return (
    <RiggedIcon
      drawing={data}
      rig={rig ?? (recipe && recipeRigs[recipe]) ?? STILL}
      weight={getWeight(data)}
      {...props}
    />
  )
}

/** Makes an animated icon from its three drawings and a rig, or a recipe's whole-icon rig. */
export function createAnimatedIcon(
  drawings: Record<IconWeight, AnimatedDrawing>,
  rig: AnimatedRig | IconMotion
) {
  return createRiggedIcon(
    drawings,
    typeof rig === "string" ? (recipeRigs[rig] ?? STILL) : rig
  )
}
