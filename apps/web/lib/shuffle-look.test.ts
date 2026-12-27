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
      expect(settings.spinner).not.toBe(CURRENT.spinner)
    }
  })

  it("keeps Fabricator Icons and changes their style", () => {
    const styles = ROLLS.map((roll) => {
      const { settings } = shuffleLook(CURRENT, "dark", { random: () => roll })
      expect(settings).not.toHaveProperty("iconLibrary")
      return settings.iconStyle
    })
    expect(new Set(styles)).toEqual(new Set(["fill", "duotone"]))
  })

  it("deals another pack once someone has left Fabricator Icons", () => {
    const current: SiteSettings = { ...CURRENT, iconLibrary: "lucide" }
    const packs = ROLLS.map((roll) => {
      const { settings } = shuffleLook(current, "dark", { random: () => roll })
      expect(settings).not.toHaveProperty("iconStyle")
      return settings.iconLibrary
    })
    expect(new Set(packs)).toEqual(
      new Set(["tabler", "hugeicons", "phosphor", "remixicon"])
    )
  })

  it("leaves density and the other colour roles alone", () => {
    const { settings } = shuffleLook(CURRENT, "dark")
    expect(settings).not.toHaveProperty("density")
    expect(settings.colors).toEqual({
      ...CURRENT.colors,
      primary: settings.colors?.primary,
    })
  })
})
