import { readFile } from "node:fs/promises"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { z } from "zod"

import { readPackageRegistryFiles } from "./package-registry-files"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "..")

describe("Base UI standalone blocks", () => {
  const base = "base"
  it("includes every local module imported by a copied block", async () => {
    const root = path.join(WEB, "public/r/styles/icons-fabricator", base)
    const prefix = `registry/${base}-fabricator/`
    const { items } = z
      .object({
        items: z.array(z.object({ name: z.string(), type: z.string() })),
      })
      .parse(
        JSON.parse(await readFile(path.join(root, "registry.json"), "utf8"))
      )
    const blocks = items.filter((item) => item.type === "registry:block")
    expect(blocks.length).toBeGreaterThan(0)
    const missing = new Set<string>()
    for (const { name } of blocks) {
      const files = await readPackageRegistryFiles(root, prefix, [
        name,
        "index",
      ])
      for (const [file, code] of files) {
        // A code editor's sample files are text in a template, with imports of
        // their own.
        const imports = code.replace(/`(?:\\.|[^`\\])*`/g, "``")
        for (const [, source] of imports.matchAll(
          /(?:from\s+|import\s*\(?\s*)["']([^"']+)["']/g
        )) {
          if (!source.startsWith("@/" + prefix) && !source.startsWith("."))
            continue
          const target = source.startsWith(".")
            ? path.posix.join(path.posix.dirname(file), source)
            : source.slice(prefix.length + 2)
          if (
            !["", ".ts", ".tsx", "/index.ts", "/index.tsx"].some((extension) =>
              files.has(target + extension)
            )
          )
            missing.add(`${name} needs ${target}`)
        }
      }
    }
    expect([...missing]).toEqual([])
  }, 30000)
})
