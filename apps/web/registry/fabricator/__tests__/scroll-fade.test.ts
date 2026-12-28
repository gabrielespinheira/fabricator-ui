import { fileURLToPath } from "node:url"
import { compile } from "@tailwindcss/node"
import { describe, expect, it } from "vitest"

import { serializeCss } from "@/registry/fabricator/foundations"
import {
  getEdgeBlurBands,
  getFadeRamp,
  SCROLL_FADE_CSS,
} from "@/registry/fabricator/scroll-fade"

import { TAILWIND_CSS } from "../tailwind"

const WEB_ROOT = fileURLToPath(new URL("../../..", import.meta.url))

// The utilities as a project gets them: Tailwind,
// then the foundations (the CLI appends them to the global CSS file).
async function build(candidates: string[]) {
  const compiler = await compile(
    [
      '@import "tailwindcss/utilities.css" source(none);',
      serializeCss(TAILWIND_CSS),
      serializeCss(SCROLL_FADE_CSS),
    ].join("\n"),
    { base: WEB_ROOT, onDependency: () => {} }
  )
  return compiler.build(candidates)
}

// Every rule for a class, nested rules included, in output order.
function rulesFor(css: string, className: string) {
  const escaped = className.replace(/[[\]().%:]/g, (char) => `\\${char}`)
  const opener = `.${escaped} {`
  const rules: string[] = []
  for (let start = css.indexOf(opener); start !== -1;) {
    let depth = 0
    let end = start + opener.length - 1
    for (; end < css.length; end += 1) {
      if (css[end] === "{") depth += 1
      if (css[end] === "}" && --depth === 0) break
    }
    rules.push(css.slice(start + opener.length, end))
    start = css.indexOf(opener, end)
  }
  return rules
}

describe("getFadeRamp", () => {
  const ramp = getFadeRamp()

  it("runs from the edge (clear) to the content (solid)", () => {
    expect(ramp[0]).toEqual({ position: 0, alpha: 0 })
    expect(ramp.at(-1)).toEqual({ position: 1, alpha: 1 })
  })

  it("only ever gets more opaque", () => {
    for (let index = 1; index < ramp.length; index += 1) {
      expect(ramp[index]!.alpha).toBeGreaterThan(ramp[index - 1]!.alpha)
      expect(ramp[index]!.position).toBeGreaterThan(ramp[index - 1]!.position)
    }
  })

  it("eases into both ends, so neither shows a line", () => {
    const first = ramp[1]!.alpha - ramp[0]!.alpha
    const last = ramp.at(-1)!.alpha - ramp.at(-2)!.alpha
    const steepest = Math.max(
      ...ramp.slice(1).map((stop, index) => stop.alpha - ramp[index]!.alpha)
    )
    expect(first).toBeLessThan(steepest / 2)
    expect(last).toBeLessThan(steepest / 2)
  })
})

describe("scroll-fade", () => {
  it("replaces the linear mask with the eased one on every axis and edge", async () => {
    const css = await build(["scroll-fade", "scroll-fade-x", "scroll-fade-b"])
    for (const [name, edge] of [
      ["scroll-fade", "t"],
      ["scroll-fade-x", "s"],
      ["scroll-fade-b", "b"],
    ] as const) {
      const body = rulesFor(css, name).join("")
      expect(body).toContain(`--scroll-fade-${edge}-strength`)
      expect(body).toMatch(/animation-timeline: scroll\(self (y|inline)\)/)
    }
  })

  it("keeps scroll-fade-none winning in any class order", async () => {
    const css = await build(["scroll-fade-b", "scroll-fade-none"])
    expect(css.indexOf(".scroll-fade-none")).toBeGreaterThan(
      css.indexOf(".scroll-fade-b")
    )
  })

  it("keeps the upstream size and reveal variables", async () => {
    const body = rulesFor(await build(["scroll-fade"]), "scroll-fade").join("")
    expect(body).toContain("var(--scroll-fade-t-size, var(--scroll-fade-size")
    expect(body).toContain("var(--scroll-fade-reveal")
    expect(body).toContain("var(--scroll-fade-mask, var(--scroll-fade-block))")
  })

  it("fades both edges at full strength without scroll-driven animations", () => {
    const fallback = serializeCss(SCROLL_FADE_CSS)
    expect(fallback).toContain("@supports not (animation-timeline: scroll())")
    expect(fallback).toMatch(/--scroll-fade-t-strength: 1;/)
    expect(fallback).toMatch(/--scroll-fade-b-strength: 1;/)
  })

  it("mirrors the inline fades in right-to-left text", async () => {
    const css = await build(["scroll-fade-x"])
    expect(css).toMatch(/\[dir="rtl"\]/)
  })
})

describe("scroll-fade-inset", () => {
  it("starts an edge's fade past a sticky region, on the spacing scale", async () => {
    const css = await build(["scroll-fade-inset-t-12", "scroll-fade-inset-e-4"])
    expect(rulesFor(css, "scroll-fade-inset-t-12")[0]).toContain(
      "--scroll-fade-t-inset: calc(var(--spacing) * 12)"
    )
    expect(rulesFor(css, "scroll-fade-inset-e-4")[0]).toContain(
      "--scroll-fade-e-inset: calc(var(--spacing) * 4)"
    )
  })

  it("takes a length or a variable", async () => {
    const css = await build([
      "scroll-fade-inset-b-[72px]",
      "scroll-fade-inset-t-[var(--header-height)]",
    ])
    expect(css).toContain("--scroll-fade-b-inset: 72px")
    expect(css).toContain("--scroll-fade-t-inset: var(--header-height)")
  })
})

