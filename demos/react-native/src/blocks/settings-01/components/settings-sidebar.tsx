// The workspace switcher, the app's navigation and the person's menu, as on
// the website. General holds the page's sections here: a tablet and a
// desktop open one beside the sidebar, and a phone's drawer opens it too.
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
import { useCSSVariable } from "uniwind"

import { ME } from "@/registry/bases/__base__/blocks/settings-01/lib/settings-data"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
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
import { UserMenu } from "@/registry/native/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/native/ui/workspace-switcher"

import { hasBlockScreen } from "../../block-screens"
import { SettingsMenuItems } from "./settings-controls"
import { SETTINGS_SECTIONS, type SettingsSectionId } from "./settings-general"
import { SettingsLogo } from "./settings-logo"

const GENERAL = "general"

const GROUPS: AppNavGroup[] = [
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
        id: GENERAL,
        label: "General",
        href: "/settings",
        icon: Settings2Icon,
        defaultOpen: true,
        children: SETTINGS_SECTIONS.map(({ id, label }) => ({
          id,
          label,
          href: `/settings#${id}`,
        })),
      },
      {
        id: "members",
        label: "Members",
        href: "/settings/members",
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

// The settings pages that are blocks of their own open in the demo, as the
// website's links do; the rest say where they would go.
const BLOCKS: Record<string, string> = {
  members: "members-01",
  billing: "billing-01",
}

function isSectionId(id: string): id is SettingsSectionId {
  return SETTINGS_SECTIONS.some((section) => section.id === id)
}

/** The workspace switcher, the app's navigation and the person's menu. */
export function SettingsSidebar({
  name,
  logo,
  color,
  section,
  onOpenSection,
  onOpenGeneral,
  onOpenBlock,
  onSignOut,
}: {
  name: string
  logo: string | null
  color: string
  /** The open section, lit in the navigation; null on a phone's index. */
  section: SettingsSectionId | null
  onOpenSection: (section: SettingsSectionId) => void
  onOpenGeneral: () => void
  onOpenBlock?: (name: string) => void
  onSignOut?: () => void
}) {
  const [workspace, setWorkspace] = React.useState("acme")
  const logoIcon = parseNumber(useCSSVariable("--density-icon-16"), 16)

  const navigate = (item: AppNavItem) => {
    if (isSectionId(item.id)) return onOpenSection(item.id)
    if (item.id === GENERAL) return onOpenGeneral()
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
              name,
              description: "Team plan",
              logo: (
                <SettingsLogo
                  name={name}
                  logo={logo}
                  color={color}
                  size={logoIcon}
                  textVariant="sm"
                  className="size-full rounded-none"
                />
              ),
            },
            { id: "acme-labs", name: "Acme Labs", description: "Free plan" },
          ]}
          activeId={workspace}
          onSelect={setWorkspace}
          onCreate={() => toast("Creating a workspace opens here.")}
        />
      </SidebarHeader>
      <SidebarContent>
        <AppNav
          groups={GROUPS}
          activeId={section ?? GENERAL}
          onNavigate={navigate}
        />
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={ME}>
          <SettingsMenuItems
            items={[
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
              {
                id: "leave",
                label: "Sign out",
                icon: LogOutIcon,
                onSelect: () => onSignOut?.(),
                separatorBefore: true,
              },
            ]}
          />
        </UserMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
