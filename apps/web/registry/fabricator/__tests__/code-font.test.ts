import { createHash } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { CODE_FONT_FAMILY } from "@/registry/fabricator/package-fonts"

const FONTS = path.resolve(import.meta.dirname, "../assets/fonts")
const files = readdirSync(path.join(FONTS, "code")).sort()

/** The tables of a TrueType file, by tag. */
function readTables(font: Buffer) {
  return new Map(
    Array.from({ length: font.readUInt16BE(4) }, (_, index) => {
      const record = 12 + index * 16
      const offset = font.readUInt32BE(record + 8)
      return [
        font.toString("latin1", record, record + 4),
        font.subarray(offset, offset + font.readUInt32BE(record + 12)),
      ] as const
    })
  )
}

/** The OpenType features a GSUB table lists. */
function readFeatures(gsub: Buffer) {
  const list = gsub.readUInt16BE(6)
  return Array.from({ length: gsub.readUInt16BE(list) }, (_, index) =>
    gsub.toString("latin1", list + 2 + index * 6, list + 6 + index * 6)
  )
}

describe("the code font", () => {
  // A file changed by hand, or a source changed without a build, shows here.
  it("is the build its README lists, byte for byte", () => {
    const readme = readFileSync(path.join(FONTS, "README.md"), "utf8")
    expect(files).toHaveLength(5)
    for (const file of files) {
      const content = readFileSync(path.join(FONTS, "code", file))
      const hash = createHash("sha256").update(content).digest("hex")
      expect(readme, file).toMatch(
        new RegExp(
          `\\| ${file.replaceAll(".", "\\.")} +\\| ${content.length.toLocaleString("en-US")} +\\| ${hash} \\|`
        )
      )
    }
  })

  it("joins operators by default and keeps every cut in one family", () => {
    for (const file of files.filter((name) => name.endsWith(".ttf"))) {
      const tables = readTables(readFileSync(path.join(FONTS, "code", file)))
      const features = readFeatures(tables.get("GSUB")!)
      expect(features, file).toContain("calt")
      expect(features, file).not.toContain("ss11")
      const name = tables.get("name")!.swap16().toString("utf16le")
      expect(name, file).toContain(CODE_FONT_FAMILY)
      expect(name, file).toContain(path.parse(file).name)
    }
  })
})
