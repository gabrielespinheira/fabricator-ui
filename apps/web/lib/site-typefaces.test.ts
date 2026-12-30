import { readFileSync } from "node:fs"
import path from "node:path"
import postcss from "postcss"
import { describe, expect, it } from "vitest"

import { TYPEFACES } from "@/registry/fabricator/typeface"

import { getTypefaceStyle } from "./site-typefaces"

const css = postcss.parse(
  readFileSync(path.join(__dirname, "../app/fabricator-site.css"), "utf8")
)

describe("the site's typeface rules", () => {
  it("give each face the registry's fit, and leave code its own font", () => {
    for (const typeface of TYPEFACES) {
      // Inter is the page's own face, with no rule.
      if (typeface === "inter") continue
      const declared: Record<string, string> = {}
      css.walkRules(`:root[data-font="${typeface}"]`, (rule) => {
        rule.walkDecls((decl) => {
          declared[decl.prop] = decl.value.replace(/\s+/g, " ").trim()
        })
      })
      const {
        "--font-heading-tracking": heading,
        fontSizeAdjust: _fit,
        ...style
      } = getTypefaceStyle(typeface)
      expect(declared).toEqual(style)
      expect(heading).toBe(style["--font-tracking"])
    }
  })
})
