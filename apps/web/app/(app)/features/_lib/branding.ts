import type * as React from "react"

import {
  type RoleColor,
  roleLightness,
} from "@/registry/fabricator/color-roles"
import {
  surfaceLightness,
  type SurfaceTint,
} from "@/registry/fabricator/surface-tint"

/** The scene's brand inputs: the primary role and the surface tint. */
export function getBrandVars(primary: RoleColor, surface: SurfaceTint) {
  return {
    "--primary-hue": String(primary.hue),
    "--primary-chroma": String(primary.chroma),
    "--primary-lightness": String(roleLightness(primary)),
    "--surface-hue": String(surface.hue),
    "--surface-chroma": String(surface.chroma),
    "--surface-light": String(surfaceLightness("light", surface)),
    "--surface-dark": String(surfaceLightness("dark", surface)),
  } satisfies Record<`--${string}`, string> as React.CSSProperties
}
