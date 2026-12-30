"use client"

import * as React from "react"

import { TeamChatComposer } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-composer"
import {
  TeamChatJump,
  TeamChatJumpButton,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-jump"
import {
  TeamChatActivity,
  TeamChatDirects,
  TeamChatSaved,
  TeamChatThreads,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-lists"
import {
  getNavGroups,
  TeamChatAccount,
  TeamChatNav,
  TeamChatSidebar,
  TeamChatTabs,
  TeamChatWorkspaces,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-nav"
import {
  TeamChatBackButton,
  TeamChatRoomHeader,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-room-header"
import { TeamChatSkeleton } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-skeleton"
import {
  TeamChatThreadPanel,
  THREAD_PANEL,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-thread"
import { TeamChatTranscript } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-transcript"
import {
  LIST_TITLES,
  TeamChatProvider,
  useTeamChatScreen,
} from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import { getRoomName } from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { applyNavPreferences } from "@/registry/bases/__base__/lib/app-shell-model"
import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPageTitle,
  useAppShell,
  useShellPanel,
  useShellShortcut,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"

// For someone back from half an hour away, who wants to know what needs them
// and answer it. The counts say where to go, a room opens at its New line, and
// a thread opens beside it so answering doesn't lose the conversation.
//
// On a phone the sidebar's rows become the Home tab: one column at a time,
// with the tabs under the thumb until a room is open.

const LISTS = {
  directs: TeamChatDirects,
  threads: TeamChatThreads,
  activity: TeamChatActivity,
  saved: TeamChatSaved,
}

function TeamChat() {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const screen = useTeamChatScreen({
    isPhone,
    panel: useShellPanel(THREAD_PANEL),
  })
  const { value, view, room, list, back, panelThread } = screen
  const { state, status, dispatch, clock, reload, show } = value
  const [isJumping, setJumping] = React.useState(false)

  const groups = getNavGroups(state, {
    onMute: ({ id, isMuted }) =>
      dispatch({ type: "mute", roomId: id, isMuted: !isMuted }),
    onReadAll: (kind) => dispatch({ type: "read-all", kind, at: clock() }),
  })
  const nav = { groups, ...screen.nav }

  // The keys follow the sidebar, in the order it was dragged into.
  const ordered = applyNavPreferences(groups, nav.preferences)
    .flatMap(({ items }) => items)
    .flatMap(({ id }) => state.rooms.find((entry) => entry.id === id) ?? [])
  useShellShortcut(
    {
      id: "team-chat.jump",
      keys: "mod+k",
      label: "Jump to a room",
      allowInInputs: true,
    },
    () => setJumping(true)
  )
  useShellShortcut(
    {
      id: "team-chat.previous",
      keys: "alt+ArrowUp",
      label: "Previous room",
      allowInInputs: true,
    },
    () => screen.step(ordered, -1)
  )
  useShellShortcut(
    {
      id: "team-chat.next",
      keys: "alt+ArrowDown",
      label: "Next room",
      allowInInputs: true,
    },
    () => screen.step(ordered, 1)
  )
  useShellShortcut(
    {
      id: "team-chat.next-unread",
      keys: "alt+shift+ArrowDown",
      label: "Next unread room",
      allowInInputs: true,
    },
    () => screen.stepToUnread(ordered)
  )

  const List = list && list !== "home" ? LISTS[list] : undefined

  return (
    <TeamChatProvider value={value}>
      {!isPhone && (
        <TeamChatSidebar
          {...nav}
          view={status === "ready" ? view : undefined}
          onJump={() => setJumping(true)}
        />
      )}
      <AppShellMain>
        {status === "loading" && <TeamChatSkeleton isList={isPhone} />}
        {status === "error" && (
          <Empty className="flex-1">
            <EmptyHeader>
              <EmptyTitle>Your messages didn&apos;t load</EmptyTitle>
              <EmptyDescription>
                Check your connection. Nothing you wrote is lost.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onClick={reload}>
                Try again
              </Button>
            </EmptyContent>
          </Empty>
        )}
        {status === "ready" && room && (
          <>
            <TeamChatRoomHeader
              room={room}
              onBack={isPhone ? back : undefined}
            />
            {/* The transcript scrolls in its own viewport above the composer. */}
            <AppShellContent className="flex flex-col overflow-hidden">
              <TeamChatTranscript key={room.id} room={room} />
              <TeamChatComposer
                key={`composer-${room.id}`}
                roomId={room.id}
                label={`Message ${getRoomName(room)}`}
              />
            </AppShellContent>
          </>
        )}
        {status === "ready" && list && (
          <>
            <AppShellHeader trigger={isPhone ? "never" : "auto"}>
              {isPhone && list === "home" && <TeamChatWorkspaces size="mark" />}
              {isPhone && list === "threads" && (
                <TeamChatBackButton
                  label="Back to Home"
                  onClick={() => show({ kind: "home" })}
                />
              )}
              <AppShellPageTitle>{LIST_TITLES[list]}</AppShellPageTitle>
              {isPhone && (
                <div className="ms-auto flex items-center gap-(--density-4)">
                  <TeamChatJumpButton onClick={() => setJumping(true)} />
                  <TeamChatAccount variant="mark" />
                </div>
              )}
            </AppShellHeader>
            <AppShellContent className="flex flex-col">
              {List ? (
                <List />
              ) : (
                <TeamChatNav
                  {...nav}
                  view={undefined}
                  // Rows a thumb can hit. A long press opens their menu.
                  className="p-(--density-8) [&_[data-slot=app-nav-item]>button]:h-11 [&_[data-slot=app-nav-item]>button]:type-base [&_[data-slot=sidebar-menu-actions]]:hidden [&_[data-slot=sidebar-menu-badge]]:end-(--density-12) [&_[data-slot=sidebar-menu-badge]]:top-3"
                />
              )}
            </AppShellContent>
          </>
        )}
      </AppShellMain>
      {status === "ready" && <TeamChatThreadPanel thread={panelThread} />}
      {isPhone && status === "ready" && !room && <TeamChatTabs view={view} />}
      <TeamChatJump isOpen={isJumping} onClose={() => setJumping(false)} />
    </TeamChatProvider>
  )
}

export default function TeamChatPage() {
  return (
    <AppShell storageKey="team-chat-01">
      <TeamChat />
    </AppShell>
  )
}
