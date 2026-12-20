import { describe, expect, it } from "vitest"

import {
  getFileTreeItemLabel,
  getFileTreeStatuses,
  isFileTreeExpandable,
  isFileTreeFolder,
  nestFileTreeNodes,
  getFileTreeDeleteNodes,
  getFileTreeIconKind,
  getFileTreeNavigationTarget,
  getFileTreeSelection,
  getFileTreeTypeaheadTarget,
  getVisibleFileTreeNodes,
  removeFileTreeNodes,
  type FileTreeNode,
} from "./file-tree-model"

const nodes: FileTreeNode[] = [
  {
    id: "src",
    name: "src",
    children: [
      { id: "app", name: "app", children: [{ id: "page", name: "page.tsx" }] },
      { id: "locked", name: "locked.ts", disabled: true },
      { id: "style", name: "styles.css" },
    ],
  },
  { id: "readme", name: "README.md" },
  { id: "empty", name: "empty", children: [] },
]

describe("file tree visibility", () => {
  it("walks expanded folders in display order with explicit ARIA positions", () => {
    const rows = getVisibleFileTreeNodes(nodes, ["src", "app"])
    expect(rows.map(({ node }) => node.id)).toEqual([
      "src",
      "app",
      "page",
      "locked",
      "style",
      "readme",
      "empty",
    ])
    expect(rows[2]).toMatchObject({
      level: 3,
      parentId: "app",
      position: 1,
      count: 1,
    })
    expect(rows[4]).toMatchObject({
      level: 2,
      parentId: "src",
      position: 3,
      count: 3,
    })
    expect(
      getVisibleFileTreeNodes(nodes, []).map(({ node }) => node.id)
    ).toEqual(["src", "readme", "empty"])
  })

  it("inherits disabled state from a parent", () => {
    const rows = getVisibleFileTreeNodes(
      [{ ...nodes[0], id: "locked-folder", name: "locked", disabled: true }],
      ["locked-folder"]
    )
    expect(rows.every((row) => row.isDisabled)).toBe(true)
  })
})

describe("file tree selection", () => {
  const rows = getVisibleFileTreeNodes(nodes, ["src", "app"])

  it("replaces a normal selection and toggles additive selections", () => {
    expect(
      getFileTreeSelection(rows, ["readme"], "page", { mode: "multiple" })
    ).toEqual(["page"])
    expect(
      getFileTreeSelection(rows, ["readme"], "page", {
        mode: "multiple",
        toggle: true,
      })
    ).toEqual(["readme", "page"])
    expect(
      getFileTreeSelection(rows, ["readme", "page"], "page", {
        mode: "multiple",
        toggle: true,
      })
    ).toEqual(["readme"])
  })

  it("selects a visible range in either direction, excluding disabled rows", () => {
    expect(
      getFileTreeSelection(rows, [], "readme", {
        mode: "multiple",
        anchorId: "page",
        range: true,
      })
    ).toEqual(["page", "style", "readme"])
    expect(
      getFileTreeSelection(rows, [], "page", {
        mode: "multiple",
        anchorId: "readme",
        range: true,
      })
    ).toEqual(["page", "style", "readme"])
  })

  it("unions additive ranges and uses the target if the anchor was collapsed", () => {
    expect(
      getFileTreeSelection(rows, ["src"], "readme", {
        mode: "multiple",
        anchorId: "style",
        range: true,
        toggle: true,
      })
    ).toEqual(["src", "style", "readme"])
    expect(
      getFileTreeSelection(
        getVisibleFileTreeNodes(nodes, []),
        ["page"],
        "readme",
        { mode: "multiple", anchorId: "page", range: true }
      )
    ).toEqual(["readme"])
  })

  it("honours single, none and disabled selection", () => {
    expect(
      getFileTreeSelection(rows, ["page"], "readme", {
        mode: "single",
        toggle: true,
        range: true,
        anchorId: "page",
      })
    ).toEqual(["readme"])
    expect(getFileTreeSelection(rows, [], "page", { mode: "none" })).toEqual([])
    expect(
      getFileTreeSelection(rows, ["page"], "locked", { mode: "multiple" })
    ).toEqual(["page"])
  })
})

