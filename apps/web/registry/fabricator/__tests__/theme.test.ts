import { describe, expect, it } from "vitest"

import {
  DEFAULT_THEME,
  defineTheme,
  getThemeAttributes,
  getThemeStyle,
  mergeTheme,
  parseTheme,
  themeToInput,
  themeToString,
} from "@/registry/fabricator/theme"

describe("defineTheme", () => {
  it("fills every field from the default", () => {
    expect(defineTheme()).toEqual(DEFAULT_THEME)
    expect(defineTheme({ radius: "xlarge" })).toEqual({
      ...DEFAULT_THEME,
      radius: "xlarge",
    })
  })

  it("reads a theme written for the shapes the sizes replaced", () => {
    expect(defineTheme({ shape: "rounded" }).radius).toBe("medium")
    expect(defineTheme({ shape: "squircle" }).radius).toBe("medium")
    expect(defineTheme({ shape: "pill" }).radius).toBe("xlarge")
    expect(themeToInput(defineTheme({ shape: "pill" }))).toEqual({
      radius: "xlarge",
    })
    // The new key wins, and Object's own names aren't sizes.
    expect(defineTheme({ radius: "small", shape: "pill" }).radius).toBe("small")
    expect(parseTheme("radius=constructor").success).toBe(false)
  })

  it("throws on a value the look doesn't know", () => {
    expect(() => defineTheme({ primary: "purpel" })).toThrow(/primary/)
    expect(() => defineTheme({ radius: "square" as never })).toThrow(/radius/)
  })
})

describe("parseTheme", () => {
  it("reads the comma form and a query string alike", () => {
    const comma = parseTheme("primary=260_0.15,radius=xlarge,density=compact")
    const query = parseTheme("?primary=260_0.15&radius=xlarge&density=compact")
    expect(comma).toEqual(query)
    expect(comma.success && comma.theme.colors.primary).toEqual({
      hue: 260,
      chroma: 0.15,
      lightness: 0.48,
    })
  })

  it("explains a bad value", () => {
    expect(parseTheme("density=tiny")).toEqual({
      success: false,
      error: expect.stringContaining('"density"'),
    })
  })

  it("round-trips through its text", () => {
    const theme = defineTheme({
      primary: "violet",
      surface: "sand",
      radius: "xlarge",
      motion: "snappy",
      density: "spacious",
      loader: "blueprint",
      spinner: "quad-fold",
      iconStyle: "fill",
      font: "geist",
    })
    const parsed = parseTheme(themeToString(theme))
    expect(parsed.success && parsed.theme).toEqual(theme)
    expect(themeToString(DEFAULT_THEME)).toBe("")
  })
})

describe("mergeTheme", () => {
  it("keeps what the patch leaves out", () => {
    const theme = defineTheme({ primary: "260_0.15", radius: "xlarge" })
    const merged = mergeTheme(theme, { density: "compact" })
    // Exact: a custom colour doesn't pass through its hex.
    expect(merged).toEqual({ ...theme, density: "compact" })
    expect(themeToInput(merged)).toEqual({
      primary: "#2559b0",
      radius: "xlarge",
      density: "compact",
    })
  })
})

describe("getThemeAttributes", () => {
  it("writes only what differs from the stylesheet", () => {
    expect(getThemeAttributes(DEFAULT_THEME)).toEqual({})
    expect(
      getThemeAttributes(
        defineTheme({
          radius: "xlarge",
          density: "compact",
          motion: "off",
          loader: "blueprint",
          spinner: "quad-fold",
          iconStyle: "fill",
          font: "geist",
          fontHeading: "noto-sans",
        })
      )
    ).toEqual({
      "data-radius": "xlarge",
      "data-density": "compact",
      "data-motion": "off",
      "data-loader": "blueprint",
      "data-spinner": "quad-fold",
      "data-icon-style": "fill",
      "data-font": "geist",
      "data-font-heading": "noto-sans",
    })
  })
})

describe("getThemeStyle", () => {
  it("writes only the changed seeds", () => {
    expect(getThemeStyle(DEFAULT_THEME)).toEqual({})
    expect(
      getThemeStyle(defineTheme({ primary: "260_0.15", surface: "80_0.01" }))
    ).toEqual({
      "--primary-hue": "260",
      "--primary-chroma": "0.15",
      "--primary-lightness": "0.48",
      "--surface-hue": "80",
      "--surface-chroma": "0.01",
    })
  })
})
