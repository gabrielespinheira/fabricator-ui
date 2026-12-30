import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { createStyleMap } from "@/registry/compiler"
import { ALLOWLIST } from "@/registry/compiler/transform-style-map"

// The build swaps a `cn-*` placeholder for its Tailwind classes. One it misses
// reaches an installed app as a class with no rule, and only the site's block
// pages, which load the style map itself, still look right. So this reads the
// components the build wrote, less the few it keeps on purpose. The native build
// refuses one it can't reach.

const WEB = path.resolve(import.meta.dirname, "../../..")
const BUILT = path.join(WEB, "styles/base-fabricator/ui")
const COMMENT_LINES = /^\s*(?:\/\/|\/?\*).*$/gm

describe("placeholders", () => {
  const styleMap = createStyleMap(
    readFileSync(path.join(WEB, "registry/styles/style-fabricator.css"), "utf8")
  )
  const files = readdirSync(BUILT).filter((file) => /\.tsx?$/.test(file))

  it.each(files)("%s has none left", (file) => {
    const code = readFileSync(path.join(BUILT, file), "utf8").replace(
      COMMENT_LINES,
      ""
    )
    const left = code.match(/(?<=["'` ])cn-[a-z][a-z0-9-]*/g) ?? []
    expect(
      left.filter((name) => name in styleMap && !ALLOWLIST.has(name))
    ).toEqual([])
  })
})