describe("file tree keyboard navigation", () => {
  const rows = getVisibleFileTreeNodes(nodes, ["src", "app"])

  it("moves through visible enabled rows and stops at the ends", () => {
    expect(
      getFileTreeNavigationTarget(rows, "page", "ArrowDown")?.node.id
    ).toBe("style")
    expect(getFileTreeNavigationTarget(rows, "style", "ArrowUp")?.node.id).toBe(
      "page"
    )
    expect(getFileTreeNavigationTarget(rows, "src", "ArrowUp")?.node.id).toBe(
      "src"
    )
    expect(
      getFileTreeNavigationTarget(rows, "empty", "ArrowDown")?.node.id
    ).toBe("empty")
    expect(getFileTreeNavigationTarget(rows, "style", "Home")?.node.id).toBe(
      "src"
    )
    expect(getFileTreeNavigationTarget(rows, "style", "End")?.node.id).toBe(
      "empty"
    )
  })

  it("moves between parents and direct children, leaving collapsed or empty folders alone", () => {
    expect(
      getFileTreeNavigationTarget(rows, "src", "ArrowRight")?.node.id
    ).toBe("app")
    expect(
      getFileTreeNavigationTarget(rows, "page", "ArrowLeft")?.node.id
    ).toBe("app")
    expect(
      getFileTreeNavigationTarget(rows, "empty", "ArrowRight")
    ).toBeUndefined()
    expect(
      getFileTreeNavigationTarget(
        getVisibleFileTreeNodes(nodes, []),
        "src",
        "ArrowRight"
      )
    ).toBeUndefined()
    expect(getFileTreeNavigationTarget([], "missing", "Home")).toBeUndefined()
  })

  it("wraps typeahead, cycles repeated letters and skips disabled matches", () => {
    expect(getFileTreeTypeaheadTarget(rows, "src", "pa")?.node.id).toBe("page")
    expect(getFileTreeTypeaheadTarget(rows, "style", "s")?.node.id).toBe("src")
    expect(getFileTreeTypeaheadTarget(rows, "src", "ss")?.node.id).toBe("style")
    expect(getFileTreeTypeaheadTarget(rows, "src", "locked")).toBeUndefined()
  })
})

describe("file tree delete requests", () => {
  it("removes requested subtrees without mutating the source or losing empty folders", () => {
    const result = removeFileTreeNodes(nodes, ["page", "readme"])
    expect(result.map((node) => node.id)).toEqual(["src", "empty"])
    expect(result[0].children?.[0].children).toEqual([])
    expect(nodes[0].children?.[0].children).toHaveLength(1)
    expect(removeFileTreeNodes(nodes, ["src"]).map((node) => node.id)).toEqual([
      "readme",
      "empty",
    ])
  })
  it("emits a selected folder once, suppressing selected descendants", () => {
    expect(
      getFileTreeDeleteNodes(nodes, ["page", "src", "readme"]).map(
        (node) => node.id
      )
    ).toEqual(["src", "readme"])
  })

  it("includes selected hidden files but excludes stale and disabled ids", () => {
    expect(
      getFileTreeDeleteNodes(nodes, ["page", "locked", "missing"]).map(
        (node) => node.id
      )
    ).toEqual(["page"])
  })
})

describe("file tree icon kinds", () => {
  it("distinguishes empty folders, project folders and file extensions", () => {
    expect(getFileTreeIconKind({ id: "x", name: "app", children: [] })).toBe(
      "app"
    )
    expect(getFileTreeIconKind({ id: "x", name: "misc", children: [] })).toBe(
      "folder"
    )
    expect(getFileTreeIconKind({ id: "x", name: "view.TSX" })).toBe("react")
    expect(getFileTreeIconKind({ id: "x", name: "package.json" })).toBe("json")
    expect(getFileTreeIconKind({ id: "x", name: ".env.local" })).toBe("config")
    expect(getFileTreeIconKind({ id: "x", name: "README.md" })).toBe("markdown")
  })
})

