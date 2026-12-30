import { describe, expect, it } from "vitest"

import {
  DEFAULT_THEME,
  defineTheme,
  themeToString,
} from "@/registry/fabricator/theme"

import { getPreviewThemeScript, withPreviewTheme } from "./preview-theme"

/** The script against a page that only records what it's told. */
function run(suggested: string, search = "") {
  const attributes: Record<string, string> = {}
  const seeds: Record<string, string> = {}
  const root = {
    setAttribute: (name: string, value: string) => {
      attributes[name] = value
    },
    style: {
      setProperty: (name: string, value: string) => {
        seeds[name] = value
      },
    },
  }
  new Function("document", "location", getPreviewThemeScript(suggested))(
    { documentElement: root },
    { search }
  )
  return { attributes, seeds }
}

describe("a block's suggested theme", () => {
  it("reaches the root of the page before it paints", () => {
    const { attributes, seeds } = run("primary=violet,density=compact")
    expect(attributes).toEqual({
      "data-preview-theme": "primary=violet,density=compact",
      "data-density": "compact",
    })
    expect(Object.keys(seeds)).toContain("--primary-hue")
  })

  it("steps aside for the reader's own settings", () => {
    expect(run("primary=violet", "?look=site")).toEqual({
      attributes: {},
      seeds: {},
    })
  })

  it("keeps the settings it doesn't name", () => {
    const theme = withPreviewTheme(
      defineTheme({ radius: "large", font: "geist" }),
      "density=compact"
    )
    expect(themeToString(theme).split(",").sort()).toEqual([
      "density=compact",
      "font=geist",
      "radius=large",
    ])
  })

  it("refuses a theme the look doesn't know", () => {
    expect(() => getPreviewThemeScript("density=cosy")).toThrow()
    expect(() => withPreviewTheme(DEFAULT_THEME, "density=cosy")).toThrow()
  })
})
