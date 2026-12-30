import { describe, expect, it } from "vitest"

import {
  DENSITIES,
  getNativeDensity,
  toDensityVars,
} from "@/registry/fabricator/density"
import { getDensityVariables } from "@/registry/fabricator/density-variables"
import {
  FABRICATOR_FOUNDATIONS,
  FABRICATOR_PALETTE,
} from "@/registry/fabricator/foundations"
import { TYPEFACE_CSS } from "@/registry/fabricator/package-fonts"
import {
  CODE_SCALE,
  LEGACY_TYPE_ROLES,
  TYPE_SCALE,
  TYPE_STYLES,
} from "@/registry/fabricator/type-scale"
import {
  CAP_HEIGHT_FIT,
  getTypefaceFitVars,
} from "@/registry/fabricator/typeface"
import { getDeviceVariables } from "@/registry/native/lib/density-scale"

describe("text styles", () => {
  it("keeps each heading distinct from the text and the heading below it", () => {
    for (let rung = 0; rung < 6; rung += 1) {
      const size = (style: keyof typeof TYPE_SCALE) =>
        TYPE_SCALE[style][rung][0]
      expect(size("h4") - size("base")).toBeGreaterThanOrEqual(2)
      expect(size("h3") - size("h4")).toBeGreaterThanOrEqual(2)
      expect(size("h2") - size("h3")).toBeGreaterThanOrEqual(4)
      expect(size("h1") - size("h2")).toBeGreaterThanOrEqual(4)
      expect(size("h5")).toBe(size("base"))
      expect(size("h6")).toBe(size("sm"))
      expect(size("lg") - size("base")).toBeGreaterThanOrEqual(2)
    }
  })

  it("leads every style at least 1.2 and opens body text more than headings", () => {
    for (const style of TYPE_STYLES) {
      for (const [size, line] of TYPE_SCALE[style]) {
        expect(line / size).toBeGreaterThanOrEqual(1.2)
      }
    }
    expect(TYPE_SCALE.base[1][1] / TYPE_SCALE.base[1][0]).toBeGreaterThan(
      TYPE_SCALE.h1[1][1] / TYPE_SCALE.h1[1][0]
    )
  })

  it("uses the registered cuts even on fonts without variation axes", () => {
    const { theme } = FABRICATOR_PALETTE
    expect(theme["font-weight-medium"]).toBe("500")
    expect(theme["font-weight-semibold"]).toBe("600")
    for (const name of ["medium", "semibold"]) {
      expect(
        FABRICATOR_FOUNDATIONS.css[`@utility weight-${name}`]
      ).toStrictEqual({
        "font-weight": theme[`font-weight-${name}`],
      })
    }
  })

  it.each([
    ["compact", 15, 22],
    ["default", 15, 22],
    ["spacious", 15, 22],
  ] as const)("sets the base text in %s density", (name, size, line) => {
    expect(toDensityVars(DENSITIES[name])).toMatchObject({
      "type-base-size": `${size / 16}rem`,
      "type-base-leading": String(line / size),
      "type-base-tracking": "0em",
    })
    expect(getDensityVariables(DENSITIES[name])).toMatchObject({
      "--type-base-size": size,
      "--type-base-leading": line,
    })
  })

  // `size="sm"` and `size="lg"` take the rungs either side of the default.
  it("moves a sized control's text by a pixel, never under 12px", () => {
    for (const style of ["base", "sm", "xs"] as const) {
      const [compact, base, spacious] = TYPE_SCALE[style].map(([size]) => size)
      expect(base - compact).toBeLessThanOrEqual(1)
      expect(spacious - base).toBeLessThanOrEqual(1)
      expect(compact).toBeGreaterThanOrEqual(12)
    }
  })

  it("keeps the twelve old roles as aliases of the styles", () => {
    const vars = toDensityVars(DENSITIES.default)
    for (const [role, style] of Object.entries(LEGACY_TYPE_ROLES)) {
      expect(vars[`type-${role}-size`]).toBe(vars[`type-${style}-size`])
      expect(vars[`type-${role}-leading`]).toBe(vars[`type-${style}-leading`])
    }
  })

  it("scales heading tracking by the face's own factor on the web", () => {
    const vars = toDensityVars(DENSITIES.default)
    // Drawn in the heading face, which can be another face than the body's.
    expect(vars["type-h1-tracking"]).toBe(
      "calc(var(--font-heading-tracking, var(--font-tracking, 1)) * -0.02em)"
    )
    expect(vars["type-page-tracking"]).toBe(vars["type-h1-tracking"])
    // h5 and the text styles are drawn in the body face.
    expect(vars["type-h5-tracking"]).toBe(
      "calc(var(--font-tracking, 1) * -0.005em)"
    )
    expect(vars["type-lg-tracking"]).toBe(
      "calc(var(--font-tracking, 1) * -0.01em)"
    )
    // Points at the style's own size on React Native, twice the web's: its
    // Inter has no optical sizes.
    expect(getDensityVariables(DENSITIES.default)["--type-h1-tracking"]).toBe(
      -1.2
    )
  })

  // A device resizes everything else, so this is what keeps code the same on
  // the web, a phone and a tablet.
  it.each([
    ["compact", 14, 24],
    ["default", 15, 26],
    ["spacious", 16, 28],
  ] as const)(
    "draws code by the density's name on every device: %s",
    (name, size, line) => {
      expect(CODE_SCALE[name]).toEqual([size, line])
      expect(toDensityVars(DENSITIES[name])).toMatchObject({
        "type-code-size": `${size / 16}rem`,
        "type-code-leading": String(line / size),
      })
      const native = {
        "--type-code-size": size,
        "--type-code-leading": line,
      }
      for (const width of [390, 834, 1032]) {
        expect(getDeviceVariables(name, "medium", width)).toMatchObject(native)
      }
      expect(getDensityVariables(getNativeDensity(name))).toMatchObject(native)
    }
  )

  it("sets code in one weight and size, whatever the text around it does", () => {
    const code = FABRICATOR_FOUNDATIONS.css["@utility type-code"]
    expect(code).toMatchObject({
      "font-weight": "500",
      "letter-spacing": "0em",
      "tab-size": "2",
      // React Native can't fit a size, so the web doesn't here.
      "font-size-adjust": "none",
      "& :where(code, kbd, samp, pre)": { "font-size-adjust": "none" },
    })
  })

  it("resolves tracking again wherever a face is switched", () => {
    const scope = TYPEFACE_CSS["[data-font], [data-font-heading]"]
    expect(scope).toMatchObject({
      "--type-h1-tracking": expect.stringContaining("--font-heading-tracking"),
      "--type-lg-tracking": expect.stringContaining("--font-tracking"),
    })
    // A nested face replaces an outer pairing's heading factor too.
    expect(
      TYPEFACE_CSS[':root[data-font="geist"], [data-font="geist"]']
    ).toMatchObject({
      "--font-tracking": "2",
      "--font-heading-tracking": "2",
      "font-size-adjust": "var(--font-fit)",
    })
  })

  it("fits both faces of a pairing when either needs it", () => {
    expect(getTypefaceFitVars("inter")["--font-fit"]).toBe("none")
    expect(getTypefaceFitVars("inter", "geist")["--font-fit"]).toBe(
      CAP_HEIGHT_FIT
    )
    expect(getTypefaceFitVars("geist", "inter")["--font-fit"]).toBe(
      CAP_HEIGHT_FIT
    )
  })

  it("sizes default text and headings for the native window", () => {
    expect(getDeviceVariables("default", "medium", 390)).toMatchObject({
      "--density-36": 40,
      "--type-base-size": 16,
      "--type-base-leading": 24,
      "--type-sm-size": 14,
      "--type-h5-size": 16,
      "--type-h3-size": 22,
      "--type-h2-size": 26,
      "--type-h1-size": 32,
    })
    expect(getDeviceVariables("default", "medium", 1032)).toMatchObject({
      "--density-36": 38,
      "--type-base-size": 15,
      "--type-base-leading": 22,
      "--type-sm-size": 13,
      "--type-h1-size": 30,
    })
  })
})
