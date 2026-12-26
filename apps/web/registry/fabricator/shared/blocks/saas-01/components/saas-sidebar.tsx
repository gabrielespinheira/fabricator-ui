"use client"

import * as React from "react"

import {
  APP_ICONS,
  saasIcons,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { SAAS_GROUPS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  getBadges,
  ME,
  type SaasApp,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  AppNav,
  AppNavBottomBar,
  type AppNavGroup,
} from "@/registry/bases/__base__/ui/app-nav"
import {
  useAppShell,
  useShortcutLabel,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { Kbd } from "@/registry/bases/__base__/ui/kbd"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/registry/bases/__base__/ui/sidebar"
import { UserMenu } from "@/registry/bases/__base__/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/bases/__base__/ui/workspace-switcher"

const WORKSPACES = [
  { id: "acme", name: "Acme Inc", description: "Enterprise" },
  { id: "acme-labs", name: "Acme Labs", description: "Team" },
]

/** The places a phone's bottom bar holds; the rest are under More. */
const TABS: SaasApp[] = ["home", "messages", "calendar", "board"]

const USER = {
  name: PEOPLE[ME].name,
  email: "ada@acme.com",
  avatarUrl: PEOPLE[ME].image,
}

/** The apps with their counts, for the sidebar and a phone's bottom bar. */
function useNavigation() {
  const { state, open } = useSaas()
  const badges = getBadges(state)
  const groups = SAAS_GROUPS.map(({ id, label, apps }): AppNavGroup => ({
    id,
    label,
    items: apps.map((app) => ({
      id: app.id,
      label: app.label,
      icon: APP_ICONS[app.id],
      badge: badges[app.id],
      mobile: TABS.includes(app.id) ? "tab" : "menu",
    })),
  }))
  return {
    groups,
    activeId: state.app,
    // The apps live in this page's state. With routes, return your router's
    // link here instead and give each item an href.
    renderLink: ({ id }: { id: string }) => (
      <button type="button" onClick={() => open(id as SaasApp)} />
    ),
  }
}

export function SaasSidebar({ onSearch }: { onSearch: () => void }) {
  const [workspace, setWorkspace] = React.useState("acme")
  const { size } = useAppShell()
  const { setOpen } = useSidebar()
  const navigation = useNavigation()
  const searchKeys = useShortcutLabel({ keys: "mod+k" })

  // A tablet has room for the icons only.
  React.useEffect(() => {
    if (size === "tablet") setOpen(false)
  }, [size, setOpen])

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <WorkspaceSwitcher
          workspaces={WORKSPACES}
          activeId={workspace}
          onSelect={setWorkspace}
        />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Search"
              aria-keyshortcuts="Meta+K Control+K"
              onClick={onSearch}
            >
              {saasIcons.search}
              <span>Search</span>
            </SidebarMenuButton>
            <SidebarMenuBadge aria-hidden>
              <Kbd>{searchKeys}</Kbd>
            </SidebarMenuBadge>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <AppNav {...navigation} aria-label="Apps" />
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={USER}>
          <DropdownMenuGroup>
            <DropdownMenuItem>
              {saasIcons.user}
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem>
              {saasIcons.settings}
              Settings
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem>
              {saasIcons.signOut}
              Sign out
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </UserMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

/** A phone's navigation. An open record has the whole screen instead. */
export function SaasBottomBar() {
  const { state } = useSaas()
  const { size } = useAppShell()
  const navigation = useNavigation()
  if (size === "phone" && state.isDetail) return null
  return <AppNavBottomBar {...navigation} more aria-label="Main apps" />
}
