"use client"

import * as React from "react"

import {
  FileTree,
  type FileTreeNode,
  type FileTreeStatus,
} from "@/styles/base-fabricator/ui/file-tree"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

// What `git status --porcelain` reports, by path.
const changes: [path: string, status: FileTreeStatus][] = [
  ["apps/web/components/file-tree.tsx", "modified"],
  ["apps/web/components/file-tree.test.tsx", "added"],
  ["apps/web/components/tree-view.tsx", "deleted"],
  ["apps/web/app/layout.tsx", "conflict"],
  ["apps/web/lib/file-icons.ts", "renamed"],
  ["packages/icons/src/folder-open.svg", "untracked"],
  ["packages/icons/src/folder-git.svg", "untracked"],
  ["package.json", "modified"],
  ["bun.lock", "modified"],
]

/** Builds folders from the changed paths, keeping their order. */
function toTree(entries: typeof changes): FileTreeNode[] {
  const root: FileTreeNode[] = []
  for (const [path, status] of entries) {
    const parts = path.split("/")
    let level = root
    parts.forEach((name, index) => {
      const id = parts.slice(0, index + 1).join("/")
      const isFile = index === parts.length - 1
      let node = level.find((entry) => entry.id === id)
      if (!node) {
        node = isFile ? { id, name, status } : { id, name, children: [] }
        level.push(node)
      }
      if (!isFile) level = node.children as FileTreeNode[]
    })
  }
  return root
}

/** One row per file, its folder as the description. */
function toList(entries: typeof changes): FileTreeNode[] {
  return entries.map(([path, status]) => {
    const slash = path.lastIndexOf("/")
    return {
      id: path,
      name: path.slice(slash + 1),
      description: slash > 0 ? path.slice(0, slash) : undefined,
      status,
    }
  })
}

const tree = toTree(changes)
const list = toList(changes)
const folders = [
  "apps",
  "apps/web",
  "apps/web/components",
  "apps/web/app",
  "apps/web/lib",
  "packages",
  "packages/icons",
  "packages/icons/src",
]

export function FileTreeChanges() {
  const [view, setView] = React.useState<"tree" | "list">("tree")
  return (
    <div className="w-full max-w-sm overflow-hidden rounded-xl bg-surface-2 shadow-surface-2">
      <div className="flex min-h-10 items-center gap-(--density-gap-8) px-3 py-1">
        <span
          id="file-tree-changes-title"
          className="me-auto type-xs font-medium text-muted-foreground"
        >
          Changes
        </span>
        <ToggleGroup
          aria-label="View as"
          size="sm"
          value={[view]}
          onValueChange={(value) => {
            const next = value.find((entry) => entry !== view)
            if (next === "tree" || next === "list") setView(next)
          }}
        >
          <ToggleGroupItem value="tree">Tree</ToggleGroupItem>
          <ToggleGroupItem value="list">List</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <FileTree
        key={view}
        aria-labelledby="file-tree-changes-title"
        viewportHeight={360}
        nodes={view === "tree" ? tree : list}
        defaultExpandedIds={folders}
        defaultSelectedIds={["apps/web/components/file-tree.tsx"]}
      />
    </div>
  )
}
