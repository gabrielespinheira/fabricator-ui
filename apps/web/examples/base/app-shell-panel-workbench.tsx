"use client"

import * as React from "react"
import {
  FileDiffIcon,
  FileTextIcon,
  GlobeIcon,
  TerminalIcon,
} from "lucide-react"

import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelExpand,
  AppShellPanelHeader,
  AppShellPanelTrigger,
} from "@/styles/base-fabricator/ui/app-shell"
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

const tools = {
  browser: { label: "Browser", icon: GlobeIcon },
  terminal: { label: "Terminal", icon: TerminalIcon },
  changes: { label: "Changes", icon: FileDiffIcon },
  file: { label: "File", icon: FileTextIcon },
}

type ToolKind = keyof typeof tools

function isToolKind(value: string): value is ToolKind {
  return value in tools
}

/** A tab's id carries what it is: "terminal:2" is the second terminal. */
function getTool(id: string) {
  const [kind = ""] = id.split(":")
  return isToolKind(kind) ? tools[kind] : tools.file
}

function ToolPanel() {
  const count = React.useRef(1)
  const tabs = useTabStripState({
    defaultState: {
      tabs: ["browser:1", "terminal:1"],
      pinned: [],
      recent: ["browser:1"],
      preview: null,
      closed: [],
    },
  })
  const openTool = (kind: string) => {
    count.current += 1
    tabs.open(`${kind}:${count.current}`)
  }
  const active = tabs.activeId ? getTool(tabs.activeId) : null

  return (
    <AppShellPanel
      id="tools"
      label="Tools"
      defaultOpen
      defaultWidth={420}
      maxWidth={760}
    >
      <AppShellPanelHeader>
        <TabStrip
          {...tabs.stripProps}
          onNew={() => openTool("terminal")}
          panelId="tool-content"
          className="flex-1"
        >
          <TabStripList aria-label="Tools">
            {tabs.state.tabs.map((id) => {
              const { label, icon } = getTool(id)
              return (
                <TabStripTab key={id} value={id} icon={icon}>
                  {label}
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
                {Object.entries(tools).map(([kind, { label, icon: Icon }]) => (
                  <DropdownMenuItem key={kind} onClick={() => openTool(kind)}>
                    <Icon />
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </TabStrip>
        <AppShellPanelExpand />
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelContent
        id="tool-content"
        role="tabpanel"
        aria-label={active?.label ?? "Tools"}
        className="flex items-center justify-center text-muted-foreground"
      >
        {active ? active.label : "Open a tool with the plus."}
      </AppShellPanelContent>
    </AppShellPanel>
  )
}

export function AppShellPanelWorkbench() {
  const tabs = useTabStripState({
    defaultState: {
      tabs: ["shell", "docs"],
      pinned: [],
      recent: ["shell"],
      preview: null,
      closed: [],
    },
  })
  const titles: Record<string, string> = {
    shell: "Fix the resize handle",
    docs: "Write the changelog",
  }

  return (
    <AppShell storage={null} minMainWidth={320}>
      <AppShellMain>
        <AppShellHeader trigger="never">
          <TabStrip
            {...tabs.stripProps}
            panelId="session-content"
            className="flex-1"
          >
            <TabStripList aria-label="Sessions">
              {tabs.state.tabs.map((id) => (
                <TabStripTab key={id} value={id}>
                  {titles[id] ?? "Session"}
                </TabStripTab>
              ))}
            </TabStripList>
          </TabStrip>
          <AppShellPanelTrigger panel="tools" />
        </AppShellHeader>
        <AppShellContent
          id="session-content"
          role="tabpanel"
          aria-label="Session"
          className="flex items-center justify-center p-6 text-muted-foreground"
        >
          <h1>{tabs.activeId ? titles[tabs.activeId] : "No open sessions"}</h1>
        </AppShellContent>
      </AppShellMain>
      <ToolPanel />
    </AppShell>
  )
}
