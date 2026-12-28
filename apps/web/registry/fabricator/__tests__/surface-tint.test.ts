import { describe, expect, it } from "vitest"

import { contrast, parseOklch } from "@/registry/fabricator/contrast"
import {
  FABRICATOR_FOUNDATIONS,
  FABRICATOR_PALETTE,
} from "@/registry/fabricator/foundations"
import { SURFACE_PRESETS } from "@/registry/fabricator/look-presets"
import {
  inputEdgeCss,
  inputEdgeLiteral,
  mutedForegroundCss,
  mutedForegroundLiteral,
  NEUTRAL_TINT,
  normalizeTint,
  oklchToLinearRgb,
  sameTint,
  SELECTED_STEPS,
  strongInputEdgeCss,
  SURFACE_BASE_STEP,
  SURFACE_LIGHTNESS,
  SURFACE_LIGHTNESS_RANGE,
  SURFACE_STEPS,
  surfaceCss,
  surfaceLadder,
  surfaceLightness,
  surfaceLiteral,
  surfaceMaxChroma,
  type SurfaceTint,
  surfaceVariables,
  tintedLiteral,
  tintToGradient,
  tintToHex,
} from "@/registry/fabricator/surface-tint"

import { evaluateOklch } from "./evaluate-css"

const MODES = ["light", "dark"] as const
type Mode = (typeof MODES)[number]

const HUES = Array.from({ length: 36 }, (_, index) => index * 10)

/** The range's ends, its middle and the default page. */
function pages(mode: Mode) {
  const [from, to] = SURFACE_LIGHTNESS_RANGE[mode]
  return [from, (from + to) / 2, SURFACE_LIGHTNESS[mode], to]
}

/** Every hue at half and full strength, on every page. */
function tints(mode: Mode): SurfaceTint[] {
  return pages(mode).flatMap((page) => [
    { ...NEUTRAL_TINT, [mode]: page },
    ...HUES.flatMap((hue) =>
      [0.5, 1].map((share) => ({
        hue,
        chroma: surfaceMaxChroma(hue) * share,
        [mode]: page,
      }))
    ),
  ])
}

// Light levels may pass white by a few steps of one channel, which screens
// clip: the hue moves too little to see.
const EDGE = 0.035

/** How far a colour leaves sRGB, in linear light. */
function overshoot(color: string) {
  const { l, c, h } = parseOklch(color)
  return Math.max(...oklchToLinearRgb(l, c, h).map((v) => Math.max(-v, v - 1)))
}

