import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

// A context provider given an object or array written in the JSX hands every
// consumer a new value each time the provider renders, so they all render
// with it: a Toggle Group rendered its twelve items 132 times for one pointer
// sweep this way. The value is memoized (`React.useMemo`) or built outside the
// component. A provider listed below keeps its inline value for the reason
// beside it; a new one doesn't get to join without one.

const REGISTRY = path.join(process.cwd(), "registry")

const PROVIDER_WITH_INLINE_VALUE =
  /<([A-Z][\w.]*(?:Context|Provider))\b[^<>]*?\bvalue=\{\s*[{[]/g

const ALLOWED: Record<string, string> = {
  // One consumer, the strip's menu, which renders with the menu state anyway.
  "fabricator/aria/ui/tab-strip.tsx PopoverContext.Provider":
    "one consumer that renders with it",
  "fabricator/aria/ui/tab-strip.tsx MenuContext.Provider":
    "one consumer that renders with it",
  // A folder shows a handful of files; open in docs/plans/component-performance.md (W3.7).
  "fabricator/shared/ui/folder.tsx FolderFileContext": "W3.7",
  // The native tree's turn is N8 in docs/plans/component-performance.md.
  "native/ui/file-upload.tsx FileUploadContext": "N8",
}

function listComponentFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    // The native typecheck links the demo's node_modules into the tree.
    if (name === "__tests__" || name === "node_modules") return []
    const file = path.join(directory, name)
    if (statSync(file).isDirectory()) return listComponentFiles(file)
    return file.endsWith(".tsx") ? [file] : []
  })
}

function findInlineValues(tree: string) {
  return listComponentFiles(path.join(REGISTRY, tree)).flatMap((file) =>
    Array.from(
      readFileSync(file, "utf8").matchAll(PROVIDER_WITH_INLINE_VALUE),
      ([, provider]) => `${path.relative(REGISTRY, file)} ${provider}`
    )
  )
}

describe("context provider values", () => {
  const found = [
    ...findInlineValues("fabricator"),
    ...findInlineValues("native"),
  ]

  it("are never written inline in the JSX", () => {
    expect(found.filter((entry) => !(entry in ALLOWED))).toEqual([])
  })

  it("leave the allow list once they are fixed", () => {
    expect(
      Object.keys(ALLOWED).filter((entry) => !found.includes(entry))
    ).toEqual([])
  })
})
