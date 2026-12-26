import { describe, expect, it } from "vitest"

import { shuffleLook } from "@/lib/shuffle-look"
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from "@/lib/site-settings"

const CURRENT: SiteSettings = {
  ...DEFAULT_SITE_SETTINGS,
  density: "compact",
  colors: {
    ...DEFAULT_SITE_SETTINGS.colors,
    info: { hue: 200, chroma: 0.1 },
  },
}

// Every option has to be reachable, so walk the range `random` can return.
const ROLLS = Array.from({ length: 50 }, (_, index) => index / 50)

describe("shuffleLook", () => {
  it("changes every setting with three or more options", () => {
    for (const roll of ROLLS) {
      const { settings } = shuffleLook(CURRENT, "dark", { random: () => roll })
      expect(settings.colors?.primary).not.toEqual(CURRENT.colors.primary)
      expect(settings.surface).not.toEqual(CURRENT.surface)
      expect(settings.radius).not.toBe(CURRENT.radius)
      expect(settings.font).not.toBe(CURRENT.font)
      expect(settings.motion).not.toBe(CURRENT.motion)
      expect(settings.motion).not.toBe("off")
      expect(settings.iconLibrary).not.toBe(CURRENT.iconLibrary)
      expect(settings.spinner).not.toBe(CURRENT.spinner)
    }
  })

  it("leaves density and the other colour roles alone", () => {
    const { settings } = shuffleLook(CURRENT, "dark")
    expect(settings).not.toHaveProperty("density")
    expect(settings.colors).toEqual({
      ...CURRENT.colors,
      primary: settings.colors?.primary,
    })
  })

  it("keeps what a package install doesn't set", () => {
    const { settings } = shuffleLook(CURRENT, "dark", { isPackage: true })
    expect(settings).not.toHaveProperty("iconLibrary")
    expect(settings).not.toHaveProperty("spinner")
  })
})
