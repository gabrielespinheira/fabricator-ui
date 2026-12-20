// The website's useMessenger, with the same API and the same stand-in
// backend, for React Native. Two things differ: the app is always online
// (React Native has no browser's online flag), and attachments are photos and
// files from the sample conversations, picked in a sheet and sent by their
// address, where the website makes object URLs from a browser's File.
import * as React from "react"

import {
  INITIAL_STATE,
  SAMPLE_ARRIVAL,
  SAMPLE_NOW,
  SAMPLE_REPLIES,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-data"
import {
  formatFileSize,
  ME,
  messengerReducer,
  type ChatMessage,
  type Conversation,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import type { ChatInputFile } from "@/registry/native/ui/chat-input"

// A stand-in for your backend: a message takes a moment to land, the other
// side reads it, types and answers. Replace it with your realtime subscription.
const DELIVER_AFTER = 500
const READ_AFTER = 1200
const TYPING_AFTER = 1900
const REPLY_AFTER = 3800
const ARRIVAL_AFTER = 20_000

/** How many of the sample photos the attach sheet offers. */
const SAMPLE_PHOTO_COUNT = 6

/** A sample photo or file, as Chat Input takes it. Photos keep their description. */
export type MessengerSampleFile = ChatInputFile & { alt?: string }

const UNITS: Record<string, number> = { B: 1, KB: 1024, MB: 1024 * 1024 }

/** "1.2 MB" in bytes, so formatFileSize prints it back the same. */
export function parseFileSize(size: string) {
  const [amount = "0", unit = "B"] = size.split(" ")
  return Math.round(Number(amount) * (UNITS[unit] ?? 1))
}

/** The photos and files the sample conversations shared, each once. */
export function getSampleFiles(
  conversations: Conversation[]
): MessengerSampleFile[] {
  const bodies = conversations.flatMap((conversation) =>
    conversation.messages.map((message) => message.body)
  )
  const photos = bodies.flatMap((body) => (body.kind === "image" ? [body] : []))
  const files = bodies.flatMap((body) => (body.kind === "file" ? [body] : []))
  return [
    ...photos
      .filter(
        (body, index) =>
          photos.findIndex(({ src }) => src === body.src) === index
      )
      .slice(0, SAMPLE_PHOTO_COUNT)
      .map((body, index) => ({
        uri: body.src,
        name: `photo-${index + 1}.jpg`,
        mimeType: "image/jpeg",
        alt: body.alt,
      })),
    ...files
      .filter(
        (body, index) =>
          files.findIndex(({ name }) => name === body.name) === index
      )
      .map((body) => ({
        uri: `file:///${body.name}`,
        name: body.name,
        size: parseFileSize(body.size),
      })),
  ]
}

export const SAMPLE_FILES = getSampleFiles(INITIAL_STATE.conversations)

export function isPhoto(file: ChatInputFile) {
  return file.mimeType?.startsWith("image/") ?? false
}

/** What one send adds: a message per file, then the text, as on the website. */
export function toMessageBodies(
  text: string,
  files: ChatInputFile[]
): ChatMessage["body"][] {
  const bodies = files.map((file): ChatMessage["body"] => {
    if (!isPhoto(file))
      return {
        kind: "file",
        name: file.name,
        size: formatFileSize(file.size ?? 0),
      }
    const sample = SAMPLE_FILES.find(({ uri }) => uri === file.uri)
    return { kind: "image", src: file.uri, alt: sample?.alt ?? file.name }
  })
  if (text) bodies.push({ kind: "text", text })
  return bodies
}

/** The answer a conversation gives to the send numbered `turn`, in turn. */
export function pickReply(id: string, turn: number) {
  const replies = SAMPLE_REPLIES[id] ?? []
  return replies.length > 0 ? replies[turn % replies.length] : undefined
}

/** The conversations, and what sending and receiving does to them. */
export function useMessenger({ isReading }: { isReading: boolean }) {
  const [state, dispatch] = React.useReducer(messengerReducer, INITIAL_STATE)
  const timers = React.useRef<ReturnType<typeof setTimeout>[]>([])
  const replyTurns = React.useRef<Record<string, number>>({})
  const clockStart = React.useRef<number | null>(null)
  const isReadingRef = React.useRef(isReading)
  const idCount = React.useRef(0)

  // Hermes has no crypto.randomUUID: an id only has to be new in this app.
  const createId = React.useCallback(() => {
    idCount.current += 1
    return `${Date.now().toString(36)}-${idCount.current}`
  }, [])

  // The sample's clock starts at its "now" and runs in real time from there.
  const clock = React.useCallback(() => {
    clockStart.current ??= Date.now()
    return SAMPLE_NOW + (Date.now() - clockStart.current)
  }, [])

  const receive = React.useCallback(
    (id: string, reply: { senderId: string; text: string }) =>
      dispatch({
        type: "receive",
        id,
        isAway: !isReadingRef.current,
        message: {
          id: createId(),
          senderId: reply.senderId,
          sentAt: clock(),
          body: { kind: "text", text: reply.text },
        },
      }),
    [clock, createId]
  )

  React.useEffect(() => {
    isReadingRef.current = isReading
  }, [isReading])

  // What is on screen counts as read.
  const { openId } = state
  const hasUnread = state.conversations.some(
    ({ id, unreadCount, isMarkedUnread }) =>
      id === openId && unreadCount > 0 && !isMarkedUnread
  )
  React.useEffect(() => {
    if (isReading && hasUnread) dispatch({ type: "seen", id: openId })
  }, [isReading, hasUnread, openId])

  React.useEffect(() => {
    const pendingTimers = timers.current
    const arrival = setTimeout(
      () => receive(SAMPLE_ARRIVAL.id, SAMPLE_ARRIVAL),
      ARRIVAL_AFTER
    )
    return () => {
      clearTimeout(arrival)
      for (const timer of pendingTimers) clearTimeout(timer)
    }
  }, [receive])

  const later = (delay: number, run: () => void) => {
    timers.current.push(setTimeout(run, delay))
  }

  /** Messages that were added as being sent: they land, and get an answer. */
  const transmit = (id: string, messageIds: string[]) => {
    later(DELIVER_AFTER, () => {
      for (const messageId of messageIds)
        dispatch({ type: "deliver", id, messageId })
    })
    const target = state.conversations.find((entry) => entry.id === id)
    if (target?.isBlocked) return
    const turn = replyTurns.current[id] ?? 0
    const reply = pickReply(id, turn)
    if (!reply) return
    replyTurns.current[id] = turn + 1
    later(READ_AFTER, () =>
      dispatch({ type: "read", id, at: clock(), personId: reply.senderId })
    )
    later(TYPING_AFTER, () =>
      dispatch({ type: "typing", id, personId: reply.senderId })
    )
    later(REPLY_AFTER, () => receive(id, reply))
  }

  const send = (id: string, text: string, files: ChatInputFile[]) => {
    const sent = toMessageBodies(text, files).map((body): ChatMessage => ({
      id: createId(),
      senderId: ME,
      sentAt: clock(),
      status: "sending",
      body,
    }))
    if (sent.length === 0) return
    for (const message of sent) dispatch({ type: "send", id, message })
    transmit(
      id,
      sent.map((message) => message.id)
    )
  }

  return { state, dispatch, clock, send, transmit }
}
