"use client"

import * as React from "react"

import {
  type AiSdkChat,
  type AiSdkThread,
  type AiSdkThreadOptions,
  createAiSdkThread,
} from "@/registry/bases/__base__/lib/thread-ai-sdk"
import type { ThreadController } from "@/registry/bases/__base__/lib/thread-model"

/**
 * The AI SDK's `useChat` as a Thread: pass its result. Versions from retry
 * and edit, the queue, the draft and feedback live here, since the SDK keeps
 * one list.
 *
 * ```tsx
 * const chat = useChat({ transport })
 * const thread = useAiSdkThread(chat)
 * return <Thread controller={thread} />
 * ```
 */
function useAiSdkThread(
  chat: AiSdkChat,
  options: AiSdkThreadOptions = {}
): ThreadController {
  const [thread] = React.useState<AiSdkThread>(() => createAiSdkThread(options))
  React.useEffect(() => {
    thread.setOptions(options)
  })

  const state = React.useSyncExternalStore(
    thread.subscribe,
    thread.getState,
    thread.getState
  )

  // A reply that settles sends the next queued message.
  const chatRef = React.useRef(chat)
  chatRef.current = chat
  React.useEffect(() => {
    thread.sync(chatRef.current)
  }, [thread, chat.status])

  const { messages, status, error } = chat
  return React.useMemo(
    () => thread.getController(chatRef.current),
    // The chat's functions are stable; what it shows is these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [thread, messages, status, error, state]
  )
}

export { useAiSdkThread }
export type {
  AiSdkChat,
  AiSdkThreadOptions,
  AiSdkVersion,
} from "@/registry/bases/__base__/lib/thread-ai-sdk"
