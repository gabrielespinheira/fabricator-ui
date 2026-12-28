import { describe, expect, it } from "vitest"

import { ROLE_CSS_VARS } from "@/registry/fabricator/color-roles"
import {
  FABRICATOR_PALETTE,
  FABRICATOR_TOKENS,
  PALETTE_LINKS,
} from "@/registry/fabricator/foundation-tokens"

import { evaluateOklch } from "./evaluate-css"

// The package and HTML stylesheets link the palette to the colour seeds
// (contract 11). At the default seeds each link must draw the literal colour
// it replaces, so the default look doesn't move.

const MODES = ["light", "dark"] as const

describe("PALETTE_LINKS", () => {
  for (const mode of MODES) {
    it(`draws the literal ${mode} palette at the default seeds`, () => {
      const vars = {
        ...FABRICATOR_TOKENS.light,
        ...ROLE_CSS_VARS.light,
        ...(mode === "dark"
          ? { ...FABRICATOR_TOKENS.dark, ...ROLE_CSS_VARS.dark }
          : {}),
      } as Record<string, string>
      const links = Object.entries(PALETTE_LINKS[mode])
      expect(links.length).toBeGreaterThan(10)
      for (const [name, link] of links) {
        const literal = FABRICATOR_PALETTE[mode][name]
        expect(literal, name).toBeDefined()
        const linked = evaluateOklch(link, vars)
        const expected = evaluateOklch(literal, vars)
        for (const part of ["l", "c", "alpha"] as const) {
          expect(linked[part], `${name} ${part}`).toBeCloseTo(expected[part], 3)
        }
        // A hue only shows once there is chroma to carry it.
        if (expected.c > 0.002)
          expect(linked.h, `${name} hue`).toBeCloseTo(expected.h, 1)
      }
    })
  }
})
