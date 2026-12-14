import * as React from "react"

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/registry/bases/__base__/ui/sidebar"
import * as tooltip from "@/registry/bases/__base__/ui/tooltip"

import { Counted, mountFixture } from "./mount"

// React Aria's tooltips need no provider.
const TooltipProvider: React.ComponentType<{ children: React.ReactNode }> =
  "TooltipProvider" in tooltip ? tooltip.TooltipProvider : React.Fragment

function RowIcon(props: { className?: string }) {
  return <svg viewBox="0 0 24 24" width="16" height="16" {...props} />
}

// 200 rows the way an app writes them: an icon, a tooltip for the collapsed
// rail, and on some an action or a count. Made once, so only the sidebar's
// own contexts and state can render them again.
const rows = Array.from({ length: 200 }, (_, index) => (
  <Counted key={index}>
    <SidebarMenuItem>
      <SidebarMenuButton icon={RowIcon} tooltip={`Project ${index}`}>
        <span>Project {index}</span>
      </SidebarMenuButton>
      {index % 4 === 0 && (
        <SidebarMenuAction showOnHover aria-label="More">
          <RowIcon />
        </SidebarMenuAction>
      )}
      {index % 4 === 1 && <SidebarMenuBadge>{index}</SidebarMenuBadge>}
    </SidebarMenuItem>
  </Counted>
))

const page = Array.from({ length: 1500 }, (_, index) => (
  <p key={index}>
    <span>Paragraph</span> <b>{index}</b>
  </p>
))

mountFixture({
  sidebar: () => (
    <TooltipProvider>
      <SidebarProvider persist={false}>
        <Sidebar collapsible="icon">
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Projects</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>{rows}</SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarRail />
        </Sidebar>
        <SidebarInset>
          <SidebarTrigger />
          {page}
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  ),
})
