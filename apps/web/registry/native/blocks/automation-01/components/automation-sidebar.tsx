import * as React from "react"
import {
  CircleUserIcon,
  GlobeIcon,
  HistoryIcon,
  LibraryIcon,
  LogOutIcon,
  SettingsIcon,
  WorkflowIcon,
} from "@fabricator-ui/icons-react-native"

import {
  AUTOMATION_ACCOUNT,
  AUTOMATION_WORKFLOWS,
} from "@/registry/bases/__base__/blocks/automation-01/lib/automation-data"
import { AppNav, type AppNavGroup } from "@/registry/native/ui/app-nav"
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

const WORKSPACES = [
  { id: "acme", name: "Acme Inc", description: "Support" },
  { id: "studio", name: "Acme Studio", description: "Operations" },
]

/** "1.3K" for 1284. React Native ignores Intl's compact notation. */
function formatCount(count: number) {
  if (count < 1000) return String(count)
  const thousands = count / 1000
  return `${thousands < 10 ? Number(thousands.toFixed(1)) : Math.round(thousands)}K`
}

const GROUPS: AppNavGroup[] = [
  {
    id: "workflows",
    label: "Workflows",
    items: AUTOMATION_WORKFLOWS.map((workflow) => ({
      id: workflow.id,
      label: workflow.name,
      icon: WorkflowIcon,
      badge: formatCount(workflow.runs),
    })),
  },
  {
    id: "workspace",
    label: "Workspace",
    items: [
      { id: "runs", label: "Runs", icon: HistoryIcon },
      { id: "connections", label: "Connections", icon: GlobeIcon },
      { id: "templates", label: "Templates", icon: LibraryIcon },
    ],
  },
]

/** The workspace's workflows, with this week's runs, and where runs live. */
export function AutomationSidebar({
  activeId,
  onNavigate,
  onSignOut,
}: {
  activeId: string
  onNavigate: (id: string) => void
  onSignOut?: () => void
}) {
  const [workspaceId, setWorkspaceId] = React.useState("acme")
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <WorkspaceSwitcher
          workspaces={WORKSPACES}
          activeId={workspaceId}
          onSelect={setWorkspaceId}
          onCreate={() => toast("Creating a workspace opens here.")}
        />
      </SidebarHeader>
      <SidebarContent>
        <AppNav
          groups={GROUPS}
          activeId={activeId}
          onNavigate={({ id }) => onNavigate(id)}
        />
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={AUTOMATION_ACCOUNT}>
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={() => toast("Your account opens here.")}>
              <CircleUserIcon />
              Account
            </DropdownMenuItem>
            <DropdownMenuItem
              onPress={() => toast("The workspace’s settings open here.")}
            >
              <SettingsIcon />
              Workspace settings
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={onSignOut}>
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
