import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { BLOCKS } from "@fabricator-ui/setup"
import { describe, expect, it } from "vitest"

import { fabricatorItems } from "../registry/fabricator/registry"
import { nativeItems } from "../registry/native/_registry"

const registry = join(import.meta.dirname, "../registry")

// Six takes on the same page: an app keeps one.
const SHARED_TARGETS = ["app/dashboard/page.tsx"]

/** Where a file lands in an app: its target, or its name in its type's folder. */
const getPlace = (file: { path: string; type: string; target?: string }) =>
  file.target || `${file.type}/${file.path.split("/").at(-1)}`

const getPageTarget = (
  files: readonly { path: string; target?: string }[] = []
) => files.find(({ path }) => path.endsWith("/page.tsx"))?.target

function findClashes(
  items: readonly {
    type: string
    files?: readonly { path: string; type: string; target?: string }[]
  }[]
) {
  const places = new Map<string, Set<string>>()
  for (const item of items) {
    if (item.type !== "registry:block") continue
    for (const file of item.files ?? []) {
      const place = getPlace(file)
      if (SHARED_TARGETS.includes(place)) continue
      places.set(place, (places.get(place) ?? new Set()).add(file.path))
    }
  }
  return [...places].flatMap(([place, paths]) =>
    paths.size > 1 ? [`${place}: ${[...paths].join(", ")}`] : []
  )
}

describe("installing blocks", () => {
  // `create --blocks` writes the route, `add` the registry's page: one address.
  it("puts a block at the same address with create and add", () => {
    const pages = new Map(
      fabricatorItems.map((item) => [item.name, getPageTarget(item.files)])
    )
    expect(
      BLOCKS.map(({ value, route }) => [value, `app${route}/page.tsx`])
    ).toEqual(BLOCKS.map(({ value }) => [value, pages.get(value)]))
  })

  // The second one installed takes the first one's file, and breaks it.
  it("never has two blocks write one file", () => {
    expect(findClashes(fabricatorItems)).toEqual([])
    expect(findClashes(nativeItems)).toEqual([])
  })

  // An app's copy imports each icon by its own name, beside whatever the file
  // already calls that.
  it("gives no function the name of an icon it draws", () => {
    const files = fabricatorItems
      .filter((item) => item.type === "registry:block")
      .flatMap((item) => (item.files ?? []).map((file) => file.path))
      .filter((path) => path.endsWith(".tsx"))
    const clashes = [...new Set(files)].flatMap((path) => {
      const source = readFileSync(
        join(registry, "fabricator/shared", path),
        "utf8"
      )
      const declared = new Set(
        Array.from(
          source.matchAll(
            /^(?:export )?(?:default )?(?:async )?(?:function|const|let|class|type|interface) (\w+)/gm
          ),
          (match) => match[1]
        )
      )
      return Array.from(
        source.matchAll(
          /\b(?:lucide|tabler|hugeicons|phosphor|remixicon)="(\w+)"/g
        ),
        (match) => match[1]
      )
        .filter((icon) => declared.has(icon))
        .map((icon) => `${path}: ${icon}`)
    })
    expect(clashes).toEqual([])
  })

  // Only a quoted "/media/…" or "/view/…" gets the website's address on its
  // way into an app. One built in a template would ask the app for the file.
  it("quotes the start of every address on the website", () => {
    const files = new Set(
      [...fabricatorItems, ...nativeItems]
        .filter((item) => item.type === "registry:block")
        .flatMap((item) => (item.files ?? []).map((file) => file.path))
    )
    const broken = [...files].flatMap((path) =>
      ["fabricator/shared", "native"]
        .map((root) => join(registry, root, path))
        .filter((file) => existsSync(file))
        .filter((file) =>
          /`\/(?:media|view)\/[^`]*\$\{/.test(readFileSync(file, "utf8"))
        )
    )
    expect(broken).toEqual([])
  })
})
