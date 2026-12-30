"use client"

import * as React from "react"

import { BoardsMark } from "@/registry/bases/__base__/blocks/boards-01/components/boards-controls"
import { boardsIcons } from "@/registry/bases/__base__/blocks/boards-01/components/boards-icons"
import {
  getPerson,
  ME,
  WORKSPACES,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-data"
import { type Board } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import { AppNav } from "@/registry/bases/__base__/ui/app-nav"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/registry/bases/__base__/ui/sidebar"
import { UserMenu } from "@/registry/bases/__base__/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/bases/__base__/ui/workspace-switcher"

const HOME = "home"

/** You: the sidebar's last row, and the corner of a phone's Home. */
export function BoardsAccount({ variant }: { variant?: "row" | "mark" }) {
  const me = getPerson(ME)
  return (
    <UserMenu user={{ name: me.label, avatarUrl: me.image }} variant={variant}>
      <DropdownMenuGroup>
        <DropdownMenuItem>Account</DropdownMenuItem>
        <DropdownMenuItem>Notifications</DropdownMenuItem>
      </DropdownMenuGroup>
    </UserMenu>
  )
}

export function BoardsWorkspaces({ size }: { size?: "row" | "mark" }) {
  const [workspaceId, setWorkspaceId] = React.useState(WORKSPACES[0]?.id ?? "")
  return (
    <WorkspaceSwitcher
      workspaces={WORKSPACES}
      activeId={workspaceId}
      onSelect={setWorkspaceId}
      size={size}
    />
  )
}

/** Home, then every board, the starred ones first. */
export function BoardsSidebar({
  boards,
  boardId,
  onHome,
  onOpenBoard,
  onNewBoard,
}: {
  boards: readonly Board[]
  /** Undefined on Home. */
  boardId: string | undefined
  onHome: () => void
  onOpenBoard: (id: string) => void
  onNewBoard: () => void
}) {
  const toItem = (board: Board) => ({
    id: board.id,
    label: board.name,
    icon: <BoardsMark board={board} />,
  })
  const starred = boards.filter(({ isStarred }) => isStarred)
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <BoardsWorkspaces />
      </SidebarHeader>
      <SidebarContent>
        <AppNav
          aria-label="Boards"
          activeId={boardId ?? HOME}
          onNavigate={({ id }) => (id === HOME ? onHome() : onOpenBoard(id))}
          groups={[
            {
              id: "main",
              items: [
                {
                  id: HOME,
                  label: "Home",
                  // As wide as a board's mark, so every name starts on one line.
                  icon: (
                    <span className="flex size-(--density-20) items-center justify-center">
                      {boardsIcons.home}
                    </span>
                  ),
                },
              ],
            },
            ...(starred.length > 0
              ? [
                  {
                    id: "starred",
                    label: "Starred",
                    items: starred.map(toItem),
                  },
                ]
              : []),
            {
              id: "boards",
              label: "Boards",
              actions: [
                {
                  id: "new",
                  label: "New board",
                  icon: boardsIcons.add,
                  onSelect: onNewBoard,
                },
              ],
              items: boards.filter(({ isStarred }) => !isStarred).map(toItem),
            },
          ]}
        />
      </SidebarContent>
      <SidebarFooter>
        <BoardsAccount />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
