"use client"

import * as React from "react"
import { SearchIcon, SquarePenIcon } from "lucide-react"

import {
  AppNav,
  type AppNavGroup,
  type AppNavItem,
} from "@/styles/base-fabricator/ui/app-nav"
import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
} from "@/styles/base-fabricator/ui/app-shell"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarInput,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/styles/base-fabricator/ui/sidebar"
import { Spinner } from "@/styles/base-fabricator/ui/spinner"

const threads: AppNavItem[] = [
  {
    id: "handle",
    label: "Fix the resize handle",
    description: "Running the browser tests",
    href: "/t/handle",
    badge: "running",
  },
  {
    id: "changelog",
    label: "Write the changelog",
    description: "Waiting for your answer",
    href: "/t/changelog",
    status: "unread",
    badge: "4m",
  },
  {
    id: "invoices",
    label: "Apply credit to invoices",
    description: "Opened a pull request",
    href: "/t/invoices",
    badge: "1h",
  },
  {
    id: "search",
    label: "Speed up search",
    description: "Cut the first result to 80ms",
    href: "/t/search",
    badge: "3h",
  },
  {
    id: "icons",
    label: "Redraw the status icons",
    description: "Exported 24 icons",
    href: "/t/icons",
    badge: "1d",
  },
  {
    id: "onboarding",
    label: "Shorten onboarding",
    description: "Removed two steps",
    href: "/t/onboarding",
    badge: "2d",
  },
]

/** A thread at work shows a spinner where the others show their age. */
function renderBadge(item: AppNavItem) {
  if (item.badge === "running") return <Spinner aria-label="Running" />
  return <span className="text-muted-foreground">{item.badge}</span>
}

export function SidebarThreads() {
  const [activeId, setActiveId] = React.useState("changelog")
  const [query, setQuery] = React.useState("")
  const matches = threads.filter((thread) =>
    thread.label.toLowerCase().includes(query.trim().toLowerCase())
  )
  const groups: AppNavGroup[] = [
    {
      id: "threads",
      label: "Threads",
      items: matches,
      limit: 4,
      empty: `No threads match "${query}".`,
    },
    {
      id: "archived",
      label: "Archived",
      items: [],
      collapsible: true,
      empty: "Threads you archive wait here for 30 days.",
    },
  ]

  return (
    <AppShell storage={null} mobileNav="sidebar">
      <Sidebar>
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton icon={SquarePenIcon}>
                <span>New thread</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <search className="relative">
            <SearchIcon className="pointer-events-none absolute start-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <SidebarInput
              type="search"
              aria-label="Search threads"
              placeholder="Search threads"
              className="ps-8"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </search>
        </SidebarHeader>
        <SidebarContent>
          <AppNav
            aria-label="Threads"
            groups={groups}
            activeId={activeId}
            renderBadge={renderBadge}
            renderLink={(item) => (
              <a
                href={item.href}
                onClick={(event) => {
                  event.preventDefault()
                  setActiveId(item.id)
                }}
              />
            )}
          />
        </SidebarContent>
        <SidebarRail />
      </Sidebar>
      <AppShellMain>
        <AppShellHeader>
          <h1 className="truncate">
            {threads.find((thread) => thread.id === activeId)?.label}
          </h1>
        </AppShellHeader>
        <AppShellContent className="flex items-center justify-center p-6 text-muted-foreground">
          The thread opens here.
        </AppShellContent>
      </AppShellMain>
    </AppShell>
  )
}
