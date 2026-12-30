import * as React from "react"
import {
  CircleAlertIcon,
  CircleUserIcon,
  LayoutGridIcon,
  LogOutIcon,
  SettingsIcon,
  UserIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  BOARD_ACCOUNT,
  BOARD_VIEWS,
  type BoardProject,
} from "@/registry/bases/__base__/blocks/board-01/lib/board-data"
import { BoardProjectMark } from "@/registry/native/blocks/board-01/components/board-project-mark"
import { AppNav, type AppNavGroup } from "@/registry/native/ui/app-nav"
import { useAppShell } from "@/registry/native/ui/app-shell"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import { PropertyMark } from "@/registry/native/ui/properties"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/registry/native/ui/sidebar"
import { toast } from "@/registry/native/ui/sonner"
import { UserMenu } from "@/registry/native/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/native/ui/workspace-switcher"

const WORKSPACES = [
  { id: "acme", name: "Acme Inc", description: "Product" },
  { id: "studio", name: "Acme Studio", description: "Brand" },
]

const VIEW_ICONS: Record<string, React.ReactElement> = {
  all: <LayoutGridIcon size={16} />,
  mine: <UserIcon size={16} />,
  urgent: <PropertyMark mark={{ icon: "priority-high" }} />,
  bugs: <CircleAlertIcon size={16} />,
}

/** The projects, then the open one's saved views, with their open tickets. */
export function BoardSidebar({
  projects,
  project,
  viewId,
  getCount,
  onNavigate,
  onSignOut,
}: {
  projects: readonly BoardProject[]
  project: BoardProject
  /** Null once the filters match no saved view. */
  viewId: string | null
  getCount: (project: BoardProject, viewId: string) => number
  onNavigate: (projectId: BoardProject["id"], viewId: string) => void
  onSignOut?: () => void
}) {
  const [workspaceId, setWorkspaceId] = React.useState("acme")
  const { size } = useAppShell()
  const { open, isMobile, setOpen, setOpenMobile } = useSidebar()

  // A docked sidebar leaves a tablet two columns of the board.
  React.useEffect(() => {
    if (size === "tablet") setOpen(false)
  }, [size, setOpen])

  // The board is what was asked for, so a phone's drawer gets out of its way.
  const show = (projectId: BoardProject["id"], view: string) => {
    onNavigate(projectId, view)
    setOpenMobile(false)
  }

  // No hrefs: both lists switch the board in place.
  const projectGroups: AppNavGroup[] = [
    {
      id: "projects",
      label: "Projects",
      items: projects.map((entry) => ({
        id: entry.id,
        label: entry.name,
        icon: <BoardProjectMark projectId={entry.id} />,
      })),
    },
  ]
  const viewGroups: AppNavGroup[] = [
    {
      id: "views",
      label: "Views",
      items: BOARD_VIEWS.map((view) => ({
        id: view.id,
        label: view.label,
        // As wide as a project's mark, so the two lists share an edge.
        icon: (
          <View className="size-(--density-20) items-center justify-center">
            {VIEW_ICONS[view.id]}
          </View>
        ),
        badge: getCount(project, view.id) || undefined,
      })),
    },
  ]
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <View className="flex-row items-center gap-(--density-4)">
          <View className="min-w-0 flex-1">
            <WorkspaceSwitcher
              label="Workspaces"
              createLabel="Add workspace"
              workspaces={WORKSPACES}
              activeId={workspaceId}
              onSelect={setWorkspaceId}
              onCreate={() => toast("Adding a workspace opens here.")}
            />
          </View>
          {open && !isMobile ? <SidebarTrigger className="shrink-0" /> : null}
        </View>
      </SidebarHeader>
      <SidebarContent>
        <AppNav
          accessibilityLabel="Projects"
          groups={projectGroups}
          activeId={project.id}
          onNavigate={({ id }) => {
            const target = projects.find((entry) => entry.id === id)
            if (target) show(target.id, "all")
          }}
        />
        <AppNav
          accessibilityLabel="Views"
          groups={viewGroups}
          activeId={viewId}
          onNavigate={({ id }) => show(project.id, id)}
        />
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={BOARD_ACCOUNT}>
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
