import {
  BellIcon,
  BookmarkIcon,
  HouseIcon,
  MailIcon,
  SearchIcon,
  SquarePenIcon,
  UserIcon,
} from "@fabricator-ui/icons-react-native"

import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import { type SocialView } from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { getMediaUrl } from "@/registry/native/blocks/social-01/components/social-controls"
import { AppNav } from "@/registry/native/ui/app-nav"
import {
  AppShellBottomNav,
  AppShellBottomNavItem,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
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
  useSidebar,
} from "@/registry/native/ui/sidebar"
import { UserMenu } from "@/registry/native/ui/user-menu"

/** You: the sidebar's last row, and the corner of a phone's header. */
export function SocialAccount({ variant }: { variant?: "row" | "mark" }) {
  const { me, meId, show } = useSocialContext()
  return (
    <UserMenu
      user={{
        name: me?.name ?? "You",
        avatarUrl: me?.image && getMediaUrl(me.image),
      }}
      variant={variant}
    >
      <DropdownMenuGroup>
        <DropdownMenuItem onPress={() => show({ kind: "profile", id: meId })}>
          <UserIcon />
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem onPress={() => show({ kind: "saved" })}>
          <BookmarkIcon />
          Saved
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </UserMenu>
  )
}

const PLACES = [
  { id: "home", label: "Home", icon: HouseIcon },
  { id: "explore", label: "Explore", icon: SearchIcon },
  { id: "alerts", label: "Alerts", icon: BellIcon },
  { id: "messages", label: "Messages", icon: MailIcon },
  { id: "saved", label: "Saved", icon: BookmarkIcon },
  { id: "profile", label: "Profile", icon: UserIcon },
] as const

type PlaceId = (typeof PLACES)[number]["id"]

function usePlaces() {
  const { meId, root, show, unread, unseen } = useSocialContext()
  const badges: Partial<Record<PlaceId, number>> = {
    alerts: unseen || undefined,
    messages: unread || undefined,
  }
  const views: Record<PlaceId, SocialView> = {
    home: { kind: "home" },
    explore: { kind: "explore", query: "" },
    alerts: { kind: "alerts" },
    messages: { kind: "messages" },
    saved: { kind: "saved" },
    profile: { kind: "profile", id: meId },
  }
  const isActive = (id: PlaceId) =>
    id === "profile"
      ? root.kind === "profile" && root.id === meId
      : root.kind === id
  return {
    places: PLACES.map((place) => ({ ...place, badge: badges[place.id] })),
    activeId: PLACES.find(({ id }) => isActive(id))?.id ?? null,
    go: (id: PlaceId) => show(views[id]),
  }
}

function NewPostButton() {
  const { compose } = useSocialContext()
  const { state } = useSidebar()
  const isRail = state === "collapsed"
  return (
    <Button
      size={isRail ? "icon-sm" : "default"}
      accessibilityLabel="New post"
      onPress={() => compose({})}
    >
      <SquarePenIcon />
      {isRail ? null : "New post"}
    </Button>
  )
}

export function SocialSidebar() {
  const { places, activeId, go } = usePlaces()
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <NewPostButton />
      </SidebarHeader>
      <SidebarContent>
        <AppNav
          aria-label="Main"
          activeId={activeId}
          onNavigate={({ id }) => {
            const place = places.find((entry) => entry.id === id)
            if (place) go(place.id)
          }}
          groups={[
            {
              id: "places",
              items: places.map(({ id, label, badge, icon: Icon }) => ({
                id,
                label,
                badge,
                icon: <Icon />,
              })),
            },
          ]}
        />
      </SidebarContent>
      <SidebarFooter>
        <SocialAccount />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

/** A phone's four places. Writing is the round button beside them. */
export function SocialTabs() {
  const { view } = useSocialContext()
  const { places, activeId, go } = usePlaces()
  // The field to answer with takes the bar's place.
  if (view.kind === "chat") return null
  return (
    <AppShellBottomNav minimize="scroll">
      {places.slice(0, 4).map(({ id, label, badge, icon }) => (
        <AppShellBottomNavItem
          key={id}
          label={label}
          icon={icon}
          badge={badge}
          isActive={activeId === id}
          onReselect={() => go(id)}
          onPress={() => {
            if (activeId !== id) go(id)
          }}
        />
      ))}
    </AppShellBottomNav>
  )
}
