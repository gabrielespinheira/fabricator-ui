// The workspace switcher, the app's navigation and the person's menu, as on
// the website. Members is the page this block is; General and Billing open
// their own blocks once the demo runs them, as the website's links do.
import * as React from "react"
import {
  BellIcon,
  Building2Icon,
  ChartColumnIcon,
  CircleUserIcon,
  CreditCardIcon,
  FolderIcon,
  HouseIcon,
  LogOutIcon,
  Settings2Icon,
  UsersIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  AppNav,
  type AppNavGroup,
  type AppNavItem,
} from "@/registry/native/ui/app-nav"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/registry/native/ui/sidebar"
import { toast } from "@/registry/native/ui/sonner"
import { Text } from "@/registry/native/ui/text"
import { UserMenu, type UserMenuUser } from "@/registry/native/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/native/ui/workspace-switcher"

import { hasBlockScreen } from "../../block-screens"
import { MembersMenuItems } from "./members-controls"

const MEMBERS = "members"

function getGroups(problemCount: number): AppNavGroup[] {
  return [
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
          icon: Building2Icon,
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
          icon: Settings2Icon,
        },
        {
          id: MEMBERS,
          label: "Members",
          href: "/settings/members",
          badge: problemCount > 0 ? problemCount : undefined,
          icon: UsersIcon,
        },
        {
          id: "billing",
          label: "Billing",
          href: "/settings/billing",
          icon: CreditCardIcon,
        },
      ],
    },
  ]
}

// The settings pages that are blocks of their own.
const BLOCKS: Record<string, string> = {
  general: "settings-01",
  billing: "billing-01",
}

/** The workspace's first letter on its green, in the theme's own colours. */
function WorkspaceLogo() {
  return (
    <View
      aria-hidden
      className="size-full items-center justify-center bg-success"
    >
      <Text variant="sm" weight="semibold" className="text-success-foreground">
        A
      </Text>
    </View>
  )
}

export function MembersSidebar({
  user,
  problemCount,
  onOpenBlock,
  onSignOut,
}: {
  user: UserMenuUser
  /** Invitations someone has to look at. */
  problemCount: number
  onOpenBlock?: (name: string) => void
  onSignOut?: () => void
}) {
  const [workspace, setWorkspace] = React.useState("acme")
  const groups = React.useMemo(() => getGroups(problemCount), [problemCount])

  const navigate = (item: AppNavItem) => {
    if (item.id === MEMBERS) return
    const block = BLOCKS[item.id]
    if (block && onOpenBlock && hasBlockScreen(block)) return onOpenBlock(block)
    toast(`The ${item.label} page opens here.`)
  }

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <WorkspaceSwitcher
          workspaces={[
            {
              id: "acme",
              name: "Acme Inc",
              description: "Team plan",
              logo: <WorkspaceLogo />,
            },
            { id: "acme-labs", name: "Acme Labs", description: "Free plan" },
          ]}
          activeId={workspace}
          onSelect={setWorkspace}
          onCreate={() => toast("Creating a workspace opens here.")}
        />
      </SidebarHeader>
      <SidebarContent>
        <AppNav groups={groups} activeId={MEMBERS} onNavigate={navigate} />
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={user}>
          <MembersMenuItems
            groups={[
              [
                {
                  id: "profile",
                  label: "Profile",
                  icon: CircleUserIcon,
                  onSelect: () => toast("Your profile opens here."),
                },
                {
                  id: "alerts",
                  label: "Notifications",
                  icon: BellIcon,
                  onSelect: () => toast("Your notifications open here."),
                },
              ],
              [
                {
                  id: "leave",
                  label: "Sign out",
                  icon: LogOutIcon,
                  onSelect: () => onSignOut?.(),
                },
              ],
            ]}
          />
        </UserMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
