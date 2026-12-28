import {
  normalizeRoleColor,
  type RoleColor,
  roleLightness,
  roleMaxChroma,
  roleStrength,
} from "@/registry/fabricator/color-roles"
import {
  type FabricatorLook,
  lookToSearchParams,
} from "@/registry/fabricator/look"
import {
  normalizeTint,
  surfaceMaxChroma,
  type SurfaceTint,
} from "@/registry/fabricator/surface-tint"

// Each hue has its own gamut. Preserve the fraction of it the slider shows.
export function customPrimary(
  color: RoleColor,
  {
    hue = color.hue,
    strength = roleStrength(color),
    lightness = roleLightness(color),
  }: { hue?: number; strength?: number; lightness?: number }
) {
  return normalizeRoleColor("primary", {
    hue,
    chroma: strength * roleMaxChroma(hue, lightness),
    lightness,
  })
}

export function customSurface(
  tint: SurfaceTint,
  {
    hue = tint.hue,
    strength = tint.chroma / surfaceMaxChroma(tint.hue),
  }: { hue?: number; strength?: number }
) {
  return normalizeTint({
    ...tint,
    hue,
    chroma: strength * surfaceMaxChroma(hue),
  })
}

export function getSetupUrl(look: FabricatorLook, sound: boolean) {
  const params = lookToSearchParams(look)
  // An older /create discards the whole look on an unknown preset. Send
  // colours it can read and keep the exact surface for versions with page tones.
  const primary = look.colors.primary
  if (params.has("primary")) {
    params.set(
      "primary",
      `oklch(${roleLightness(primary)} ${primary.chroma} ${primary.hue})`
    )
  }
  const surface = params.get("surface")
  if (surface) {
    const tint = `${look.surface.hue}_${look.surface.chroma}`
    if (surface !== tint) params.set("surfaceExact", surface)
    params.set("surface", tint)
  }
  // Even the default look must replace a browser's saved settings.
  params.set("sound", String(sound))
  params.set("web", "false")
  params.set("mobile", "true")
  params.set("step", "look")
  return `https://fabricator.sharphaw.com/create?${params}`
}
