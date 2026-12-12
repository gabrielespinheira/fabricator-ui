import { expect, it } from "vitest"

import { COMPOSITE_THEME } from "./composite-theme"
import { FABRICATOR_TOKENS, FABRICATOR_PALETTE } from "./foundation-tokens"

it("inverts the surface ladder and ink without resetting density, tint or speed", () => {
  for (const [selector, vars] of Object.entries(COMPOSITE_THEME)) {
    const mode = selector.startsWith(":root.dark") ? "light" : "dark"
    expect(vars["--surface-3"]).toBe(FABRICATOR_TOKENS[mode]["surface-3"])
    expect(vars["--shadow-7"]).toBe(FABRICATOR_TOKENS[mode]["shadow-7"])
    expect(vars["--foreground"]).toBe(FABRICATOR_PALETTE[mode].foreground)
    expect(vars["color-scheme"]).toBe(mode)
    for (const key of [
      "--surface-hue",
      "--primary-hue",
      "--motion-scale",
      "--density-36",
    ])
      expect(vars).not.toHaveProperty(key)
  }
})
