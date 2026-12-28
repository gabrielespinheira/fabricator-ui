import { describe, expect, it } from "vitest"

import {
  COLOR_ROLES,
  LEGACY_LIGHTNESS,
  normalizeRoleColor,
  ROLE_CSS_VARS,
  ROLE_DEFAULTS,
  ROLE_HUE_RANGES,
  ROLE_LIGHTNESS_RANGE,
  ROLE_PALETTE_LINKS,
  type RoleColor,
  roleCss,
  roleLiterals,
  roleMaxChroma,
  rolePalette,
  roleSeeds,
  roleStrength,
  roleToHex,
  SHADCN_ROLE_TOKENS,
} from "@/registry/fabricator/color-roles"
import { contrast, layer, parseOklch } from "@/registry/fabricator/contrast"
import { ROLE_PRESETS } from "@/registry/fabricator/look-presets"
import {
  hexToOklch,
  NEUTRAL_TINT,
  roleLightnessVars,
  SURFACE_LIGHTNESS,
  SURFACE_LIGHTNESS_RANGE,
  surfaceLadder,
  surfaceMaxChroma,
  type SurfaceTint,
} from "@/registry/fabricator/surface-tint"

import { evaluateOklch } from "./evaluate-css"

const MODES = ["light", "dark"] as const
type Mode = (typeof MODES)[number]

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8]
const STATUSES = ["info", "success", "warning", "destructive"] as const
/** Text and marks keep their contrast from the page up to here. */
const DIALOG = 5

// The wheel at two strengths, from near black to near white, with the label's
// turning point (0.5 to 0.6) sampled closely.
const COLORS: RoleColor[] = Array.from(
  { length: 24 },
  (_, i) => i * 15
).flatMap((hue) =>
  [0.25, 0.4, 0.5, 0.54, 0.58, 0.62, 0.75, 0.85, 0.95].flatMap((lightness) =>
    [0.4, 1].map((share) => ({
      hue,
      chroma: roleMaxChroma(hue, lightness) * share,
      lightness,
    }))
  )
)

/** The default page and both ends, neutral and tinted around the wheel. */
function surfaces(mode: Mode): SurfaceTint[] {
  return [...SURFACE_LIGHTNESS_RANGE[mode], SURFACE_LIGHTNESS[mode]].flatMap(
    (page) => [
      { ...NEUTRAL_TINT, [mode]: page },
      ...[0, 45, 90, 150, 200, 260, 320].map((hue) => ({
        hue,
        chroma: surfaceMaxChroma(hue),
        [mode]: page,
      })),
    ]
  )
}

/** The variables a role's CSS reads, for one seed on one surface. */
function varsFor(mode: Mode, color: RoleColor, surface: SurfaceTint) {
  const vars: Record<string, string> = {
    ...roleLightnessVars("light"),
    ...ROLE_CSS_VARS.light,
    ...(mode === "dark"
      ? { ...roleLightnessVars("dark"), ...ROLE_CSS_VARS.dark }
      : {}),
    "surface-light": String(surface.light ?? SURFACE_LIGHTNESS.light),
    "surface-dark": String(surface.dark ?? SURFACE_LIGHTNESS.dark),
  }
  for (const role of COLOR_ROLES) {
    vars[`${role}-hue`] = String(color.hue)
    vars[`${role}-chroma`] = String(color.chroma)
    vars[`${role}-lightness`] = String(color.lightness ?? LEGACY_LIGHTNESS)
  }
  return vars
}

