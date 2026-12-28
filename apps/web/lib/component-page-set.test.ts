import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { ui } from "@/registry/bases/base/ui/_registry"
import {
  FABRICATOR_EXCLUDED_ITEMS,
  fabricatorItems,
} from "@/registry/fabricator/registry"
import { nativeItems } from "@/registry/native/_registry"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "..")

const readPages = (folder: string) =>
  readdirSync(path.join(WEB, folder))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => file.slice(0, -4))
    .sort()

const parityExceptions: { kind: string; name: string }[] = JSON.parse(
  readFileSync(path.join(WEB, "registry/native/parity-exceptions.json"), "utf8")
)
const pages = readPages("content/docs/components")
const web = [...ui, ...fabricatorItems].filter(
  (item) => !(item.name in FABRICATOR_EXCLUDED_ITEMS)
)
const native = nativeItems

describe("component catalog", () => {
  it("matches the two public registries including composed items", () => {
    // Web components whose native version waits, each with a dated reason.
    const deferred = parityExceptions
      .filter(({ kind, name }) => kind === "component" && pages.includes(name))
      .map(({ name }) => name)
    for (const items of [web, native]) {
      const names = items
        .filter(
          (item) =>
            ["registry:ui", "registry:component"].includes(item.type) &&
            ![
              "example",
              "sounds",
              "form",
              "sonner",
              "direction",
              "fabricator-root",
              "time-wheel",
              "blueprint",
              "scroll-area",
            ].includes(item.name)
        )
        .map((item) => item.name)
      const waiting = items === native ? deferred : []
      expect([...names, ...waiting].sort()).toEqual(pages)
    }
  })

  it("preserves compatibility installs without component pages", () => {
    for (const name of [
      "scroll-area",
      "density",
      "blueprint",
      "sonner",
      "direction",
      "fabricator-root",
      "time-wheel",
    ]) {
      expect(pages).not.toContain(name)
      expect(native.some((item) => item.name === name)).toBe(true)
      if (
        ["density", "blueprint", "scroll-area", "sonner", "direction"].includes(
          name
        )
      )
        expect(web.some((item) => item.name === name)).toBe(true)
    }
  })
})
