"use client"

import {
  FileTree,
  type FileTreeNode,
} from "@/styles/base-fabricator/ui/file-tree"
import { CopyCommand } from "@/app/(app)/blocks/_components/copy-command"

// What `add dropdown-menu` writes into a project: the component and the
// pieces it is built from.
const ADDED_FILES: FileTreeNode[] = [
  {
    id: "components",
    name: "components",
    children: [
      {
        id: "components/ui",
        name: "ui",
        children: [
          { id: "components/ui/density.tsx", name: "density.tsx" },
          { id: "components/ui/dropdown-menu.tsx", name: "dropdown-menu.tsx" },
        ],
      },
    ],
  },
  {
    id: "hooks",
    name: "hooks",
    children: [{ id: "hooks/use-submenu-aim.ts", name: "use-submenu-aim.ts" }],
  },
  {
    id: "lib",
    name: "lib",
    children: [
      { id: "lib/fluid-hover.tsx", name: "fluid-hover.tsx" },
      { id: "lib/submenu-aim-model.ts", name: "submenu-aim-model.ts" },
    ],
  },
]

export function OwnCodeVisual() {
  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-surface-2 p-6 shadow-surface-2">
      <CopyCommand args="add dropdown-menu" className="w-full" />
      <div className="rounded-2xl bg-surface-3 p-2 shadow-surface-3">
        <FileTree
          aria-label="Files the command adds"
          nodes={ADDED_FILES}
          defaultExpandedIds={["components", "components/ui", "hooks", "lib"]}
          defaultSelectedIds={["components/ui/dropdown-menu.tsx"]}
        />
      </div>
      <p className="text-[13px] text-muted-foreground">
        The menu, its gliding highlight and its submenu logic, as source in your
        project.
      </p>
    </div>
  )
}

const AGENT_LINES = [
  {
    who: "You",
    text: "Add a billing settings page with plan, seats and invoices.",
  },
  {
    who: "Assistant",
    text: "Searching the Fabricator registry… found card, tabs, progress, switch and data-table.",
  },
  {
    who: "Assistant",
    text: "Installed 5 components and laid the page out the DESIGN.md way: one primary action, surfaces instead of lines.",
  },
]

export function AgentVisual() {
  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-surface-2 p-6 shadow-surface-2">
      <CopyCommand args="mcp init --client claude" className="w-full" />
      <ol className="flex flex-col gap-3 rounded-2xl bg-surface-3 p-4 shadow-surface-3">
        {AGENT_LINES.map((line, index) => (
          <li key={index} className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-muted-foreground">
              {line.who}
            </span>
            <span className="text-[14px] leading-relaxed">{line.text}</span>
          </li>
        ))}
      </ol>
      <p className="text-[13px] text-muted-foreground">
        An example session. The MCP server lets your assistant search and
        install components; the skill and DESIGN.md teach it the layout rules.
      </p>
    </div>
  )
}