describe("surface-fade", () => {
  it("paints its surface, solid at the named edge, eased over --surface-fade-size", async () => {
    const css = await build(["surface-fade-s", "surface-fade-e"])
    const start = rulesFor(css, "surface-fade-s").join("")
    expect(start).toContain("linear-gradient(to right")
    expect(start).toContain("var(--surface-fade-color, var(--background))")
    expect(start).toContain("calc(100% - var(--surface-fade-size, 100%)")
    expect(start).toMatch(/\[dir="rtl"\][\s\S]*linear-gradient\(to left/)
    expect(rulesFor(css, "surface-fade-e").join("")).toContain(
      "linear-gradient(to left"
    )
  })

  it("keeps a row's hover or selection wash over the surface as it fades", async () => {
    const start = rulesFor(
      await build(["surface-fade-s"]),
      "surface-fade-s"
    ).join("")
    const wash = start.indexOf("var(--surface-fade-wash, transparent)")
    expect(wash).toBeGreaterThan(-1)
    // Listed first, so it paints over the surface.
    expect(wash).toBeLessThan(start.indexOf("var(--surface-fade-color"))
  })

  it("mirrors with an ancestor selector, so it stays valid on a ::before", async () => {
    const css = await build(["before:surface-fade-s"])
    expect(css).toContain(':where([dir="rtl"]) &')
    expect(css).not.toMatch(/::before:where/)
  })

  it("is painted, never a mask, so every row's pinned cell stays cheap", async () => {
    const start = rulesFor(
      await build(["surface-fade-s"]),
      "surface-fade-s"
    ).join("")
    expect(start).not.toContain("mask")
  })
})

describe("sticky-fade", () => {
  it("fades the sticky element's own background past its edge", async () => {
    const css = await build(["sticky-fade-b", "sticky-fade-t"])
    expect(css).toContain("background-color: inherit")
    expect(css).toMatch(
      /mask-image: linear-gradient\(to bottom, rgb\(0 0 0 \/ 1\)/
    )
    expect(css).not.toMatch(
      /--current-surface|--sticky-fade-color|var\(--background\)/
    )
    expect(css).toMatch(
      /\.sticky-fade-b \{[\s\S]*?&::after|\.sticky-fade-b::after/
    )
    expect(css).toMatch(/top: 100%/)
    expect(css).toMatch(/bottom: 100%/)
  })

  it("shows only while content is scrolled under the element", async () => {
    const css = await build(["sticky-fade-b"])
    expect(css).toMatch(/animation-timeline: scroll\(nearest block\)/)
  })
})

describe("scroll-fade-edges", () => {
  it("fades all four edges from strengths the component sets, with no timeline", async () => {
    const body = rulesFor(
      await build(["scroll-fade-edges"]),
      "scroll-fade-edges"
    ).join("")
    for (const edge of ["t", "b", "s", "e"]) {
      expect(body).toContain(`--scroll-fade-${edge}-strength`)
    }
    expect(body).toContain("var(--scroll-fade-mask, var(--scroll-fade-edges))")
    expect(body).not.toContain("animation")
    expect(body).toMatch(/\[dir="rtl"\]/)
  })
})

describe("edge-blur", () => {
  const bands = getEdgeBlurBands()

  it("builds to the full radius at the edge in fine, even steps", () => {
    expect(bands).toHaveLength(10)
    // Stacked blurs add as the root of their squares' sum.
    const totals = bands.map((_, index) =>
      Math.sqrt(
        bands.slice(0, index + 1).reduce((sum, b) => sum + b.share ** 2, 0)
      )
    )
    expect(totals.at(-1)).toBeCloseTo(1, 2)
    expect(totals[0]).toBeCloseTo(1 / 12, 3)
    // Each band starts where the fade has hidden about as much as it blurs:
    // solid content stays sharp, dissolving content goes out of focus.
    const ratio = Math.sqrt(totals[1]! / totals[0]!)
    for (const [index, { reach }] of bands.entries()) {
      const shown = reach * reach * (3 - 2 * reach)
      expect(1 - shown).toBeCloseTo(totals[index]! / ratio, 2)
    }
    expect(bands[0]!.reach).toBeLessThan(0.9)
    // Coarser steps cut visible lines through text at band boundaries.
    expect(totals[1]! / totals[0]!).toBeLessThan(1.35)
    for (let index = 1; index < totals.length; index += 1) {
      expect(bands[index]!.reach).toBeLessThan(bands[index - 1]!.reach)
      expect(totals[index]! / totals[index - 1]!).toBeCloseTo(
        totals[1]! / totals[0]!,
        1
      )
    }
  })

  it("draws ten square bands, each clipping a blur that runs past it", async () => {
    const css = await build(["edge-blur-t", "edge-blur-e"])
    const top = rulesFor(css, "edge-blur-t").join("")
    expect(top.match(/(?<!-webkit-)backdrop-filter: blur/g)).toHaveLength(10)
    expect(top).toContain("& > span:nth-child(10)")
    expect(top).not.toContain("& > span:nth-child(11)")
    // Cut at the band, a blur mirrors its edge into a streak; the band clips
    // a longer one instead, and stays square (a rounded clip drops the blur).
    expect(top).toContain("overflow: hidden")
    expect(top).toContain("calc(100% + calc(var(--edge-blur-radius, 10px)")
    expect(top).not.toContain("border-radius")
    // A mask on a backdrop blur breaks under a squircle clip.
    expect(top).not.toContain("mask")
    expect(top).toContain("var(--edge-blur-opacity, 1)")
    expect(rulesFor(css, "edge-blur-e").join("")).toContain(
      "inset-inline-end: 0"
    )
  })

  it("is as deep as the scroll fade beside it", async () => {
    const top = rulesFor(await build(["edge-blur-b"]), "edge-blur-b").join("")
    expect(top).toContain("var(--edge-blur-size, var(--scroll-fade-size")
  })
})
