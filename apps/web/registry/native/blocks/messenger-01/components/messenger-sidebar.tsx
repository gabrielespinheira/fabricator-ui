import * as React from "react"
import {
  ArchiveIcon,
  MessageCircleIcon,
  PhoneIcon,
  SettingsIcon,
  UsersIcon,
} from "@fabricator-ui/icons-react-native"

import {
  ME_PERSON,
  WORKSPACES,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-data"
import {
  AppNav,
  type AppNavGroup,
  type AppNavItem,
} from "@/registry/native/ui/app-nav"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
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

const PATHNAME = "/messages"

function getNavGroups(unread: number): AppNavGroup[] {
  return [
    {
      id: "main",
      items: [
        {
          id: "chats",
          label: "Chats",
          href: PATHNAME,
          icon: MessageCircleIcon,
          badge: unread > 0 ? unread : undefined,
        },
        { id: "calls", label: "Calls", href: "/calls", icon: PhoneIcon },
        {
          id: "contacts",
          label: "Contacts",
          href: "/contacts",
          icon: UsersIcon,
        },
        {
          id: "archived",
          label: "Archived",
          href: "/messages/archived",
          icon: ArchiveIcon,
        },
      ],
    },
    {
      id: "settings",
      items: [
        {
          id: "settings",
          label: "Settings",
          href: "/settings",
          icon: SettingsIcon,
        },
      ],
    },
  ]
}

// Chats is the block's only page: the others say where they'd open.
const openPage = (item: AppNavItem) => {
  if (item.href !== PATHNAME) toast(`The ${item.label} page opens here.`)
}

/** The app's navigation, an icon rail until it is opened. */
export function MessengerSidebar({ unread }: { unread: number }) {
  const [workspaceId, setWorkspaceId] = React.useState(WORKSPACES[0]?.id ?? "")

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <WorkspaceSwitcher
          workspaces={WORKSPACES}
          activeId={workspaceId}
          onSelect={setWorkspaceId}
        />
      </SidebarHeader>
      <SidebarContent>
        <AppNav
          groups={getNavGroups(unread)}
          pathname={PATHNAME}
          onNavigate={openPage}
        />
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={ME_PERSON}>
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={() => toast("Your profile opens here.")}>
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem
              onPress={() => toast("Notification settings open here.")}
            >
              Notifications
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </UserMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
