import { describe, expect, it } from "vitest"

import {
  FABRICATOR_FOUNDATIONS,
  FABRICATOR_PALETTE,
  serializeCss,
} from "@/registry/fabricator/foundations"

// The CLI maps a token to `--color-<name>` in `@theme inline` only when its
// value is a colour. A var() or color-mix() value leaves utilities such as
// `border-border` undefined in a fresh install.
const LITERAL_COLOR = /^(oklch|oklab|lab|lch|hsl|hsla|rgb|rgba)\(|^#/

describe("FABRICATOR_PALETTE", () => {
  for (const mode of ["light", "dark"] as const) {
    it(`uses literal colours for ${mode} colour tokens`, () => {
      const offending = Object.entries(FABRICATOR_PALETTE[mode]).filter(
        ([name, value]) => name !== "radius" && !LITERAL_COLOR.test(value)
      )
      expect(offending).toEqual([])
    })
  }
})

describe("FABRICATOR_FOUNDATIONS base layer", () => {
  const css = serializeCss(FABRICATOR_FOUNDATIONS.css)

  it("tells the browser which scheme each theme paints", () => {
    expect(css).toMatch(/:root \{\n\s+color-scheme: light;/)
    expect(css).toMatch(/\.dark \{\n\s+color-scheme: dark;/)
  })

  it("draws focus and surface edges in system colours under forced colours", () => {
    expect(css).toContain("@media (forced-colors: active)")
    expect(css).toContain("outline: 2px solid Highlight")
    expect(css).toContain("outline: 1px solid CanvasText")
  })

  it("strengthens scrollbars when more contrast is asked for", () => {
    expect(css).toContain("@media (pointer: fine) and (prefers-contrast: more)")
    expect(css).toContain("--scrollbar-thumb: var(--foreground)")
    expect(css).toContain("--scrollbar-track: var(--background)")
    expect(css).toContain(
      "scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track)"
    )
    expect(css).toContain("@supports not (scrollbar-color: auto)")
  })
})
