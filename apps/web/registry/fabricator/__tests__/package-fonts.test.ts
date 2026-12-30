import {
  CODE_FONT_FAMILY as SETUP_CODE_FONT_FAMILY,
  PACKAGE_FONTS,
} from "@fabricator-ui/setup"
import { describe, expect, it } from "vitest"

import {
  CODE_FONT_FAMILY,
  getCodeFontFaces,
  getFontsourceUrl,
  TYPEFACE_CSS,
  TYPEFACE_FONTSOURCE,
} from "@/registry/fabricator/package-fonts"
import { TYPEFACES } from "@/registry/fabricator/typeface"

describe("package fonts", () => {
  it("gives the CLI the same Fontsource package for every typeface", () => {
    expect(PACKAGE_FONTS).toEqual(TYPEFACE_FONTSOURCE)
    expect(Object.keys(PACKAGE_FONTS).sort()).toEqual([...TYPEFACES].sort())
  })

  it("gives the CLI the code font's family", () => {
    expect(SETUP_CODE_FONT_FAMILY).toBe(CODE_FONT_FAMILY)
  })

  // The switch would sit over a project's own `--font-mono`.
  it("leaves code out of the typeface switch", () => {
    expect(JSON.stringify(TYPEFACE_CSS)).not.toContain("--font-mono")
  })

  it("loads both slants of the code font from beside the stylesheet", () => {
    const css = getCodeFontFaces("./fonts")
    expect(css.match(/@font-face/g)).toHaveLength(2)
    expect(css).toContain('url("./fonts/GeistMonoCode-Italic.woff2")')
  })

  it("pins the jsDelivr URL to the same version", () => {
    expect(getFontsourceUrl("geist")).toBe(
      "https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5.3.1/index.css"
    )
  })
})
