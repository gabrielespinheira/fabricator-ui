import { describe, expect, it } from "vitest"

import { parseSetupParams } from "../../../apps/web/app/(app)/(create)/lib/setup"
import { roleStrength } from "../../../apps/web/registry/fabricator/color-roles"
import { DEFAULT_LOOK } from "../../../apps/web/registry/fabricator/look"
import {
  ROLE_PRESETS,
  SURFACE_PRESETS,
} from "../../../apps/web/registry/fabricator/look-presets"
import { surfaceMaxChroma } from "../../../apps/web/registry/fabricator/surface-tint"
import { customPrimary, customSurface, getSetupUrl } from "./look-model"

describe("the mobile look bar", () => {
  it("opens the mobile setup with the chosen look, even over saved settings", () => {
    const look = {
      ...DEFAULT_LOOK,
      density: "compact",
      font: "geist",
      spinner: "wave",
      loader: "blueprint",
      iconStyle: "fill",
    } as const
    const { searchParams } = new URL(getSetupUrl(look, false))
    expect(searchParams.get("step")).toBe("look")
    expect(parseSetupParams(searchParams)).toMatchObject({
      mobile: true,
      web: false,
      sound: false,
      look,
    })
    expect(
      new URL(getSetupUrl(DEFAULT_LOOK, true)).searchParams.get("sound")
    ).toBe("true")
  })

  it("shares new colours with older setup pages and keeps both page lightnesses", () => {
    const primary = ROLE_PRESETS.primary.find(
      ({ value }) => value === "mint"
    )!.color
    for (const { tint } of SURFACE_PRESETS) {
      const look = {
        ...DEFAULT_LOOK,
        colors: { ...DEFAULT_LOOK.colors, primary },
        surface: tint,
      }
      const { searchParams } = new URL(getSetupUrl(look, true))
      // Older setup pages reject unknown preset names and four-part tints.
      expect(searchParams.get("primary")).toMatch(/^oklch\(/)
      if (searchParams.has("surface")) {
        expect(searchParams.get("surface")).toMatch(/^[\d.]+_[\d.]+$/)
      }
      expect(parseSetupParams(searchParams).look).toEqual(look)
    }
  })

  it("holds strength through hue and lightness changes and keeps page lightness", () => {
    const color = customPrimary(DEFAULT_LOOK.colors.primary, {
      hue: 262,
      strength: 0.6,
      lightness: 0.55,
    })
    expect(
      roleStrength(customPrimary(color, { hue: 45, lightness: 0.75 }))
    ).toBeCloseTo(0.6)
    const surface = customSurface(
      { hue: 45, chroma: 0, light: 0.96, dark: 0.24 },
      { strength: 0.5 }
    )
    const next = customSurface(surface, { hue: 150 })
    expect(next).toMatchObject({ hue: 150, light: 0.96, dark: 0.24 })
    expect(next.chroma).toBeCloseTo(surfaceMaxChroma(next.hue) / 2)
  })
})
