import * as React from "react"
import {
  BellIcon,
  BellOffIcon,
  BookmarkIcon,
  CheckCheckIcon,
  HashIcon,
  HouseIcon,
  LockIcon,
  MessageCircleIcon,
  MessagesSquareIcon,
  SearchIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  type ListKind,
  useTeamChatContext,
} from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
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
  type TeamView,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { TeamChatAvatar } from "@/registry/native/blocks/team-chat-01/components/team-chat-people"
import {
  AppNav,
  type AppNavGroup,
  type AppNavItem,
} from "@/registry/native/ui/app-nav"
import {
  AppShellBottomNav,
  AppShellBottomNavItem,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/registry/native/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/registry/native/ui/sidebar"
import { toast } from "@/registry/native/ui/sonner"
import { UserMenu } from "@/registry/native/ui/user-menu"
import { WorkspaceSwitcher } from "@/registry/native/ui/workspace-switcher"

const VIEWS = ["threads", "activity", "saved"] as const
const isView = (id: string): id is (typeof VIEWS)[number] =>
  VIEWS.some((view) => view === id)

/** A badge that says there's news without counting it. */
const UNREAD = "new"

const orNone = (count: number) => (count > 0 ? count : undefined)

function getRoomIcon(room: Room) {
  const contact = getContact(room, PEOPLE)
  // A face is wider than an icon. Centred on the icons' column, the names line
  // up with the channels.
  if (contact)
    return (
      <View className="-mx-0.5">
        <TeamChatAvatar person={contact} size="sm" showsPresence />
      </View>
    )
  if (room.isMuted) return BellOffIcon
  return room.isPrivate ? LockIcon : HashIcon
}

/**
 * The workspace as rows: what's for you first, then the channels, then the
 * people. A count asks for you, a dot says there's news.
 */
function useNavGroups(): AppNavGroup[] {
  const { state, dispatch, clock } = useTeamChatContext()
  const { size } = useAppShell()
  const { rooms, activityReadAt } = state
  const toItem = (room: Room): AppNavItem => ({
    id: room.id,
    label: room.name,
    icon: getRoomIcon(room),
    badge: getAttention(room) === "unread" ? UNREAD : orNone(getBadge(room)),
  })
  const readAll = (kind: Room["kind"]) => [
    {
      id: "read-all",
      label: "Mark all as read",
      icon: CheckCheckIcon,
      onSelect: () => dispatch({ type: "read-all", kind, at: clock() }),
    },
  ]
  return [
    {
      id: "mine",
      items: [
        {
          id: "threads",
          label: "Threads",
          icon: MessagesSquareIcon,
          badge: orNone(countNewReplies(rooms)),
        },
        {
          id: "activity",
          label: "Activity",
          icon: BellIcon,
          badge: orNone(countNewActivity(rooms, activityReadAt)),
        },
        { id: "saved", label: "Saved", icon: BookmarkIcon },
      ],
    },
    {
      id: "channels",
      label: "Channels",
      collapsible: true,
      // Its rows get a menu to move them, which a phone's Home does without.
      reorderable: size !== "phone",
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
    <View
      role="img"
      aria-label="Unread"
      className="size-(--density-6) rounded-full bg-foreground"
    />
  ) : (
    badge
  )

type NavProps = Pick<
  React.ComponentProps<typeof AppNav>,
  "preferences" | "onPreferencesChange" | "className"
>

/** The rows themselves: the sidebar's, and a phone's Home. */
export function TeamChatNav({
  view,
  ...props
}: NavProps & { view: TeamView | undefined }) {
  const { show, openRoom } = useTeamChatContext()
  return (
    <AppNav
      {...props}
      aria-label="Workspace"
      groups={useNavGroups()}
      renderBadge={renderBadge}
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
        <DropdownMenuItem onPress={() => toast("Your status opens here.")}>
          Set a status
        </DropdownMenuItem>
        <DropdownMenuItem
          onPress={() => toast("Notification settings open here.")}
        >
          Notifications
        </DropdownMenuItem>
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
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <TeamChatWorkspaces />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton icon={SearchIcon} onPress={onJump}>
              Jump to…
            </SidebarMenuButton>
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
export function TeamChatTabs({ list }: { list: ListKind }) {
  const { state, show } = useTeamChatContext()
  const { rooms, activityReadAt } = state
  const unread = rooms
    .filter(({ kind }) => kind === "direct")
    .reduce((total, room) => total + getBadge(room), 0)
  return (
    <AppShellBottomNav>
      <AppShellBottomNavItem
        label="Home"
        icon={HouseIcon}
        isActive={list === "home" || list === "threads"}
        onPress={() => show({ kind: "home" })}
      />
      <AppShellBottomNavItem
        label="Messages"
        icon={MessageCircleIcon}
        isActive={list === "directs"}
        badge={orNone(unread)}
        onPress={() => show({ kind: "directs" })}
      />
      <AppShellBottomNavItem
        label="Activity"
        icon={BellIcon}
        isActive={list === "activity"}
        badge={orNone(countNewActivity(rooms, activityReadAt))}
        onPress={() => show({ kind: "activity" })}
      />
      <AppShellBottomNavItem
        label="Saved"
        icon={BookmarkIcon}
        isActive={list === "saved"}
        onPress={() => show({ kind: "saved" })}
      />
    </AppShellBottomNav>
  )
}
