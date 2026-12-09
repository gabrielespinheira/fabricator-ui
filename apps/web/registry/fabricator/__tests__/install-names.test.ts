import path from "node:path"
import { expect, it } from "vitest"

import { fabricatorItems } from "@/registry/fabricator/registry"
import { nativeItems } from "@/registry/native/_registry"

type Item = { files?: ReadonlyArray<{ path: string }> }

// After writing files, shadcn re-resolves each "@/" import against every
// written file with the same name and ranks .tsx above .ts before the exact
// path, so lib/x.ts loses its importers to ui/x.tsx.
function findExtensionClashes(items: ReadonlyArray<Item>) {
  const extensions = new Map<string, Set<string>>()
  for (const file of items.flatMap((item) => item.files ?? [])) {
    const extension = path.extname(file.path)
    if (extension !== ".ts" && extension !== ".tsx") continue
    const name = path.basename(file.path, extension)
    const seen = extensions.get(name) ?? new Set<string>()
    seen.add(extension)
    extensions.set(name, seen)
  }
  return [...extensions]
    .filter(([, seen]) => seen.size > 1)
    .map(([name]) => name)
}

it("names no web file the same as another with a different extension", () => {
  expect(findExtensionClashes(fabricatorItems)).toEqual([])
})

it("names no native file the same as another with a different extension", () => {
  expect(findExtensionClashes(nativeItems)).toEqual([])
})
