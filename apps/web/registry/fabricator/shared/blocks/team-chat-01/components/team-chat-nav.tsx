"use client"

import * as React from "react"
import { cn } from "cn"

import {
  ChannelIcon,
  FindIcon,
  MutedIcon,
  NotifyIcon,
  PrivateIcon,
  ReadIcon,
  SaveIcon,
  ThreadIcon,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-icons"
import { TeamChatAvatar } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-people"
import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import {
  ME_PERSON,
  PEOPLE,
  WORKSPACES,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  countNewActivity,
  countNewReplies,
  getAttention,
  getBadge,
  getContact,
  type Room,
  type TeamChatState,
  type TeamView,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import {
  AppNav,
  type AppNavGroup,
  type AppNavItem,
} from "@/registry/bases/__base__/ui/app-nav"
import {
  AppShellBottomNav,
  AppShellBottomNavItem,
  useShortcutLabel,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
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
} from "@/registry/bases/__base__/ui/sidebar"
import { UserMenu } from "@/registry/bases/__base__/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/bases/__base__/ui/workspace-switcher"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const VIEWS = ["threads", "activity", "saved"] as const
const isView = (id: string): id is (typeof VIEWS)[number] =>
  VIEWS.some((view) => view === id)

/** A badge that says there's news without counting it. */
const UNREAD = "new"

const orNone = (count: number) => (count > 0 ? count : undefined)

function RoomIcon({ room }: { room: Room }) {
  const contact = getContact(room, PEOPLE)
  if (contact)
    return (
      <TeamChatAvatar
        person={contact}
        size="sm"
        showsPresence
        // As wide as the icons above it, so every name starts on one line.
        className="-mx-px size-[calc(var(--density-icon-18)+4px)]"
      />
    )
  if (room.isMuted) return <MutedIcon />
  return room.isPrivate ? <PrivateIcon /> : <ChannelIcon />
}

/**
 * The workspace as rows: what's for you first, then the channels, then the
 * people. A count asks for you, bold says there's news.
 */
export function getNavGroups(
  state: TeamChatState,
  handlers: {
    onMute: (room: Room) => void
    onReadAll: (kind: Room["kind"]) => void
  }
): AppNavGroup[] {
  const { rooms, activityReadAt } = state
  const toItem = (room: Room): AppNavItem => ({
    id: room.id,
    label: room.name,
    icon: <RoomIcon room={room} />,
    badge: getAttention(room) === "unread" ? UNREAD : orNone(getBadge(room)),
    actions: [
      {
        id: "mute",
        label: room.isMuted ? "Unmute" : "Mute",
        icon: room.isMuted ? <NotifyIcon /> : <MutedIcon />,
        onSelect: () => handlers.onMute(room),
      },
    ],
  })
  const readAll = (kind: Room["kind"]) => [
    {
      id: "read-all",
      label: "Mark all as read",
      icon: <ReadIcon />,
      onSelect: () => handlers.onReadAll(kind),
    },
  ]
  return [
    {
      id: "mine",
      items: [
        {
          id: "threads",
          label: "Threads",
          icon: <ThreadIcon />,
          badge: orNone(countNewReplies(rooms)),
        },
        {
          id: "activity",
          label: "Activity",
          icon: <NotifyIcon />,
          badge: orNone(countNewActivity(rooms, activityReadAt)),
        },
        { id: "saved", label: "Saved", icon: <SaveIcon /> },
      ],
    },
    {
      id: "channels",
      label: "Channels",
      collapsible: true,
      reorderable: true,
      actions: readAll("channel"),
      items: rooms.filter(({ kind }) => kind === "channel").map(toItem),
    },
    {
      id: "directs",
      label: "Direct messages",
      collapsible: true,
      actions: readAll("direct"),
      items: rooms.filter(({ kind }) => kind === "direct").map(toItem),
    },
  ]
}

const renderBadge = ({ badge }: AppNavItem) =>
  badge === UNREAD ? (
    <span
      role="img"
      aria-label="Unread"
      className="block size-(--density-6) rounded-full bg-foreground"
    />
  ) : (
    badge
  )

type NavProps = Pick<
  React.ComponentProps<typeof AppNav>,
  "groups" | "preferences" | "onPreferencesChange" | "className"
>

/** The rows themselves: the sidebar's, and a phone's Home. */
export function TeamChatNav({
  view,
  className,
  ...props
}: NavProps & { view: TeamView | undefined }) {
  const { show, openRoom } = useTeamChatContext()
  return (
    <AppNav
      {...props}
      aria-label="Workspace"
      renderBadge={renderBadge}
      // News reads bold, with or without a count.
      className={cn(
        "[&_[data-badge]>button]:font-medium [&_[data-badge]>button]:text-foreground",
        className
      )}
      activeId={view ? (view.kind === "room" ? view.id : view.kind) : null}
      onNavigate={({ id }) => (isView(id) ? show({ kind: id }) : openRoom(id))}
    />
  )
}

const USER = { name: ME_PERSON.name, avatarUrl: ME_PERSON.avatar }

/** You: the sidebar's last row, and the corner of a phone's Home. */
export function TeamChatAccount({ variant }: { variant?: "row" | "mark" }) {
  return (
    <UserMenu user={USER} variant={variant}>
      <DropdownMenuGroup>
        <DropdownMenuItem>Set a status</DropdownMenuItem>
        <DropdownMenuItem>Notifications</DropdownMenuItem>
      </DropdownMenuGroup>
    </UserMenu>
  )
}

export function TeamChatWorkspaces({ size }: { size?: "row" | "mark" }) {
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

export function TeamChatSidebar({
  onJump,
  ...props
}: React.ComponentProps<typeof TeamChatNav> & { onJump: () => void }) {
  const jumpKeys = useShortcutLabel({ keys: "mod+k" })
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <TeamChatWorkspaces />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Jump to…"
              aria-keyshortcuts="Meta+K Control+K"
              onClick={onJump}
            >
              <FindIcon />
              <span>Jump to…</span>
            </SidebarMenuButton>
            <SidebarMenuBadge aria-hidden>
              <Kbd>{jumpKeys}</Kbd>
            </SidebarMenuBadge>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <TeamChatNav {...props} />
      </SidebarContent>
      <SidebarFooter>
        <TeamChatAccount />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

/** A phone's four places. It steps aside for a room, where the thumb types. */
export function TeamChatTabs({ view }: { view: TeamView }) {
  const { state, show } = useTeamChatContext()
  const { rooms, activityReadAt } = state
  const directs = rooms.filter(({ kind }) => kind === "direct")
  const unread = directs.reduce((total, room) => total + getBadge(room), 0)
  return (
    <AppShellBottomNav>
      <AppShellBottomNavItem
        label="Home"
        isActive={view.kind === "home" || view.kind === "threads"}
        onClick={() => show({ kind: "home" })}
        icon={
          <IconPlaceholder
            lucide="HouseIcon"
            tabler="IconHome"
            hugeicons="Home01Icon"
            phosphor="HouseIcon"
            remixicon="RiHomeLine"
          />
        }
      />
      <AppShellBottomNavItem
        label="Messages"
        isActive={view.kind === "directs"}
        badge={orNone(unread)}
        onClick={() => show({ kind: "directs" })}
        icon={
          <IconPlaceholder
            lucide="MessageCircleIcon"
            tabler="IconMessageCircle"
            hugeicons="Message01Icon"
            phosphor="ChatCircleIcon"
            remixicon="RiChat3Line"
          />
        }
      />
      <AppShellBottomNavItem
        label="Activity"
        isActive={view.kind === "activity"}
        badge={orNone(countNewActivity(rooms, activityReadAt))}
        onClick={() => show({ kind: "activity" })}
        icon={<NotifyIcon />}
      />
      <AppShellBottomNavItem
        label="Saved"
        isActive={view.kind === "saved"}
        onClick={() => show({ kind: "saved" })}
        icon={<SaveIcon />}
      />
    </AppShellBottomNav>
  )
}
