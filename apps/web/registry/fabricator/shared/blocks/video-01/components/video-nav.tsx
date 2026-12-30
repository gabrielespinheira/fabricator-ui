"use client"

import { VideoChannelAvatar } from "@/registry/bases/__base__/blocks/video-01/components/video-controls"
import { videoIcons } from "@/registry/bases/__base__/blocks/video-01/components/video-icons"
import { VideoMiniBar } from "@/registry/bases/__base__/blocks/video-01/components/video-mini"
import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import { ME } from "@/registry/bases/__base__/blocks/video-01/lib/video-data"
import {
  VIDEO_LISTS,
  type VideoView,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import { AppNav } from "@/registry/bases/__base__/ui/app-nav"
import {
  AppShellBottomNav,
  AppShellBottomNavItem,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarRail,
} from "@/registry/bases/__base__/ui/sidebar"
import { UserMenu } from "@/registry/bases/__base__/ui/user-menu"

/** You: the sidebar's last row, and the corner of a phone's header. */
export function VideoAccount({ variant }: { variant?: "row" | "mark" }) {
  return (
    <UserMenu user={{ name: ME.name, avatarUrl: ME.image }} variant={variant}>
      <DropdownMenuGroup>
        <DropdownMenuItem>Account</DropdownMenuItem>
        <DropdownMenuItem>Notifications</DropdownMenuItem>
      </DropdownMenuGroup>
    </UserMenu>
  )
}

const PLACES = [
  { id: "home", label: "Home" },
  { id: "shorts", label: "Shorts" },
  { id: "subscriptions", label: "Subscriptions" },
] as const

const isPlace = (id: string): id is (typeof PLACES)[number]["id"] =>
  PLACES.some((place) => place.id === id)

/** A row's id: the place, the list or the channel it opens. */
function toId(view: VideoView) {
  if (view.kind === "channel") return view.id
  if (view.kind === "list") return view.list
  return view.kind
}

export function VideoSidebar() {
  const { channels, library, show, view, viewing } = useVideoContext()
  const isWatching = viewing?.place === "page"
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarContent>
        <AppNav
          aria-label="Videos"
          activeId={isWatching ? null : toId(view)}
          onNavigate={({ id }) => {
            const list = VIDEO_LISTS.find((entry) => entry.id === id)
            if (isPlace(id)) show({ kind: id })
            else if (list) show({ kind: "list", list: list.id })
            else show({ kind: "channel", id })
          }}
          groups={[
            {
              id: "places",
              items: PLACES.map(({ id, label }) => ({
                id,
                label,
                icon: videoIcons[id],
              })),
            },
            {
              id: "you",
              label: "You",
              items: VIDEO_LISTS.map(({ id, label }) => ({
                id,
                label,
                icon: videoIcons[id],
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
                      // As wide as the icons above it, so every name starts on
                      // one line.
                      className="-mx-px size-[calc(var(--density-icon-18)+2px)]"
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
  if (viewing?.place === "page") return null
  return (
    <AppShellBottomNav>
      {viewing && <VideoMiniBar />}
      {PLACES.map(({ id, label }) => (
        <AppShellBottomNavItem
          key={id}
          label={label}
          icon={videoIcons[id]}
          isActive={view.kind === id}
          onClick={() => show({ kind: id })}
        />
      ))}
      <AppShellBottomNavItem
        label="You"
        icon={videoIcons.you}
        isActive={view.kind === "library" || view.kind === "list"}
        onClick={() => show({ kind: "library" })}
      />
    </AppShellBottomNav>
  )
}
