import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const registry = join(import.meta.dirname, "../registry")

describe("icon placeholders", () => {
  // The site keeps the first mapping it finds for a name, so one stray plus
  // turned the Video Player's full screen button into "+" in other icon packs.
  it("draws a plus or minus only for icons named after one", () => {
    const wrong = ["bases", "fabricator"].flatMap((dir) =>
      readdirSync(join(registry, dir), { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".tsx"))
        .flatMap((file) => {
          const source = readFileSync(join(registry, dir, file), "utf8")
          return Array.from(
            source.matchAll(/<IconPlaceholder\s[^>]*?\/>/g),
            ([placeholder]) => placeholder
          )
            .filter((placeholder) =>
              /="(?:PlusSignIcon|MinusSignIcon|IconPlus|IconMinus|PlusIcon|MinusIcon)"/.test(
                placeholder.replace(/lucide="\w+"/, "")
              )
            )
            .map((placeholder) => placeholder.match(/lucide="(\w+)"/)?.[1])
            .filter((name) => !name || !/Plus|Minus/.test(name))
            .map((name) => `${dir}/${file}: ${name}`)
        })
    )
    expect(wrong).toEqual([])
  })
})
