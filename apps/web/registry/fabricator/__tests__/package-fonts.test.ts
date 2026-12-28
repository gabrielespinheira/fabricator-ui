import { PACKAGE_CODE_FONTS, PACKAGE_FONTS } from "@fabricator-ui/setup"
import { describe, expect, it } from "vitest"

import {
  CODE_FONTSOURCE,
  getFontsourceUrl,
  TYPEFACE_FONTSOURCE,
} from "@/registry/fabricator/package-fonts"
import { TYPEFACE_FIT, TYPEFACES } from "@/registry/fabricator/typeface"

describe("package fonts", () => {
  it("gives the CLI the same Fontsource package for every typeface", () => {
    expect(PACKAGE_FONTS).toEqual(TYPEFACE_FONTSOURCE)
    expect(Object.keys(PACKAGE_FONTS).sort()).toEqual([...TYPEFACES].sort())
  })

  it("gives the CLI the code face each typeface is drawn with", () => {
    for (const typeface of TYPEFACES) {
      expect(PACKAGE_CODE_FONTS[typeface]).toEqual(
        CODE_FONTSOURCE[TYPEFACE_FIT[typeface].code]
      )
    }
  })

  it("pins the jsDelivr URL to the same version", () => {
    expect(getFontsourceUrl("geist")).toBe(
      "https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5.3.1/index.css"
    )
  })
})
