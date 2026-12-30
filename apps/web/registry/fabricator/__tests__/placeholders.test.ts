import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { createStyleMap, transformStyle } from "@/registry/compiler"

// The build swaps a `cn-*` placeholder for its Tailwind classes. One it misses
// reaches an installed app as a class with no rule, and only the site's block
// pages, which load the style map itself, still look right. So this runs the
// build's own transform on every component and reads what is left.

const WEB = path.resolve(import.meta.dirname, "../../..")
const read = (file: string) => readFileSync(path.join(WEB, file), "utf8")

const TREES = [
  { name: "web", dir: "registry/fabricator/shared/ui", style: "fabricator" },
  { name: "native", dir: "registry/native/ui", style: "native" },
]

describe.each(TREES)("$name placeholders", ({ dir, style }) => {
  const styleMap = createStyleMap(read(`registry/styles/style-${style}.css`))
  const files = readdirSync(path.join(WEB, dir)).filter((file) =>
    /\.tsx?$/.test(file)
  )

  it.each(files)("%s compiles every one", async (file) => {
    const source = read(`${dir}/${file}`)
    if (!source.includes("cn-")) return
    const compiled = await transformStyle(source, { styleMap })
    const left = compiled.match(/(?<=["'` ])cn-[a-z][a-z0-9-]*/g) ?? []
    expect(left.filter((entry) => entry in styleMap)).toEqual([])
  })
})
