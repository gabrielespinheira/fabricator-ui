"use client"

import * as React from "react"

import {
  type TeamChat,
  useTeamChat,
} from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat"
import {
  getAdjacentRoom,
  getNextUnread,
  type Room,
  type TeamMessage,
  type TeamView,
  type ThreadRef,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { EMPTY_NAV_PREFERENCES } from "@/registry/bases/__base__/lib/app-shell-model"

// What the screen shows and where each press leads, on every platform. The
// platforms only draw it.

const FIRST_VIEW = { kind: "room", id: "launch" } satisfies TeamView

export type ListKind = Exclude<TeamView["kind"], "room">

export const LIST_TITLES: Record<ListKind, string> = {
  home: "Home",
  directs: "Messages",
  threads: "Threads",
  activity: "Activity",
  saved: "Saved",
}

export type TeamChatContextValue = TeamChat & {
  /** Opens a room, at a message when one is named. */
  openRoom: (roomId: string, messageId?: string) => void
  /** Opens a message where it was written: its room, or its thread. */
  openMessage: (message: {
    room: Room
    root: TeamMessage
    message: TeamMessage
  }) => void
  /** The message a room was opened at. */
  target: { messageId: string } | undefined
}

const TeamChatContext = React.createContext<TeamChatContextValue | null>(null)

export const TeamChatProvider = TeamChatContext.Provider

/** The chat every part of the screen reads and changes. */
export function useTeamChatContext() {
  const context = React.use(TeamChatContext)
  if (!context) throw new Error("Needs a TeamChatProvider around it.")
  return context
}

export function useTeamChatScreen({
  isPhone,
  panel,
}: {
  /** One column at a time, starting on the list of rooms. */
  isPhone: boolean
  /** The thread's panel. */
  panel: { open: boolean; setOpen: (open: boolean) => void }
}) {
  const chat = useTeamChat(FIRST_VIEW)
  const { state, status, dispatch } = chat
  const [hasChosen, setChosen] = React.useState(false)
  const [preferences, setPreferences] = React.useState(EMPTY_NAV_PREFERENCES)
  const [target, setTarget] = React.useState<{ messageId: string }>()
  // Where a phone goes back to, and what a wider window shows for its tabs.
  const [lastList, setLastList] = React.useState<ListKind>("home")
  const [lastRoomId, setLastRoomId] = React.useState(FIRST_VIEW.id)

  // A phone opens on its list of rooms, and a wide window has no such list:
  // the sidebar is there.
  const { kind } = state.view
  const view: TeamView =
    isPhone && !hasChosen
      ? { kind: "home" }
      : !isPhone && (kind === "home" || kind === "directs")
        ? { kind: "room", id: lastRoomId }
        : state.view
  const room =
    view.kind === "room"
      ? state.rooms.find(({ id }) => id === view.id)
      : undefined

  // The panel keeps its last thread while it slides away. The shell remembers
  // an open panel, but not which thread was in it, so each visit starts closed.
  const [panelThread, setPanelThread] = React.useState<ThreadRef>()
  const { open: isPanelOpen, setOpen: setPanelOpen } = panel
  React.useEffect(() => setPanelOpen(false), [status, setPanelOpen])
  // Closing the panel, whatever did it, closes the thread too.
  const wasPanelOpen = React.useRef(isPanelOpen)
  React.useEffect(() => {
    if (wasPanelOpen.current && !isPanelOpen) dispatch({ type: "close-thread" })
    wasPanelOpen.current = isPanelOpen
  }, [isPanelOpen, dispatch])

  const show = (next: TeamView) => {
    setChosen(true)
    setTarget(undefined)
    if (next.kind === "room") setLastRoomId(next.id)
    else setLastList(next.kind)
    // A thread stays while its room does, and on a phone it covers the page.
    const isElsewhere = next.kind === "room" && state.thread?.roomId !== next.id
    if (isPhone || isElsewhere) setPanelOpen(false)
    chat.show(next)
  }

  const openRoom = (roomId: string, messageId?: string) => {
    show({ kind: "room", id: roomId })
    if (messageId) setTarget({ messageId })
  }

  const openThread = (thread: ThreadRef) => {
    chat.openThread(thread)
    setPanelThread(thread)
    setPanelOpen(true)
  }

  const value: TeamChatContextValue = {
    ...chat,
    show,
    openRoom,
    openThread,
    openMessage: ({ room: { id: roomId }, root, message }) => {
      if (message === root) return openRoom(roomId, message.id)
      openThread({ roomId, messageId: root.id })
    },
    target,
  }

  return {
    value,
    view,
    room,
    /** The list on screen, or a phone's list under the open room. */
    list: view.kind === "room" ? undefined : view.kind,
    lastList,
    back: () => show({ kind: lastList }),
    panelThread,
    nav: { preferences, onPreferencesChange: setPreferences },
    /** The room next to the open one, in the order the person gave them. */
    step: (rooms: readonly Room[], by: 1 | -1) => {
      const next = getAdjacentRoom(rooms, room?.id, by)
      if (next) openRoom(next.id)
    },
    stepToUnread: (rooms: readonly Room[]) => {
      const next = getNextUnread(rooms, room?.id)
      if (next) openRoom(next.id)
    },
  }
}
