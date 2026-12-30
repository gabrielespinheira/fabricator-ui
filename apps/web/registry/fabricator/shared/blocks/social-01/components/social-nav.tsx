"use client"

import { socialIcons } from "@/registry/bases/__base__/blocks/social-01/components/social-icons"
import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import { type SocialView } from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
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
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/registry/bases/__base__/ui/sidebar"
import { UserMenu } from "@/registry/bases/__base__/ui/user-menu"

/** You: the sidebar's last row, and the corner of a phone's header. */
export function SocialAccount({ variant }: { variant?: "row" | "mark" }) {
  const { me, meId, show } = useSocialContext()
  return (
    <UserMenu
      user={{ name: me?.name ?? "You", avatarUrl: me?.image }}
      variant={variant}
    >
      <DropdownMenuGroup>
        <DropdownMenuItem onClick={() => show({ kind: "profile", id: meId })}>
          {socialIcons.profile}
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => show({ kind: "saved" })}>
          {socialIcons.saved}
          Saved
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </UserMenu>
  )
}

type Place = {
  id: "home" | "explore" | "alerts" | "messages" | "saved" | "profile"
  label: string
  badge?: number
}

function usePlaces() {
  const { meId, root, show, unread, unseen } = useSocialContext()
  const places: Place[] = [
    { id: "home", label: "Home" },
    { id: "explore", label: "Explore" },
    { id: "alerts", label: "Alerts", badge: unseen || undefined },
    { id: "messages", label: "Messages", badge: unread || undefined },
    { id: "saved", label: "Saved" },
    { id: "profile", label: "Profile" },
  ]
  const views: Record<Place["id"], SocialView> = {
    home: { kind: "home" },
    explore: { kind: "explore", query: "" },
    alerts: { kind: "alerts" },
    messages: { kind: "messages" },
    saved: { kind: "saved" },
    profile: { kind: "profile", id: meId },
  }
  const isActive = (id: Place["id"]) =>
    id === "profile"
      ? root.kind === "profile" && root.id === meId
      : root.kind === id
  return {
    places,
    activeId: places.find(({ id }) => isActive(id))?.id ?? null,
    go: (id: Place["id"]) => show(views[id]),
  }
}

export function SocialSidebar() {
  const { compose } = useSocialContext()
  const { places, activeId, go } = usePlaces()
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="New post"
              aria-keyshortcuts="n"
              className="justify-center bg-primary font-medium text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground [&_svg]:text-primary-foreground!"
              onClick={() => compose({})}
            >
              {socialIcons.write}
              <span>New post</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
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
              items: places.map(({ id, label, badge }) => ({
                id,
                label,
                badge,
                icon: socialIcons[id],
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
      {places.slice(0, 4).map(({ id, label, badge }) => (
        <AppShellBottomNavItem
          key={id}
          label={label}
          icon={socialIcons[id]}
          badge={badge}
          isActive={activeId === id}
          onReselect={() => go(id)}
          onClick={() => {
            if (activeId !== id) go(id)
          }}
        />
      ))}
    </AppShellBottomNav>
  )
}
