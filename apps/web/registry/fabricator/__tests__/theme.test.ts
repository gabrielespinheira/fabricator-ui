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
    expect(defineTheme({ shape: "pill" })).toEqual({
      ...DEFAULT_THEME,
      radius: "pill",
    })
  })

  it("throws on a value the look doesn't know", () => {
    expect(() => defineTheme({ primary: "purpel" })).toThrow(/primary/)
    expect(() => defineTheme({ shape: "square" as never })).toThrow(/shape/)
  })
})

describe("parseTheme", () => {
  it("reads the comma form and a query string alike", () => {
    const comma = parseTheme("primary=260_0.15,shape=pill,density=compact")
    const query = parseTheme("?primary=260_0.15&shape=pill&density=compact")
    expect(comma).toEqual(query)
    expect(comma.success && comma.theme.colors.primary).toEqual({
      hue: 260,
      chroma: 0.15,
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
      shape: "pill",
      motion: "snappy",
      density: "spacious",
      loader: "blueprint",
      font: "geist",
    })
    const parsed = parseTheme(themeToString(theme))
    expect(parsed.success && parsed.theme).toEqual(theme)
    expect(themeToString(DEFAULT_THEME)).toBe("")
  })
})

describe("mergeTheme", () => {
  it("keeps what the patch leaves out", () => {
    const theme = defineTheme({ primary: "260_0.15", shape: "pill" })
    const merged = mergeTheme(theme, { density: "compact" })
    // Exact: a custom colour doesn't pass through its hex.
    expect(merged).toEqual({ ...theme, density: "compact" })
    expect(themeToInput(merged)).toEqual({
      primary: "#2559b0",
      shape: "pill",
      density: "compact",
    })
  })
})

describe("getThemeAttributes", () => {
  it("writes only what differs from the stylesheet", () => {
    // The stylesheet draws Rounded; the default theme is Squircle.
    expect(getThemeAttributes(DEFAULT_THEME)).toEqual({
      "data-shape": "squircle",
    })
    expect(getThemeAttributes(defineTheme({ shape: "rounded" }))).toEqual({})
    expect(
      getThemeAttributes(
        defineTheme({
          shape: "pill",
          density: "compact",
          motion: "off",
          loader: "blueprint",
          font: "geist",
          fontHeading: "noto-sans",
        })
      )
    ).toEqual({
      "data-shape": "pill",
      "data-density": "compact",
      "data-motion": "off",
      "data-loader": "blueprint",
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
      "--surface-hue": "80",
      "--surface-chroma": "0.01",
    })
  })
})
