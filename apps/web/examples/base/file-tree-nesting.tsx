"use client"

import {
  FileTree,
  type FileTreeNode,
} from "@/styles/base-fabricator/ui/file-tree"

// A flat project root, as the filesystem lists it.
const nodes: FileTreeNode[] = [
  {
    id: "components",
    name: "components",
    children: [
      { id: "components/button.tsx", name: "button.tsx", status: "modified" },
      {
        id: "components/button.test.tsx",
        name: "button.test.tsx",
        status: "added",
      },
      { id: "components/button.stories.tsx", name: "button.stories.tsx" },
      { id: "components/card.tsx", name: "card.tsx" },
    ],
  },
  { id: ".turbo", name: ".turbo", children: [], muted: true },
  { id: "node_modules", name: "node_modules", children: [], muted: true },
  { id: ".editorconfig", name: ".editorconfig" },
  { id: ".gitignore", name: ".gitignore" },
  { id: ".nvmrc", name: ".nvmrc" },
  { id: "bun.lock", name: "bun.lock", status: "modified" },
  { id: "bunfig.toml", name: "bunfig.toml" },
  { id: "package.json", name: "package.json", status: "modified" },
  { id: "README.md", name: "README.md" },
  { id: "turbo.json", name: "turbo.json" },
  { id: "vite.config.ts", name: "vite.config.ts" },
]

// Which files hold which, as in VS Code's explorer.fileNesting.patterns.
const nesting = {
  "package.json": [
    ".turbo",
    "node_modules",
    ".editorconfig",
    ".gitignore",
    ".nvmrc",
    "bun*",
    "turbo.json",
    "vite.config.*",
  ],
  "*.tsx": ["${capture}.test.tsx", "${capture}.stories.tsx"],
}

export function FileTreeNesting() {
  return (
    <div className="w-full max-w-sm overflow-hidden rounded-xl bg-surface-2 shadow-surface-2">
      <FileTree
        aria-label="Project files"
        viewportHeight={360}
        nodes={nodes}
        nesting={nesting}
        defaultExpandedIds={["components", "package.json"]}
      />
    </div>
  )
}