// The sweeps below take 2s alone and over 12s on CI, where every package's
// tests run in parallel.
describe("colour roles", { timeout: 60_000 }, () => {
  it("gives every role the same tokens, but secondary has no label states", () => {
    const names = (role: string) =>
      Object.keys(roleCss("info", "light"))
        .map((name) => name.replace(/^info/, role))
        .filter((name) => !/^secondary-(hover|press)$/.test(name))
        .toSorted()
    for (const role of COLOR_ROLES) {
      for (const mode of MODES) {
        expect(Object.keys(roleCss(role, mode)).toSorted()).toEqual(names(role))
      }
    }
  })

  it("draws the literals from the CSS recipe", () => {
    // The CSS and the literals are written by separate code paths: work the
    // CSS out as a browser would and compare.
    const seeds: RoleColor[] = [
      { hue: 0, chroma: 0 },
      { hue: 300, chroma: 0.01, lightness: 0.6 },
      { hue: 300, chroma: 0.04, lightness: 0.3 },
      { hue: 97, chroma: 0.18, lightness: 0.89 },
      { hue: 80, chroma: 0.12, lightness: 0.7 },
      { hue: 261, chroma: 0.23, lightness: 0.56 },
      { hue: 128, chroma: 0.2, lightness: 0.95 },
      { hue: 25, chroma: 0.19 },
    ]
    for (const role of COLOR_ROLES) {
      for (const mode of MODES) {
        const css = roleCss(role, mode)
        for (const surface of [
          NEUTRAL_TINT,
          { ...NEUTRAL_TINT, light: 0.92, dark: 0.29 },
        ]) {
          for (const color of seeds) {
            const vars = varsFor(mode, color, surface)
            const literals = roleLiterals(role, mode, color, surface)
            for (const [name, value] of Object.entries(css)) {
              const at = `${mode} ${name} ${JSON.stringify(color)}`
              const drawn = evaluateOklch(value, vars)
              const literal = parseOklch(literals[name])
              expect(drawn.l, at).toBeCloseTo(literal.l, 3)
              expect(drawn.c, at).toBeCloseTo(literal.c, 3)
              expect(drawn.alpha, at).toBeCloseTo(literal.alpha, 2)
              if (literal.c > 0.002)
                expect(drawn.h, at).toBeCloseTo(literal.h, 1)
            }
          }
        }
      }
    }
  })

  it("is neutral at strength 0", () => {
    for (const role of COLOR_ROLES) {
      for (const mode of MODES) {
        const tokens = roleLiterals(role, mode, { hue: 140, chroma: 0 })
        for (const value of Object.values(tokens)) {
          expect(parseOklch(value).c).toBe(0)
        }
      }
    }
    expect(rolePalette("light")).toMatchObject({
      primary: "oklch(0.205 0 0)",
      "primary-foreground": "oklch(1 0 0)",
      secondary: "oklch(0 0 0 / 0.08)",
      "secondary-foreground": "oklch(0.205 0 0)",
    })
    expect(rolePalette("dark")).toMatchObject({
      primary: "oklch(0.97 0 0)",
      "primary-foreground": "oklch(0 0 0)",
      secondary: "oklch(1 0 0 / 0.22)",
      "secondary-foreground": "oklch(0.97 0 0)",
    })
  })

  it("draws a brand's hex exactly, in both themes", () => {
    for (const hex of [
      "#ffd400",
      "#c6ff00",
      "#ff5a1f",
      "#1db954",
      "#635bff",
      "#0066ff",
      "#00e5ff",
      "#ff2d87",
      "#7c3aed",
      "#ff0000",
      "#0000ff",
    ]) {
      const { l, c, h } = hexToOklch(hex)!
      const color = normalizeRoleColor("primary", {
        hue: h,
        chroma: c,
        lightness: l,
      })
      expect(roleToHex(color)).toBe(hex)
      expect(roleLiterals("primary", "dark", color).primary).toBe(
        roleLiterals("primary", "light", color).primary
      )
    }
  })

  it("keeps primary neutral and the statuses coloured by default", () => {
    expect(ROLE_DEFAULTS.primary.chroma).toBe(0)
    expect(ROLE_DEFAULTS.secondary.chroma).toBe(0)
    for (const role of STATUSES) {
      const color = ROLE_DEFAULTS[role]
      expect(normalizeRoleColor(role, color)).toEqual(color)
      expect(ROLE_CSS_VARS.light[`${role}-hue`]).toBe(String(color.hue))
      expect(ROLE_CSS_VARS.light[`${role}-chroma`]).toBe(String(color.chroma))
      expect(ROLE_CSS_VARS.light[`${role}-lightness`]).toBe(
        String(color.lightness)
      )
    }
  })

  it("leaves the shadcn token names to the palette", () => {
    for (const mode of MODES) {
      for (const name of SHADCN_ROLE_TOKENS) {
        expect(ROLE_CSS_VARS[mode]).not.toHaveProperty(name)
        expect(ROLE_PALETTE_LINKS[mode][name]).toMatch(/^oklch\(/)
        expect(rolePalette(mode)[name]).toMatch(/^oklch\(/)
      }
    }
    expect(ROLE_PALETTE_LINKS.light.primary).toContain("var(--primary-hue)")
    expect(ROLE_CSS_VARS.theme["color-destructive-foreground"]).toBe(
      "var(--destructive-foreground)"
    )
    expect(ROLE_CSS_VARS.theme).not.toHaveProperty("color-primary")
  })

  it("caps a stored colour at what the screen holds", () => {
    const max = roleMaxChroma(265)
    const capped = normalizeRoleColor("primary", { hue: 625, chroma: 1 })
    expect(capped).toMatchObject({ hue: 265, lightness: LEGACY_LIGHTNESS })
    expect(capped.chroma).toBeCloseTo(max, 2)
    expect(normalizeRoleColor("info", { hue: "red" })).toEqual(
      ROLE_DEFAULTS.info
    )
    expect(roleStrength({ hue: 265, chroma: max / 2 })).toBeCloseTo(0.5)
    const [darkest, lightest] = ROLE_LIGHTNESS_RANGE
    for (const [stored, lightness] of [
      [0, darkest],
      [1, lightest],
    ]) {
      expect(
        normalizeRoleColor("primary", { hue: 0, chroma: 0, lightness: stored })
          .lightness
      ).toBe(lightness)
    }
  })

  it("seeds only the roles that changed", () => {
    expect(roleSeeds(ROLE_DEFAULTS)).toEqual({})
    const primary = { hue: 97, chroma: 0.18, lightness: 0.89 }
    expect(roleSeeds({ ...ROLE_DEFAULTS, primary })).toEqual({
      "primary-hue": "97",
      "primary-chroma": "0.18",
      "primary-lightness": "0.89",
    })
  })

  it("keeps each status in its family of hues", () => {
    expect(ROLE_HUE_RANGES.primary).toEqual([0, 360])
    expect(ROLE_HUE_RANGES.secondary).toEqual([0, 360])
    for (const role of ["info", "success", "warning", "destructive"] as const) {
      const [from, to] = ROLE_HUE_RANGES[role]
      expect(ROLE_DEFAULTS[role].hue).toBeGreaterThanOrEqual(from)
      expect(ROLE_DEFAULTS[role].hue).toBeLessThanOrEqual(to)
      // The CSS clamps a hand-written hue, and so do the literals and the
      // stored setting.
      expect(roleCss(role, "light")[role]).toContain(
        `clamp(${from}, var(--${role}-hue), ${to})`
      )
      const outside = { hue: (to + 90) % 360, chroma: 0.08 }
      const hue = parseOklch(roleLiterals(role, "light", outside)[role]).h
      expect([from, to]).toContain(hue)
      expect([from, to]).toContain(normalizeRoleColor(role, outside).hue)
    }
    // Info is blue, success green, warning orange to yellow, destructive red
    // to orange.
    expect(ROLE_HUE_RANGES.info[0]).toBeGreaterThanOrEqual(200)
    expect(ROLE_HUE_RANGES.info[1]).toBeLessThanOrEqual(280)
    expect(ROLE_HUE_RANGES.success[0]).toBeGreaterThanOrEqual(120)
    expect(ROLE_HUE_RANGES.success[1]).toBeLessThanOrEqual(180)
    expect(ROLE_HUE_RANGES.warning[0]).toBeGreaterThanOrEqual(40)
    expect(ROLE_HUE_RANGES.warning[1]).toBeLessThanOrEqual(105)
    expect(ROLE_HUE_RANGES.destructive[0]).toBeGreaterThanOrEqual(0)
    expect(ROLE_HUE_RANGES.destructive[1]).toBeLessThanOrEqual(55)
  })

  it("names presets that differ, each already normalized", () => {
    for (const role of COLOR_ROLES) {
      const presets = ROLE_PRESETS[role]
      for (const { value, color } of presets) {
        expect(normalizeRoleColor(role, color), value).toEqual(color)
      }
      expect(new Set(presets.map(({ color }) => roleToHex(color))).size).toBe(
        presets.length
      )
    }
  })

  // Machado et al. (2009), severity 1: how each fill looks without red or
  // green cones. The four statuses must stay apart by hue or by lightness.
  it("keeps the default statuses apart for colour-blind readers", () => {
    const simulations = {
      protanopia: [
        [0.152286, 1.052583, -0.204868],
        [0.114503, 0.786281, 0.099216],
        [-0.003882, -0.048116, 1.051998],
      ],
      deuteranopia: [
        [0.367322, 0.860646, -0.227968],
        [0.280085, 0.672501, 0.047413],
        [-0.01182, 0.04294, 0.968881],
      ],
    }
    const channels = (hex: string) =>
      [1, 3, 5].map((at) => {
        const v = Number.parseInt(hex.slice(at, at + 2), 16) / 255
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      })
    const toHex = (rgb: number[]) =>
      `#${rgb
        .map((v) => Math.min(1, Math.max(0, v)))
        .map((v) =>
          v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055
        )
        .map((v) =>
          Math.round(v * 255)
            .toString(16)
            .padStart(2, "0")
        )
        .join("")}`
    for (const [name, matrix] of Object.entries(simulations)) {
      const seen = STATUSES.map((role) => {
        const rgb = channels(roleToHex(ROLE_DEFAULTS[role]))
        const { l, c, h } = hexToOklch(
          toHex(
            matrix.map((row) => row.reduce((sum, w, i) => sum + w * rgb[i], 0))
          )
        )!
        const angle = (h * Math.PI) / 180
        return [l, c * Math.cos(angle), c * Math.sin(angle)]
      })
      seen.forEach((a, i) =>
        seen.slice(i + 1).forEach((b, j) => {
          const distance = Math.hypot(...a.map((v, at) => v - b[at]))
          expect(
            distance,
            `${name}: ${STATUSES[i]} and ${STATUSES[i + 1 + j]}`
          ).toBeGreaterThan(0.1)
        })
      )
    }
  })

  for (const mode of MODES) {
    it(`${mode}: the label is 4.5:1 on the fill, and more on hover and press`, () => {
      for (const color of COLORS) {
        const tokens = roleLiterals("primary", mode, color)
        const on = (state: string) =>
          contrast(tokens["primary-foreground"], tokens[`primary${state}`])
        const at = JSON.stringify(color)
        expect(on(""), at).toBeGreaterThan(4.5)
        expect(on("-hover"), at).toBeGreaterThan(4.5)
        expect(on("-press"), at).toBeGreaterThan(4.5)
        expect(tokens["primary-hover"], at).not.toBe(tokens.primary)
        expect(tokens["primary-press"], at).not.toBe(tokens["primary-hover"])
      }
    })

    it(`${mode}: text is 7:1 and marks 3:1 from any page up to its dialogs`, () => {
      for (const surface of surfaces(mode)) {
        const levels = surfaceLadder(mode, surface).slice(0, DIALOG)
        for (const color of COLORS) {
          const tokens = roleLiterals("primary", mode, color, surface)
          const at = `${JSON.stringify(color)} ${JSON.stringify(surface)}`
          for (const level of levels) {
            expect(contrast(tokens["primary-text"], level), at).toBeGreaterThan(
              6.95
            )
            expect(contrast(tokens["primary-mark"], level), at).toBeGreaterThan(
              3
            )
          }
        }
      }
    })

    it(`${mode}: text is AA on its own surfaces and washes`, () => {
      const card = surfaceLadder(mode, NEUTRAL_TINT)[2]
      for (const color of COLORS) {
        const tokens = roleLiterals("primary", mode, color)
        const own = LEVELS.map((level) => tokens[`primary-surface-${level}`])
        const washes = [0.12, 0.16, 0.2].map((alpha) =>
          layer(tokens.primary, card, alpha)
        )
        for (const surface of [...own, ...washes]) {
          expect(
            contrast(tokens["primary-text"], surface),
            JSON.stringify(color)
          ).toBeGreaterThan(4.5)
        }
      }
    })

    // The soft fill is translucent, so it is checked on the levels a
    // secondary button sits on: the page up to dialogs.
    it(`${mode}: secondary text is AA on its soft fill`, () => {
      for (const surface of surfaces(mode)) {
        const levels = surfaceLadder(mode, surface).slice(0, DIALOG)
        for (const color of COLORS) {
          const tokens = roleLiterals("secondary", mode, color, surface)
          for (const level of levels) {
            for (const opacity of [1, 0.8]) {
              expect(
                contrast(
                  tokens["secondary-foreground"],
                  layer(tokens.secondary, level, opacity)
                ),
                JSON.stringify(color)
              ).toBeGreaterThan(4.5)
            }
          }
        }
      }
    })
  }
})
