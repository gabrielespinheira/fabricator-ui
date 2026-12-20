import { describe, expect, it } from "vitest"

import { ROLE_CSS_VARS } from "@/registry/fabricator/color-roles"
import {
  FABRICATOR_PALETTE,
  FABRICATOR_TOKENS,
  PALETTE_LINKS,
} from "@/registry/fabricator/foundation-tokens"

// The package and HTML stylesheets link the palette to the colour seeds
// (contract 11). At the default seeds each link must draw the literal colour
// it replaces, so the default look doesn't move.

const MODES = ["light", "dark"] as const

/** `var(--name)` replaced by its value, until none is left. */
function resolve(value: string, vars: Record<string, string>): string {
  const next = value.replace(/var\(--([\w-]+)\)/g, (_, name: string) => {
    const found = vars[name]
    if (found === undefined) throw new Error(`--${name} has no value`)
    return found
  })
  return next === value ? value : resolve(next, vars)
}

/** An `oklch()` colour's numbers, with `calc()` and `min()` worked out. */
function channels(color: string) {
  const inner = color.trim().match(/^oklch\((.*)\)$/)?.[1]
  if (!inner) throw new Error(`${color} isn't an oklch() colour`)
  const parts: string[] = []
  let depth = 0
  let part = ""
  for (const char of inner) {
    if (char === "(") depth++
    if (char === ")") depth--
    if (char === " " && depth === 0) {
      if (part) parts.push(part)
      part = ""
    } else part += char
  }
  if (part) parts.push(part)
  return parts
    .filter((token) => token !== "/")
    .map((token) => {
      const expression = token
        .replaceAll("calc(", "(")
        .replace(/\b(min|max|clamp)\(/g, "$1(")
        .replace(/\bmin\(/g, "Math.min(")
        .replace(/\bmax\(/g, "Math.max(")
        .replace(/\bclamp\(/g, "clamp(")
      if (
        !/^[\d\s.+\-*/()%,]*$/.test(
          expression.replace(/Math\.(min|max)|clamp/g, "")
        )
      )
        throw new Error(`can't evaluate ${token}`)
      const clamp = (low: number, value: number, high: number) =>
        Math.min(Math.max(value, low), high)
      return Number(
        new Function("clamp", `return ${expression.replaceAll("%", "/100")}`)(
          clamp
        )
      )
    })
}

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
        const linked = channels(resolve(link, vars))
        const expected = channels(resolve(literal, vars))
        expect(linked.length, name).toBe(expected.length)
        const [l, c, h, alpha = 1] = linked
        const [el, ec, eh, ealpha = 1] = expected
        // Light muted's literal keeps a 0.001 chroma the neutral recipe drops.
        expect(Math.abs(l - el), `${name} lightness`).toBeLessThanOrEqual(
          0.0015
        )
        expect(Math.abs(c - ec), `${name} chroma`).toBeLessThanOrEqual(0.0015)
        expect(alpha, `${name} alpha`).toBeCloseTo(ealpha, 4)
        // A hue only shows once there is chroma to carry it.
        if (Math.max(c, ec) > 0.002) expect(h, `${name} hue`).toBeCloseTo(eh, 1)
      }
    })
  }
})
