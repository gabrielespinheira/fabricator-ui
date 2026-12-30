import * as React from "react"
import {
  CircleUserIcon,
  HouseIcon,
  SmartphoneIcon,
  TvIcon,
} from "@fabricator-ui/icons-react-native"

import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import { ME } from "@/registry/bases/__base__/blocks/video-01/lib/video-data"
import {
  VIDEO_LISTS,
  type VideoView,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import {
  notifyVideo,
  VideoChannelAvatar,
} from "@/registry/native/blocks/video-01/components/video-controls"
import { LIST_ICONS } from "@/registry/native/blocks/video-01/components/video-lists"
import { VideoMiniBar } from "@/registry/native/blocks/video-01/components/video-mini"
import { AppNav } from "@/registry/native/ui/app-nav"
import {
  AppShellBottomNav,
  AppShellBottomNavItem,
} from "@/registry/native/ui/app-shell"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/registry/native/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarRail,
} from "@/registry/native/ui/sidebar"
import { UserMenu } from "@/registry/native/ui/user-menu"

/** You: the sidebar's last row, and the corner of a phone's header. */
export function VideoAccount({ variant }: { variant?: "row" | "mark" }) {
  return (
    <UserMenu user={{ name: ME.name, avatarUrl: ME.image }} variant={variant}>
      <DropdownMenuGroup>
        <DropdownMenuItem
          onPress={() => notifyVideo("Your account opens here.")}
        >
          Account
        </DropdownMenuItem>
        <DropdownMenuItem
          onPress={() => notifyVideo("Notification settings open here.")}
        >
          Notifications
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </UserMenu>
  )
}

const PLACES = [
  { id: "home", label: "Home", icon: HouseIcon },
  { id: "shorts", label: "Shorts", icon: SmartphoneIcon },
  { id: "subscriptions", label: "Subscriptions", icon: TvIcon },
] as const

/** A row's id: the place, the list or the channel it opens. */
function toId(view: VideoView) {
  if (view.kind === "channel") return view.id
  if (view.kind === "list") return view.list
  return view.kind
}

export function VideoSidebar() {
  const { channels, library, show, view, viewing } = useVideoContext()
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarContent>
        <AppNav
          aria-label="Videos"
          activeId={viewing?.place === "page" ? null : toId(view)}
          onNavigate={({ id }) => {
            const place = PLACES.find((entry) => entry.id === id)
            const list = VIDEO_LISTS.find((entry) => entry.id === id)
            if (place) show({ kind: place.id })
            else if (list) show({ kind: "list", list: list.id })
            else show({ kind: "channel", id })
          }}
          groups={[
            {
              id: "places",
              items: PLACES.map(({ id, label, icon: Icon }) => ({
                id,
                label,
                icon: <Icon />,
              })),
            },
            {
              id: "you",
              label: "You",
              items: VIDEO_LISTS.map(({ id, label }) => ({
                id,
                label,
                icon: LIST_ICONS[id],
              })),
            },
            {
              id: "channels",
              label: "Channels",
              items: channels
                .filter(({ id }) => library.subscriptions.includes(id))
                .map((channel) => ({
                  id: channel.id,
                  label: channel.name,
                  icon: (
                    <VideoChannelAvatar
                      channel={channel}
                      size="sm"
                      className="size-(--density-20)"
                    />
                  ),
                })),
            },
          ].filter(({ items }) => items.length > 0)}
        />
      </SidebarContent>
      <SidebarFooter>
        <VideoAccount />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

/** A phone's four places, with what's playing above them. */
export function VideoTabs() {
  const { show, view, viewing } = useVideoContext()
  const isMini = viewing?.place === "mini"
  return (
    <AppShellBottomNav className={isMini ? "w-96" : undefined}>
      {isMini ? <VideoMiniBar /> : null}
      {PLACES.map(({ id, label, icon }) => (
        <AppShellBottomNavItem
          key={id}
          label={label}
          icon={icon}
          isActive={view.kind === id}
          onPress={() => show({ kind: id })}
        />
      ))}
      <AppShellBottomNavItem
        label="You"
        icon={CircleUserIcon}
        isActive={view.kind === "library" || view.kind === "list"}
        onPress={() => show({ kind: "library" })}
      />
    </AppShellBottomNav>
  )
}
