"use client"

import * as React from "react"

import {
  type AssistantChat,
  getChatTitle,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chat-model"
import { SAMPLE_NOW } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chats"
import {
  getThreadPath,
  type ThreadTree,
} from "@/registry/bases/__base__/lib/thread-model"

// The person's chats, each with its conversation as a Thread tree. The
// conversation itself runs in useLocalThread; this keeps what it saves. In
// your app, load and store the chats through your API instead.

export function useAssistantChats(initialChats: AssistantChat[]) {
  const [chats, setChats] = React.useState(initialChats)
  const [activeId, setActiveId] = React.useState<string | null>(
    initialChats[0]?.id ?? null
  )
  // A new chat's id before its first message, so the thread keeps its place
  // when the chat is saved.
  const [draftId, setDraftId] = React.useState(() => createChatId())

  const startNewChat = () => {
    setActiveId(null)
    setDraftId(createChatId())
  }

  // What the threads save against: a deleted chat's last save is dropped.
  const saved = React.useRef({ chats, draftId })
  React.useLayoutEffect(() => {
    saved.current = { chats, draftId }
  })

  /** Stores a chat's thread; the first message of a new chat creates it. */
  const save = (chatId: string, tree: ThreadTree) => {
    const updatedAt = getNow()
    if (saved.current.chats.some((chat) => chat.id === chatId)) {
      // A new message moves the chat up; feedback or a version picked doesn't.
      const count = Object.keys(tree.nodes).length
      setChats((current) =>
        current.map((chat) =>
          chat.id !== chatId
            ? chat
            : Object.keys(chat.tree.nodes).length === count
              ? { ...chat, tree }
              : { ...chat, tree, updatedAt }
        )
      )
      return
    }
    const first = getThreadPath(tree)[0]
    if (chatId !== saved.current.draftId || first?.role !== "user") return
    const title = getChatTitle(
      first.text || (first.attachments?.[0]?.name ?? "")
    )
    const chat = { id: chatId, title, updatedAt, isPinned: false, tree }
    saved.current.chats = [chat, ...saved.current.chats]
    setChats((current) => [chat, ...current])
    setActiveId(chatId)
  }

  const rename = (chatId: string, title: string) =>
    setChats((current) =>
      current.map((chat) => (chat.id === chatId ? { ...chat, title } : chat))
    )

  const togglePin = (chatId: string) =>
    setChats((current) =>
      current.map((chat) =>
        chat.id === chatId ? { ...chat, isPinned: !chat.isPinned } : chat
      )
    )

  const remove = (chatId: string) => {
    setChats((current) => current.filter((chat) => chat.id !== chatId))
    if (chatId === activeId) startNewChat()
  }

  return {
    chats,
    activeChat: chats.find((chat) => chat.id === activeId) ?? null,
    /** The thread shown: the chat open, or the new one being written. */
    threadId: activeId ?? draftId,
    select: setActiveId,
    startNewChat,
    save,
    rename,
    togglePin,
    remove,
  }
}

let lastChat = 0

function createChatId() {
  lastChat += 1
  return `chat-${lastChat}`
}

let tick = 0

/** The sample's clock moves a second per change. Use the real time. */
function getNow() {
  tick += 1
  return new Date(SAMPLE_NOW.getTime() + tick * 1000).toISOString()
}
