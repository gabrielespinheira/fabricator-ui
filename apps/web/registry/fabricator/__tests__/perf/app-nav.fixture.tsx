import * as React from "react"

import {
  EMPTY_NAV_PREFERENCES,
  type NavPreferences,
} from "@/registry/bases/__base__/lib/app-shell-model"
import { AppNav, type AppNavGroup } from "@/registry/bases/__base__/ui/app-nav"
import {
  Sidebar,
  SidebarContent,
  SidebarInset,
  SidebarProvider,
  SidebarRail,
} from "@/registry/bases/__base__/ui/sidebar"
import * as tooltip from "@/registry/bases/__base__/ui/tooltip"

import { mountFixture } from "./mount"

// React Aria's tooltips need no provider.
const TooltipProvider: React.ComponentType<{ children: React.ReactNode }> =
  "TooltipProvider" in tooltip ? tooltip.TooltipProvider : React.Fragment

// A row draws its icon each time it renders: the count of these is the count
// of row renders, into the `renders` column.
function RowIcon(props: { className?: string }) {
  window.__perf.renders += 1
  return <svg viewBox="0 0 24 24" width="16" height="16" {...props} />
}

const actions = [
  { id: "rename", label: "Rename", onSelect: () => {} },
  { id: "archive", label: "Archive", onSelect: () => {} },
]

// 10 groups of 16 rows; every fourth row has three pages under it: 200 rows.
const groups: AppNavGroup[] = Array.from({ length: 10 }, (_, group) => ({
  id: `group-${group}`,
  label: `Team ${group}`,
  reorderable: true,
  items: Array.from({ length: 16 }, (_, index) => {
    const id = `${group}-${index}`
    return {
      id,
      label: `Project ${id}`,
      href: `/p/${id}`,
      icon: RowIcon,
      actions,
      badge: index % 5 === 0 ? index + 1 : undefined,
      children:
        index % 4 === 0
          ? ["pages", "posts", "media"].map((child) => ({
              id: `${id}-${child}`,
              label: child,
              href: `/p/${id}/${child}`,
            }))
          : undefined,
    }
  }),
}))

function Nav() {
  const [path, setPath] = React.useState("/p/0-1")
  const [preferences, setPreferences] = React.useState<NavPreferences>(
    EMPTY_NAV_PREFERENCES
  )
  React.useEffect(() => {
    window.__perf.navigate = setPath
  }, [])
  return (
    <AppNav
      groups={groups}
      pathname={path}
      preferences={preferences}
      onPreferencesChange={setPreferences}
      customizable
    />
  )
}

const page = Array.from({ length: 500 }, (_, index) => (
  <p key={index}>Paragraph {index}</p>
))

mountFixture({
  nav: () => (
    <TooltipProvider>
      <SidebarProvider persist={false}>
        <Sidebar collapsible="icon">
          <SidebarContent>
            <Nav />
          </SidebarContent>
          <SidebarRail />
        </Sidebar>
        <SidebarInset>{page}</SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  ),
})
