"use client"

import * as React from "react"

import {
  connectTeamChat,
  loadRooms,
  type TeamChatConnection,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-api"
import { SAMPLE_NOW } from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  createTeamChatState,
  ME,
  teamChatReducer,
  type TeamFile,
  type TeamMessage,
  type TeamView,
  type ThreadRef,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"

export type TeamChatStatus = "loading" | "ready" | "error"

/** The rooms, what a person does to them, and what arrives meanwhile. */
export function useTeamChat(initialView: TeamView) {
  const [state, dispatch] = React.useReducer(
    teamChatReducer,
    initialView,
    createTeamChatState
  )
  const [status, setStatus] = React.useState<TeamChatStatus>("loading")
  const connection = React.useRef<TeamChatConnection>(undefined)
  const startedAt = React.useRef(0)
  const count = React.useRef(0)

  // The sample's clock starts at its own "now" and runs from there.
  const clock = React.useCallback(() => {
    startedAt.current ||= Date.now()
    return SAMPLE_NOW + (Date.now() - startedAt.current)
  }, [])

  React.useEffect(() => {
    if (status !== "loading") return
    let isCurrent = true
    loadRooms().then(
      (rooms) => {
        if (!isCurrent) return
        dispatch({ type: "load", rooms })
        dispatch({ type: "show", view: initialView, at: clock() })
        setStatus("ready")
      },
      () => {
        if (isCurrent) setStatus("error")
      }
    )
    return () => {
      isCurrent = false
    }
    // The first view only: later ones are the person's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, clock])

  const isReady = status === "ready"
  React.useEffect(() => {
    if (!isReady) return
    const live = connectTeamChat((event) => {
      if (event.type === "message") dispatch({ ...event, type: "add" })
      else {
        const { roomId, threadId, personId } = event
        dispatch({ type: "typing", roomId: threadId ?? roomId, personId })
      }
    }, clock)
    connection.current = live
    return () => live.close()
  }, [isReady, clock])

  const transmit = React.useCallback(
    async (message: TeamMessage, to: { roomId: string; threadId?: string }) => {
      const ids = { roomId: to.roomId, messageId: message.id }
      try {
        if (!connection.current) throw new Error("Not connected")
        await connection.current.send(message, to)
        dispatch({ type: "status", ...ids })
      } catch {
        dispatch({ type: "status", ...ids, status: "failed" })
      }
    },
    []
  )

  const send = React.useCallback(
    (
      to: { roomId: string; threadId?: string },
      text: string,
      files: readonly TeamFile[] = []
    ) => {
      count.current += 1
      const message: TeamMessage = {
        id: `mine-${count.current}`,
        authorId: ME,
        sentAt: clock(),
        text,
        status: "sending",
        ...(files.length > 0 ? { files } : {}),
      }
      dispatch({ type: "add", ...to, message })
      void transmit(message, to)
    },
    [clock, transmit]
  )

  const retry = React.useCallback(
    (message: TeamMessage, to: { roomId: string; threadId?: string }) => {
      const { roomId } = to
      dispatch({ type: "retry", roomId, messageId: message.id, at: clock() })
      void transmit(message, to)
    },
    [clock, transmit]
  )

  const show = React.useCallback(
    (view: TeamView) => dispatch({ type: "show", view, at: clock() }),
    [clock]
  )
  const openThread = React.useCallback(
    (thread: ThreadRef) =>
      dispatch({ type: "open-thread", thread, at: clock() }),
    [clock]
  )
  const reload = React.useCallback(() => setStatus("loading"), [])

  return {
    state,
    status,
    dispatch,
    clock,
    send,
    retry,
    show,
    openThread,
    reload,
  }
}

export type TeamChat = ReturnType<typeof useTeamChat>
