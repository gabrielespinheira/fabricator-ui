"use client"

import * as React from "react"
import {
  BellIcon,
  BoxIcon,
  CalendarIcon,
  ChartLineIcon,
  CogIcon,
  FileTextIcon,
  HomeIcon,
  InboxIcon,
  LifeBuoyIcon,
  LogOutIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react"

import {
  getActiveNavItem,
  getNavPath,
} from "@/styles/base-fabricator/lib/app-shell-model"
import {
  AppNav,
  AppNavBottomBar,
  type AppNavGroup,
  type AppNavItem,
} from "@/styles/base-fabricator/ui/app-nav"
import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPageTitle,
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
  SidebarHeader,
  SidebarRail,
} from "@/styles/base-fabricator/ui/sidebar"
import { UserMenu } from "@/styles/base-fabricator/ui/user-menu"
import { WorkspaceSwitcher } from "@/styles/base-fabricator/ui/workspace-switcher"

const workspaces = [
  { id: "acme", name: "Acme Inc", description: "Enterprise" },
  { id: "studio", name: "Fabricator Studio", description: "Pro" },
  { id: "lab", name: "Side Lab", description: "Free" },
]

const groups: AppNavGroup[] = [
  {
    id: "main",
    items: [
      // The bottom bar's tabs on phones; the header's toggle opens the rest.
      { id: "home", label: "Home", href: "/", icon: HomeIcon, mobile: "tab" },
      {
        id: "inbox",
        label: "Inbox",
        href: "/inbox",
        icon: InboxIcon,
        badge: 12,
        mobile: "tab",
      },
      {
        id: "calendar",
        label: "Calendar",
        href: "/calendar",
        icon: CalendarIcon,
        mobile: "tab",
      },
    ],
  },
  {
    id: "workspace",
    label: "Workspace",
    collapsible: true,
    items: [
      {
        id: "projects",
        label: "Projects",
        href: "/projects",
        icon: BoxIcon,
        children: [
          { id: "launch", label: "Q4 launch", href: "/projects/launch" },
          { id: "website", label: "Website", href: "/projects/website" },
          { id: "mobile", label: "Mobile app", href: "/projects/mobile" },
        ],
      },
      { id: "docs", label: "Documents", href: "/docs", icon: FileTextIcon },
      { id: "team", label: "Team", href: "/team", icon: UsersIcon },
      {
        id: "reports",
        label: "Reports",
        href: "/reports",
        icon: ChartLineIcon,
        status: "unread",
      },
    ],
  },
  {
    id: "support",
    label: "Support",
    collapsible: true,
    items: [
      { id: "help", label: "Help center", href: "/help", icon: LifeBuoyIcon },
      { id: "settings", label: "Settings", href: "/settings", icon: CogIcon },
    ],
  },
]

export function AppShellDemo() {
  const [path, setPath] = React.useState("/projects/launch")
  const [workspace, setWorkspace] = React.useState("acme")
  const activeId = getActiveNavItem(groups, path)
  const pageTitle =
    (activeId ? getNavPath(groups, activeId) : []).at(-1)?.label ?? "Home"
  const link = (item: AppNavItem) => (
    <a
      href={item.href}
      onClick={(event) => {
        event.preventDefault()
        setPath(item.href ?? "/")
      }}
    />
  )

  return (
    <AppShell storageKey="app-shell-demo" storage={null}>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <WorkspaceSwitcher
            workspaces={workspaces}
            activeId={workspace}
            onSelect={setWorkspace}
            onCreate={() => {}}
            onManage={() => {}}
          />
        </SidebarHeader>
        <SidebarContent>
          <AppNav groups={groups} pathname={path} renderLink={link} />
        </SidebarContent>
        <SidebarFooter>
          <UserMenu
            user={{ name: "Gabs Fabricator", email: "gabs@fabricator.dev" }}
          >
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
          </UserMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <AppShellMain>
        {/* A breadcrumb (AppShellBreadcrumb) or actions (AppShellHeaderActions)
          join the title here when the app's pages need them. */}
        <AppShellHeader>
          <span className="min-w-0 flex-1 truncate type-sm font-medium">
            {pageTitle}
          </span>
        </AppShellHeader>
        <AppShellContent size="md">
          <div className="flex flex-col gap-(--density-gap-24)">
            <AppShellPageTitle>{pageTitle}</AppShellPageTitle>
            <p className="text-muted-foreground">
              Narrow the frame to a phone: the bottom bar holds the main places,
              and the header&apos;s toggle slides the sidebar in from the left.
              Press F6 to move between the sidebar and the page.
            </p>
            {Array.from({ length: 8 }, (_, index) => (
              <div
                key={index}
                className="h-32 rounded-xl bg-muted/50"
                aria-hidden
              />
            ))}
          </div>
        </AppShellContent>
        <AppNavBottomBar groups={groups} pathname={path} renderLink={link} />
      </AppShellMain>
    </AppShell>
  )
}
