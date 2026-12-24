"use client"

import * as React from "react"

import { BellIcon, LogOutIcon, UserIcon } from "@/lib/site-icons"
import {
  AppNav,
  AppNavBottomBar,
  type AppNavGroup,
} from "@/styles/base-fabricator/ui/app-nav"
import {
  AppShell,
  AppShellHeader,
  AppShellMain,
  AppShellPanel,
  AppShellPanelTrigger,
  AppShellStatusBar,
  AppShellTitlebar,
  type AppShellWindow,
} from "@/styles/base-fabricator/ui/app-shell"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/styles/base-fabricator/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarRail,
  SidebarTrigger,
} from "@/styles/base-fabricator/ui/sidebar"
import { UserMenu } from "@/styles/base-fabricator/ui/user-menu"
import { WorkspaceSwitcher } from "@/styles/base-fabricator/ui/workspace-switcher"

import {
  getTabsPlacement,
  NO_PREVIEW_PARTS,
  type PlaygroundOptions,
  type ShellPreviewParts,
} from "../_lib/options"
import { USER, WORKSPACES } from "./playground-data"

function UserMenuItems() {
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuItem>
          <UserIcon />
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem>
          <BellIcon />
          Notifications
        </DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem>
          <LogOutIcon />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </>
  )
}

/**
 * An App Shell put together from the option cards' choices, so the playground
 * and the desktop example honour every option the same way. They bring the
 * navigation, the tab strip, the panel, the status bar and the page. The panel
 * and the status bar show only when `parts` asks for them: no option installs
 * them, a preview adds them as a project would.
 */
export function OptionShell({
  options,
  parts = NO_PREVIEW_PARTS,
  storageKey,
  shellWindow,
  workspaces = WORKSPACES,
  user = USER,
  groups,
  navLabel,
  sidebarTools,
  pathname,
  renderLink,
  brand,
  bottomNavClassName,
  pageTitle,
  tabStrip,
  panelId,
  panelLabel,
  panelViews,
  isPanelOpenByDefault = true,
  panel,
  status,
  children,
}: {
  options: PlaygroundOptions
  parts?: ShellPreviewParts
  storageKey: string
  shellWindow?: AppShellWindow
  workspaces?: React.ComponentProps<typeof WorkspaceSwitcher>["workspaces"]
  user?: React.ComponentProps<typeof UserMenu>["user"]
  groups: AppNavGroup[]
  navLabel?: string
  sidebarTools?: React.ReactNode
  pathname: string
  renderLink: (item: {
    id?: string
    href?: string
    badge?: number | string
  }) => React.ReactElement
  /** Stands in the sidebar's header without a workspace switcher. */
  brand?: React.ReactNode
  bottomNavClassName?: string
  pageTitle: React.ReactNode
  tabStrip: React.ReactNode
  panelId: string
  panelLabel: string
  panelViews?: React.ComponentProps<typeof AppShellPanel>["views"]
  isPanelOpenByDefault?: boolean
  panel: React.ReactNode
  status: React.ReactNode
  children: React.ReactNode
}) {
  const [workspace, setWorkspace] = React.useState(workspaces[0]?.id)
  const tabsPlacement = getTabsPlacement(options)

  return (
    <AppShell
      storageKey={storageKey}
      storage={null}
      peek={options.peek}
      window={shellWindow}
      titlebar={
        tabsPlacement === "titlebar" ? (
          <AppShellTitlebar>{tabStrip}</AppShellTitlebar>
        ) : undefined
      }
    >
      <Sidebar collapsible={options.collapse}>
        <SidebarHeader className="flex-row items-center">
          {options.account === "header" && (
            <UserMenu variant="mark" align="start" user={user}>
              <UserMenuItems />
            </UserMenu>
          )}
          {options.switcher === "none" ? (
            brand
          ) : (
            <div className="min-w-0 flex-1">
              <WorkspaceSwitcher
                variant={options.switcher}
                size={options.account === "header" ? "mark" : "row"}
                workspaces={workspaces}
                activeId={workspace}
                onSelect={setWorkspace}
                onCreate={() => {}}
                onManage={() => {}}
              />
            </div>
          )}
          {/* Desktop windows keep the toggle in their top band instead. */}
          {!shellWindow && options.collapse !== "none" && (
            <SidebarTrigger className="ms-auto group-data-[collapsible=icon]:hidden" />
          )}
        </SidebarHeader>
        {sidebarTools && (
          <SidebarGroup className="py-0">{sidebarTools}</SidebarGroup>
        )}
        <SidebarContent>
          <AppNav
            aria-label={navLabel}
            groups={groups}
            pathname={pathname}
            renderLink={renderLink}
          />
        </SidebarContent>
        {options.account === "footer" && (
          <SidebarFooter>
            <UserMenu user={user}>
              <UserMenuItems />
            </UserMenu>
          </SidebarFooter>
        )}
        {options.collapse !== "none" && <SidebarRail />}
      </Sidebar>
      <AppShellMain>
        <AppShellHeader>
          {tabsPlacement === "header" ? (
            tabStrip
          ) : (
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {pageTitle}
            </span>
          )}
          {parts.panel && <AppShellPanelTrigger panel={panelId} />}
        </AppShellHeader>
        {children}
        <AppNavBottomBar
          groups={groups}
          pathname={pathname}
          renderLink={renderLink}
          className={bottomNavClassName}
        />
      </AppShellMain>
      {parts.panel && (
        <AppShellPanel
          id={panelId}
          label={panelLabel}
          defaultOpen={isPanelOpenByDefault}
          views={panelViews}
        >
          {panel}
        </AppShellPanel>
      )}
      {parts.status && <AppShellStatusBar>{status}</AppShellStatusBar>}
    </AppShell>
  )
}
