import { describe, expect, it } from "vitest"

import {
  DEFAULT_THEME,
  defineTheme,
  getThemeAttributes,
  getThemeStyle,
  mergeTheme,
  parseTheme,
  scopeTheme,
  THEME_ATTRIBUTES,
  THEME_SEEDS,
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

describe("scopeTheme", () => {
  const page = defineTheme({
    primary: "violet",
    radius: "large",
    density: "compact",
    fontHeading: "geist",
  })

  it("writes what the patch names and nothing else", () => {
    const scope = scopeTheme(page, { radius: "small" })
    expect(scope.attributes).toEqual({ "data-radius": "small" })
    expect(scope.style).toEqual({})
    expect(scope.isRecolored).toBe(false)
    expect(scope.theme).toEqual({ ...page, radius: "small" })
  })

  it("writes a default too, since the page around may have changed it", () => {
    expect(scopeTheme(page, { density: "default" }).attributes).toEqual({
      "data-density": "default",
    })
  })

  it("sets every part of the colours the patch names", () => {
    const scope = scopeTheme(page, { info: "#2563eb", surface: "sand" })
    expect(Object.keys(scope.style).sort()).toEqual([
      "--info-chroma",
      "--info-hue",
      "--info-lightness",
      "--surface-chroma",
      "--surface-dark",
      "--surface-hue",
      "--surface-light",
    ])
    expect(scope.isRecolored).toBe(true)
  })

  it("keeps the page's heading face under a new font", () => {
    expect(scopeTheme(page, { font: "noto-sans" }).attributes).toEqual({
      "data-font": "noto-sans",
      "data-font-heading": "geist",
    })
  })

  it("writes every field of a whole theme", () => {
    const scope = scopeTheme(page, defineTheme({ fontHeading: "geist" }))
    expect(Object.keys(scope.attributes).sort()).toEqual(
      [...THEME_ATTRIBUTES].sort()
    )
    expect(Object.keys(scope.style).sort()).toEqual([...THEME_SEEDS].sort())
    expect(scope.attributes["data-radius"]).toBe("medium")
    // The page's violet doesn't reach into it.
    expect(scope.style["--primary-chroma"]).toBe("0")
  })

  it("ignores a field left undefined", () => {
    expect(scopeTheme(page, { radius: undefined }).attributes).toEqual({})
  })
})
