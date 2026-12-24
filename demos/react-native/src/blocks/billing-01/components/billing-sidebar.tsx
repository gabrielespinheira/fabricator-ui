// The workspace switcher, the app's navigation and the person's menu, as on
// the website. Billing is the page this block is; General and Members open
// their own blocks, as the website's links do.
import * as React from "react"
import {
  BellIcon,
  ChartColumnIcon,
  CircleUserRoundIcon,
  CreditCardIcon,
  FolderIcon,
  HouseIcon,
  LogOutIcon,
  SettingsIcon,
  UserIcon,
  UsersIcon,
} from "@fabricator-ui/icons-react-native"

import { BILLING_USER } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  AppNav,
  type AppNavGroup,
  type AppNavItem,
} from "@/registry/native/ui/app-nav"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/registry/native/ui/sidebar"
import { toast } from "@/registry/native/ui/sonner"
import { UserMenu } from "@/registry/native/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/native/ui/workspace-switcher"

import { hasBlockScreen } from "../../block-screens"

const BILLING = "billing"

const workspaces = [
  { id: "acme", name: "Acme Inc", description: "11 people" },
  { id: "acme-labs", name: "Acme Labs", description: "3 people" },
]

const groups: AppNavGroup[] = [
  {
    id: "work",
    items: [
      { id: "home", label: "Home", href: "/", icon: HouseIcon },
      {
        id: "projects",
        label: "Projects",
        href: "/projects",
        icon: FolderIcon,
      },
      {
        id: "customers",
        label: "Customers",
        href: "/customers",
        icon: UsersIcon,
      },
      {
        id: "reports",
        label: "Reports",
        href: "/reports",
        icon: ChartColumnIcon,
      },
    ],
  },
  {
    id: "settings",
    label: "Settings",
    items: [
      {
        id: "general",
        label: "General",
        href: "/settings",
        icon: SettingsIcon,
      },
      {
        id: "members",
        label: "Members",
        href: "/settings/members",
        icon: CircleUserRoundIcon,
      },
      {
        id: BILLING,
        label: "Billing",
        href: "/settings/billing",
        icon: CreditCardIcon,
      },
    ],
  },
]

// The settings pages that are blocks of their own.
const BLOCKS: Record<string, string> = {
  general: "settings-01",
  members: "members-01",
}

/** The workspace, the product's navigation and the person's menu. */
export function BillingSidebar({
  onOpenBlock,
  onSignOut,
}: {
  onOpenBlock?: (name: string) => void
  onSignOut?: () => void
}) {
  const [workspace, setWorkspace] = React.useState("acme")

  const navigate = (item: AppNavItem) => {
    if (item.id === BILLING) return
    const block = BLOCKS[item.id]
    if (block && onOpenBlock && hasBlockScreen(block)) return onOpenBlock(block)
    toast(`The ${item.label} page opens here.`)
  }

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <WorkspaceSwitcher
          workspaces={workspaces}
          activeId={workspace}
          onSelect={setWorkspace}
          onCreate={() => toast("Creating a workspace opens here.")}
        />
      </SidebarHeader>
      <SidebarContent>
        <AppNav groups={groups} activeId={BILLING} onNavigate={navigate} />
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={BILLING_USER}>
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={() => toast("Your profile opens here.")}>
              <UserIcon />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem
              onPress={() => toast("Your notifications open here.")}
            >
              <BellIcon />
              Notifications
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={() => onSignOut?.()}>
              <LogOutIcon />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </UserMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
