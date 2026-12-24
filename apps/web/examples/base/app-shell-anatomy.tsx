"use client"

import * as React from "react"
import { cn } from "cn"

import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPanel,
  AppShellPanelContent,
  AppShellPanelFooter,
  AppShellPanelHeader,
  AppShellStatusBar,
} from "@/styles/base-fabricator/ui/app-shell"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/styles/base-fabricator/ui/sidebar"

/** Marks a region of the frame with the name of the part that draws it. */
function Region({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 items-center justify-center rounded-md border border-dashed bg-muted/40 px-2 py-1 text-center font-mono type-xs text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

export function AppShellAnatomy() {
  return (
    <AppShell storage={null} minMainWidth={280} mobileNav="sidebar">
      <Sidebar>
        <SidebarHeader>
          <Region>WorkspaceSwitcher</Region>
        </SidebarHeader>
        <SidebarContent className="px-2">
          <Region>AppNav</Region>
        </SidebarContent>
        <SidebarFooter>
          <Region>UserMenu</Region>
        </SidebarFooter>
      </Sidebar>
      <AppShellMain>
        <div className="flex p-2 pb-0">
          <Region>TabStrip</Region>
        </div>
        <AppShellHeader>
          <Region>AppShellHeader</Region>
        </AppShellHeader>
        <AppShellContent className="flex p-2 pt-0">
          <Region>AppShellContent</Region>
        </AppShellContent>
      </AppShellMain>
      <AppShellPanel
        id="anatomy"
        label="Right panel"
        defaultOpen
        defaultWidth={240}
      >
        <AppShellPanelHeader>
          <Region>AppShellPanelHeader</Region>
        </AppShellPanelHeader>
        <AppShellPanelContent className="flex px-2">
          <Region>AppShellPanelContent</Region>
        </AppShellPanelContent>
        <AppShellPanelFooter>
          <Region>AppShellPanelFooter</Region>
        </AppShellPanelFooter>
      </AppShellPanel>
      <AppShellStatusBar>
        <Region>AppShellStatusBar</Region>
      </AppShellStatusBar>
    </AppShell>
  )
}
