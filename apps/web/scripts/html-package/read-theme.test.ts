import { describe, expect, it } from "vitest"

import { readTheme } from "./read-theme"

describe("readTheme", () => {
  it("turns the text form into attributes, seeds and fonts", () => {
    const theme = readTheme(
      "primary=260_0.15,radius=xlarge,density=compact,font=geist"
    )
    expect(theme).toMatchObject({
      attributes: {
        "data-radius": "xlarge",
        "data-density": "compact",
        "data-font": "geist",
        "data-motion": null,
      },
      style: { "--primary-hue": "260", "--primary-chroma": "0.15" },
    })
    expect("fontHrefs" in theme && theme.fontHrefs).toEqual([
      expect.stringContaining("@fontsource-variable/geist@"),
    ])
  })

  it("loads the code face that isn't Inter's", () => {
    const theme = readTheme("font=noto-sans")
    expect("fontHrefs" in theme && theme.fontHrefs).toEqual([
      expect.stringContaining("/noto-sans@"),
      expect.stringContaining("/noto-sans-mono@"),
    ])
  })

  it("loads no second Inter", () => {
    const theme = readTheme("font=sf-pro")
    expect("fontHrefs" in theme && theme.fontHrefs).toEqual([])
  })

  it("names what's wrong", () => {
    expect(readTheme("radius=blob")).toMatchObject({
      error: expect.stringContaining("radius"),
    })
  })
})
