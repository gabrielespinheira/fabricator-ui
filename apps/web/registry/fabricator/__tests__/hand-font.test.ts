import { createHash } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import {
  getHandFontFace,
  HAND_FONT_FAMILY,
  HAND_FONT_WEB_FILE,
} from "@/registry/fabricator/package-fonts"
import { HAND_FONT } from "@/registry/fabricator/shared/lib/canvas-svg"

const FONTS = path.resolve(import.meta.dirname, "../assets/fonts")
const files = readdirSync(path.join(FONTS, "hand")).sort()

describe("the handwriting", () => {
  it("is the build its README lists, byte for byte", () => {
    const readme = readFileSync(path.join(FONTS, "README.md"), "utf8")
    expect(files).toHaveLength(3)
    for (const file of files) {
      const content = readFileSync(path.join(FONTS, "hand", file))
      const hash = createHash("sha256").update(content).digest("hex")
      expect(readme, file).toMatch(
        new RegExp(
          `\\| ${file.replaceAll(".", "\\.")} +\\| ${content.length.toLocaleString("en-US")} +\\| ${hash} \\|`
        )
      )
    }
  })

  // The Canvas ships apart from the theme package, so it names the font itself.
  it("goes by the name the Canvas draws and exports with", () => {
    expect(HAND_FONT).toBe(HAND_FONT_FAMILY)
    expect(files).toContain(HAND_FONT_WEB_FILE)
    expect(getHandFontFace("./fonts")).toContain(
      `url("./fonts/${HAND_FONT_WEB_FILE}")`
    )
  })
})