describe("surface tint", () => {
  it("is a soft grey page under white cards, and charcoal in dark", () => {
    const { light } = FABRICATOR_FOUNDATIONS.cssVars
    expect(light["surface-hue"]).toBe("0")
    expect(light["surface-chroma"]).toBe("0")
    expect(light["surface-light"]).toBe("0.965")
    expect(light["surface-dark"]).toBe("0.205")
    expect(surfaceLadder("light", NEUTRAL_TINT)).toEqual([
      "oklch(0.965 0 0)",
      "oklch(0.977 0 0)",
      ...Array(6).fill("oklch(1 0 0)"),
    ])
    expect(surfaceLadder("dark", NEUTRAL_TINT)[0]).toBe("oklch(0.205 0 0)")
  })

  it("keeps the palette's literal surfaces in step with the ladder", () => {
    for (const mode of MODES) {
      const ladder = surfaceLadder(mode, NEUTRAL_TINT)
      const palette = FABRICATOR_PALETTE[mode]
      expect(palette.background).toBe(ladder[0])
      expect(palette.sidebar).toBe(ladder[1])
      expect(palette.card).toBe(ladder[2])
      expect(palette.popover).toBe(ladder[2])
      expect(palette["muted-foreground"]).toBe(
        mutedForegroundLiteral(mode, NEUTRAL_TINT)
      )
    }
  })

  for (const mode of MODES) {
    it(`${mode}: the CSS draws the literals`, () => {
      for (const tint of tints(mode)) {
        const vars = {
          "surface-hue": String(tint.hue),
          "surface-chroma": String(tint.chroma),
          "surface-light": String(tint.light ?? SURFACE_LIGHTNESS.light),
          "surface-dark": String(tint.dark ?? SURFACE_LIGHTNESS.dark),
        }
        const pairs = [
          ...[...SURFACE_STEPS[mode], SURFACE_BASE_STEP[mode]].map((step) => [
            surfaceCss(mode, step),
            surfaceLiteral(mode, step, tint),
          ]),
          [mutedForegroundCss(mode), mutedForegroundLiteral(mode, tint)],
          [inputEdgeCss(mode), inputEdgeLiteral(mode, tint)],
        ]
        for (const [css, literal] of pairs) {
          const drawn = evaluateOklch(css, vars)
          const expected = parseOklch(literal)
          expect(drawn.l, literal).toBeCloseTo(expected.l, 3)
          expect(drawn.c, literal).toBeCloseTo(expected.c, 3)
        }
      }
    })

    it(`${mode}: never sinks from one level to the next`, () => {
      for (const tint of tints(mode)) {
        const levels = surfaceLadder(mode, tint).map((v) => parseOklch(v).l)
        levels.slice(1).forEach((l, index) => {
          expect(l, JSON.stringify(tint)).toBeGreaterThanOrEqual(levels[index])
        })
      }
    })

    it(`${mode}: stays at sRGB's edge or inside it`, () => {
      for (const tint of tints(mode)) {
        for (const color of surfaceLadder(mode, tint)) {
          expect(overshoot(color), color).toBeLessThan(EDGE)
        }
      }
    })

    it(`${mode}: muted text is 7:1 up to dialogs and AA above, on any page`, () => {
      const { foreground } = FABRICATOR_PALETTE[mode]
      for (const tint of tints(mode)) {
        const muted = mutedForegroundLiteral(mode, tint)
        surfaceLadder(mode, tint).forEach((surface, index) => {
          expect(contrast(foreground, surface), surface).toBeGreaterThan(7)
          expect(contrast(muted, surface), surface).toBeGreaterThan(
            index < 5 ? 7 : 4.5
          )
        })
      }
    })

    it(`${mode}: the focus ring is 3:1 up to dialogs, on any page`, () => {
      const { ring } = FABRICATOR_PALETTE[mode]
      for (const tint of tints(mode)) {
        for (const surface of surfaceLadder(mode, tint).slice(0, 5)) {
          expect(contrast(ring, surface), surface).toBeGreaterThan(3)
        }
      }
    })

    it(`${mode}: field edges show, and reach 3:1 with Increase Contrast`, () => {
      for (const tint of tints(mode)) {
        const page = surfaceLightness(mode, tint)
        const vars = { [`surface-${mode}`]: String(page) }
        const { l } = evaluateOklch(strongInputEdgeCss(mode), vars)
        const strong = `oklch(${l} 0 0)`
        const edge = inputEdgeLiteral(mode, tint)
        for (const surface of surfaceLadder(mode, tint).slice(0, 5)) {
          expect(contrast(edge, surface), surface).toBeGreaterThan(1.2)
          expect(contrast(strong, surface), surface).toBeGreaterThan(3)
        }
      }
    })

    it(`${mode}: text stays AA on the selection fill`, () => {
      const { foreground } = FABRICATOR_PALETTE[mode]
      for (const hue of HUES) {
        const tint = { hue, chroma: surfaceMaxChroma(hue) }
        const selected = tintedLiteral(SELECTED_STEPS[mode], tint)
        expect(contrast(foreground, selected)).toBeGreaterThan(4.5)
      }
    })
  }

  it("lifts a card off its page in every preset", () => {
    for (const { value, tint } of SURFACE_PRESETS) {
      for (const mode of MODES) {
        const [page, , card] = surfaceLadder(mode, tint).map(
          (color) => parseOklch(color).l
        )
        // A white page has nowhere to rise: its shadows do that work.
        if (value === "contrast" && mode === "light") expect(card).toBe(1)
        else expect(card - page, `${value} ${mode}`).toBeGreaterThan(0.008)
      }
    }
  })

  it("names surfaces that differ, already normalized", () => {
    for (const { value, tint } of SURFACE_PRESETS) {
      expect(normalizeTint(tint), value).toEqual(tint)
      const same = SURFACE_PRESETS.filter((other) => sameTint(other.tint, tint))
      expect(same.map((other) => other.value)).toEqual([value])
    }
  })

  it("holds a stored page inside its range, and writes only what differs", () => {
    expect(normalizeTint({ hue: 0, chroma: 0, light: 0.5, dark: 0.9 })).toEqual(
      {
        hue: 0,
        chroma: 0,
        light: SURFACE_LIGHTNESS_RANGE.light[0],
        dark: SURFACE_LIGHTNESS_RANGE.dark[1],
      }
    )
    expect(normalizeTint({ hue: 90, chroma: 0.02, light: 0.965 })).toEqual({
      hue: 90,
      chroma: 0.02,
    })
    expect(surfaceVariables(NEUTRAL_TINT)).toEqual({})
    expect(surfaceVariables({ hue: 0, chroma: 0, light: 1, dark: 0 })).toEqual({
      "surface-light": "1",
      "surface-dark": "0",
    })
  })

  describe("level 0, below the page", () => {
    it("is white in light and a step under the page in dark", () => {
      expect(
        surfaceLiteral("light", SURFACE_BASE_STEP.light, NEUTRAL_TINT)
      ).toBe("oklch(1 0 0)")
      expect(surfaceLiteral("dark", SURFACE_BASE_STEP.dark, NEUTRAL_TINT)).toBe(
        "oklch(0.175 0 0)"
      )
    })

    it("is a token like the other levels, with no shadow", () => {
      const { theme, light, dark } = FABRICATOR_FOUNDATIONS.cssVars
      expect(theme["color-surface-0"]).toBe("var(--surface-0)")
      expect(theme["shadow-surface-0"]).toBeUndefined()
      expect(light["surface-0"]).toContain("var(--surface-hue)")
      expect(dark["surface-0"]).toContain("var(--surface-hue)")
    })

    for (const mode of MODES) {
      it(`${mode}: stays further from the middle grey than the page`, () => {
        for (const tint of tints(mode)) {
          const base = surfaceLiteral(mode, SURFACE_BASE_STEP[mode], tint)
          const levels = surfaceLadder(mode, tint)
          const [page] = levels
          expect(overshoot(base), base).toBeLessThan(EDGE)
          expect(
            contrast(mutedForegroundLiteral(mode, tint), base)
          ).toBeGreaterThan(7)
          if (mode === "light") {
            for (const level of levels) {
              expect(parseOklch(base).l).toBeGreaterThanOrEqual(
                parseOklch(level).l
              )
            }
          } else {
            expect(parseOklch(base).l).toBeLessThanOrEqual(parseOklch(page).l)
          }
        }
      })
    }
  })

  it("draws a swatch for every tint", () => {
    expect(tintToHex(NEUTRAL_TINT)).toMatch(/^#([0-9a-f]{2})\1\1$/)
    for (const hue of HUES) {
      const tint = { hue, chroma: surfaceMaxChroma(hue) }
      expect(tintToHex(tint)).toMatch(/^#[0-9a-f]{6}$/)
    }
    const dots = SURFACE_PRESETS.map(({ tint }) => tintToGradient(tint))
    expect(new Set(dots).size).toBe(SURFACE_PRESETS.length)
  })
})
