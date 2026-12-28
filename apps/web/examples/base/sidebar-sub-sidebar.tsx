"use client"

import * as React from "react"
import {
  ArrowLeftIcon,
  CalendarIcon,
  HouseIcon,
  LifeBuoyIcon,
} from "lucide-react"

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
  useAppShell,
} from "@/styles/base-fabricator/ui/app-shell"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  SubSidebar,
  SubSidebarHeader,
} from "@/styles/base-fabricator/ui/sidebar"
import { UserMenu } from "@/styles/base-fabricator/ui/user-menu"
import { WorkspaceSwitcher } from "@/styles/base-fabricator/ui/workspace-switcher"

const pages: AppNavGroup[] = [
  {
    id: "main",
    items: [
      { id: "home", label: "Home", href: "/home", icon: HouseIcon },
      {
        id: "support",
        label: "Support",
        href: "/support",
        icon: LifeBuoyIcon,
        badge: 3,
      },
      {
        id: "calendar",
        label: "Calendar",
        href: "/calendar",
        icon: CalendarIcon,
      },
    ],
  },
]

const cases: AppNavItem[] = [
  {
    id: "invoice",
    label: "Harbor Hotels",
    description: "The invoice shows the wrong VAT number",
    href: "/support/invoice",
    badge: "4m",
  },
  {
    id: "login",
    label: "Northwind",
    description: "Two people can't sign in since this morning",
    href: "/support/login",
    badge: "1h",
  },
  {
    id: "export",
    label: "Linden Studio",
    description: "Can we export the report as a spreadsheet?",
    href: "/support/export",
    badge: "3h",
  },
]

/** Rows that set state here. In an app they are your router's links. */
function getLink(onOpen: (id: string) => void) {
  return (item: AppNavItem) => (
    <a
      href={item.href}
      onClick={(event) => {
        event.preventDefault()
        onOpen(item.id)
      }}
    />
  )
}

export function SidebarSubSidebar() {
  const [page, setPage] = React.useState("support")

  return (
    <AppShell
      storage={null}
      mobileNav="sidebar"
      hasSubSidebar={page === "support"}
    >
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <WorkspaceSwitcher
            workspaces={[{ id: "acme", name: "Acme Inc" }]}
            activeId="acme"
            onSelect={() => {}}
          />
        </SidebarHeader>
        <SidebarContent>
          <AppNav
            groups={pages}
            activeId={page}
            renderLink={getLink(setPage)}
          />
        </SidebarContent>
        <SidebarFooter>
          <UserMenu
            user={{ name: "Gabs Fabricator", email: "gabs@fabricator.dev" }}
          />
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <AppShellMain>
        {page === "support" ? (
          <SupportPage />
        ) : (
          <AppShellHeader>
            <h1 className="truncate capitalize">{page}</h1>
          </AppShellHeader>
        )}
      </AppShellMain>
    </AppShell>
  )
}

/** The page brings its own list. The layout only knows that it has one. */
function SupportPage() {
  const [openId, setOpenId] = React.useState<string | null>(null)
  const openCase = cases.find(({ id }) => id === openId)
  // On a phone the list is the page, so an open case leads back to it.
  const hasBack = useAppShell().size === "phone" && openCase !== undefined

  return (
    <>
      <SubSidebar label="Support" mobile={openCase ? "sidebar" : "page"}>
        <SubSidebarHeader />
        <SidebarContent>
          <AppNav
            aria-label="Cases"
            groups={[{ id: "cases", items: cases }]}
            activeId={openId}
            renderLink={getLink(setOpenId)}
          />
        </SidebarContent>
      </SubSidebar>
      <AppShellHeader trigger={hasBack ? "never" : "auto"}>
        {hasBack && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Back to Support"
            onClick={() => setOpenId(null)}
          >
            <ArrowLeftIcon />
          </Button>
        )}
        <h1 className="truncate">{openCase?.label ?? "Support"}</h1>
      </AppShellHeader>
      <AppShellContent className="p-6 text-muted-foreground">
        {openCase?.description ?? "Choose a case to read it."}
      </AppShellContent>
    </>
  )
}
