"use client"

import * as React from "react"
import { FileTextIcon, GlobeIcon, TerminalIcon } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/styles/base-fabricator/ui/dropdown-menu"
import {
  TabStrip,
  TabStripList,
  TabStripNew,
  TabStripTab,
  useTabStripState,
} from "@/styles/base-fabricator/ui/tab-strip"

const kinds = [
  { kind: "browser", label: "Browser", icon: GlobeIcon },
  { kind: "terminal", label: "Terminal", icon: TerminalIcon },
  { kind: "note", label: "Note", icon: FileTextIcon },
]

export function TabStripLauncher() {
  const count = React.useRef(1)
  const tabs = useTabStripState({
    defaultState: {
      tabs: ["terminal:1"],
      pinned: [],
      recent: [],
      preview: null,
      closed: [],
    },
  })

  return (
    <div className="w-full max-w-xl overflow-hidden rounded-xl border bg-sidebar">
      <TabStrip {...tabs.stripProps} panelId="tab-strip-launcher-panel">
        <TabStripList aria-label="Tools">
          {tabs.state.tabs.map((id) => {
            const tool = kinds.find(({ kind }) => id.startsWith(`${kind}:`))
            return (
              <TabStripTab key={id} value={id} icon={tool?.icon}>
                {tool?.label ?? id}
              </TabStripTab>
            )
          })}
        </TabStripList>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<TabStripNew aria-label="Open a tool" />}
          />
          <DropdownMenuContent align="start" className="min-w-44">
            <DropdownMenuGroup>
              {kinds.map(({ kind, label, icon: Icon }) => (
                <DropdownMenuItem
                  key={kind}
                  onClick={() => {
                    count.current += 1
                    tabs.open(`${kind}:${count.current}`)
                  }}
                >
                  <Icon />
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </TabStrip>
      <div
        id="tab-strip-launcher-panel"
        role="tabpanel"
        aria-label="Tool"
        className="min-h-32 border-t bg-background p-4 type-sm text-muted-foreground"
      >
        {tabs.activeId ?? "Open a tool with the plus."}
      </div>
    </div>
  )
}