describe("file tree statuses", () => {
  const changes: FileTreeNode[] = [
    {
      id: "src",
      name: "src",
      children: [
        { id: "src/a.ts", name: "a.ts", status: "untracked" },
        {
          id: "src/ui",
          name: "ui",
          children: [
            { id: "src/ui/b.tsx", name: "b.tsx", status: "modified" },
            { id: "src/ui/c.tsx", name: "c.tsx" },
          ],
        },
      ],
    },
    {
      id: "new",
      name: "new",
      status: "untracked",
      children: [
        { id: "new/d.ts", name: "d.ts" },
        {
          id: "new/e",
          name: "e",
          children: [{ id: "new/e/f.ts", name: "f.ts" }],
        },
      ],
    },
    {
      id: "clean",
      name: "clean",
      children: [{ id: "clean/g.ts", name: "g.ts" }],
    },
  ]

  it("keeps a node's own status and rolls the most urgent change up to folders", () => {
    const statuses = getFileTreeStatuses(changes)
    expect(statuses.get("src/a.ts")).toEqual({
      status: "untracked",
      rollup: false,
    })
    expect(statuses.get("src/ui")).toEqual({ status: "modified", rollup: true })
    expect(statuses.get("src")).toEqual({ status: "modified", rollup: true })
    expect(statuses.has("src/ui/c.tsx")).toBe(false)
    expect(statuses.has("clean")).toBe(false)
  })

  it("marks everything inside an untracked folder untracked", () => {
    const statuses = getFileTreeStatuses(changes)
    expect(statuses.get("new")).toEqual({ status: "untracked", rollup: false })
    expect(statuses.get("new/d.ts")).toEqual({
      status: "untracked",
      rollup: false,
    })
    expect(statuses.get("new/e/f.ts")).toEqual({
      status: "untracked",
      rollup: false,
    })
  })

  it("lets a conflict outrank every other change", () => {
    const statuses = getFileTreeStatuses([
      {
        id: "x",
        name: "x",
        children: [
          { id: "x/1", name: "1", status: "modified" },
          { id: "x/2", name: "2", status: "conflict" },
          { id: "x/3", name: "3", status: "deleted" },
        ],
      },
    ])
    expect(statuses.get("x")?.status).toBe("conflict")
  })

  it("names a row with its description and change", () => {
    const statuses = getFileTreeStatuses(changes)
    expect(getFileTreeItemLabel(changes[0]!, statuses.get("src"))).toBe(
      "src, Contains changes"
    )
    expect(
      getFileTreeItemLabel(
        { id: "a", name: "a.ts", description: "lib", status: "deleted" },
        { status: "deleted", rollup: false }
      )
    ).toBe("a.ts, lib, Deleted")
    expect(getFileTreeItemLabel({ id: "b", name: "b.ts" }, undefined)).toBe(
      "b.ts"
    )
  })

  it("caches by the nodes array", () => {
    expect(getFileTreeStatuses(changes)).toBe(getFileTreeStatuses(changes))
  })
})

describe("file tree nesting", () => {
  const flat: FileTreeNode[] = [
    {
      id: "src",
      name: "src",
      children: [
        { id: "src/button.tsx", name: "button.tsx" },
        { id: "src/button.test.tsx", name: "button.test.tsx" },
        { id: "src/button.stories.tsx", name: "button.stories.tsx" },
        { id: "src/card.tsx", name: "card.tsx" },
      ],
    },
    { id: "bun.lock", name: "bun.lock" },
    { id: "package.json", name: "package.json" },
    { id: ".nvmrc", name: ".nvmrc" },
    { id: "README.md", name: "README.md" },
  ]

  it("nests matching siblings under a file, with captures, in every folder", () => {
    const nested = nestFileTreeNodes(flat, {
      "package.json": ["bun.lock", ".nvmrc"],
      "*.tsx": ["${capture}.test.tsx", "${capture}.*.tsx"],
    })
    expect(nested.map((node) => node.id)).toEqual([
      "src",
      "package.json",
      "README.md",
    ])
    const pkg = nested[1]
    expect(pkg).toMatchObject({ kind: "file" })
    expect(pkg?.children?.map((node) => node.id)).toEqual([
      "bun.lock",
      ".nvmrc",
    ])
    const src = nested[0]?.children
    expect(src?.map((node) => node.id)).toEqual([
      "src/button.tsx",
      "src/card.tsx",
    ])
    expect(src?.[0]?.children?.map((node) => node.id)).toEqual([
      "src/button.test.tsx",
      "src/button.stories.tsx",
    ])
    expect(isFileTreeFolder(pkg!)).toBe(false)
    expect(isFileTreeExpandable(pkg!)).toBe(true)
  })

  it("keeps the tree when nothing matches", () => {
    expect(nestFileTreeNodes(flat, {})).toBe(flat)
    expect(nestFileTreeNodes(flat, { "*.md": ["nothing"] })).toBe(flat)
  })

  it("holds folders under a file, but never nests into a folder", () => {
    expect(nestFileTreeNodes(flat, { src: ["README.md"] })).toBe(flat)
    const nested = nestFileTreeNodes(flat, {
      "package.json": ["src"],
      "*.tsx": ["${capture}.test.tsx"],
    })
    expect(nested.map((node) => node.id)).toEqual([
      "bun.lock",
      "package.json",
      ".nvmrc",
      "README.md",
    ])
    const src = nested[1]?.children?.[0]
    expect(src?.id).toBe("src")
    expect(src?.children?.[0]?.children?.map((node) => node.id)).toEqual([
      "src/button.test.tsx",
    ])
  })

  it("nests one level deep, so a holding file is never nested itself", () => {
    const nested = nestFileTreeNodes(
      [
        { id: "a.ts", name: "a.ts" },
        { id: "a.js", name: "a.js" },
        { id: "a.js.map", name: "a.js.map" },
      ],
      { "*.ts": ["${capture}.js"], "*.js": ["${capture}.js.map"] }
    )
    expect(nested.map((node) => node.id)).toEqual(["a.ts", "a.js"])
    expect(nested[1]?.children?.map((node) => node.id)).toEqual(["a.js.map"])
  })

  it("matches pattern text literally apart from the wildcard", () => {
    const nested = nestFileTreeNodes(
      [
        { id: "a+b.ts", name: "a+b.ts" },
        { id: "a+b.d.ts", name: "a+b.d.ts" },
        { id: "aab.d.ts", name: "aab.d.ts" },
      ],
      { "*.ts": ["${capture}.d.ts"] }
    )
    expect(nested[0]?.children?.map((node) => node.id)).toEqual(["a+b.d.ts"])
  })
})

describe("file tree kinds", () => {
  it("treats children as a folder unless the node says it is a file", () => {
    expect(isFileTreeFolder({ id: "a", name: "a", children: [] })).toBe(true)
    expect(isFileTreeExpandable({ id: "a", name: "a", children: [] })).toBe(
      true
    )
    const file = { id: "b", name: "b.ts", kind: "file" as const, children: [] }
    expect(isFileTreeFolder(file)).toBe(false)
    expect(isFileTreeExpandable(file)).toBe(false)
    expect(getFileTreeIconKind({ ...file, name: "package.json" })).toBe("json")
  })

  it("requests a nested file only when it is selected itself", () => {
    const tree: FileTreeNode[] = [
      {
        id: "package.json",
        name: "package.json",
        kind: "file",
        children: [{ id: "bun.lock", name: "bun.lock" }],
      },
    ]
    expect(
      getFileTreeDeleteNodes(tree, ["package.json"]).map((node) => node.id)
    ).toEqual(["package.json"])
    expect(
      getFileTreeDeleteNodes(tree, ["package.json", "bun.lock"]).map(
        (node) => node.id
      )
    ).toEqual(["package.json", "bun.lock"])
  })
})
