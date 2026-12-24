"use client"

import * as React from "react"

import { useAiSdkThread } from "@/styles/base-fabricator/hooks/use-ai-sdk-thread"
import type { AiSdkMessage } from "@/styles/base-fabricator/lib/chain-of-thought-ai-sdk"
import type { AiSdkChat } from "@/styles/base-fabricator/lib/thread-ai-sdk"
import { Thread } from "@/styles/base-fabricator/ui/thread"

// In an app this is `useChat({ transport })` from @ai-sdk/react. Here a
// stand-in streams UI message parts the way the SDK does: reasoning, a tool
// call that asks for approval, then text.

type Part = AiSdkMessage["parts"][number]

function useStandInChat(): AiSdkChat {
  const [messages, setMessages] = React.useState<AiSdkMessage[]>([])
  const [status, setStatus] = React.useState<AiSdkChat["status"]>("ready")
  const timers = React.useRef<number[]>([])
  const approved = React.useRef<(value: boolean) => void>(null)

  const later = (ms: number) =>
    new Promise<void>((resolve) => {
      timers.current.push(window.setTimeout(resolve, ms))
    })

  const setReply = (id: string, parts: Part[]) =>
    setMessages((list) => {
      const reply = { id, role: "assistant", parts }
      return list.at(-1)?.id === id
        ? [...list.slice(0, -1), reply]
        : [...list, reply]
    })

  const respond = async () => {
    const id = `reply-${Date.now()}`
    setStatus("submitted")
    await later(500)
    setStatus("streaming")
    const thought =
      "They want the weekly numbers. The warehouse query is cheap, so I'll ask before running it against production."
    let reasoning = ""
    for (const word of thought.match(/\S+\s*/g) ?? []) {
      reasoning += word
      setReply(id, [{ type: "reasoning", text: reasoning, state: "streaming" }])
      await later(30)
    }
    const thinking: Part = { type: "reasoning", text: reasoning, state: "done" }
    const call = {
      type: "tool-runQuery",
      toolCallId: "query-1",
      input: {
        sql: "select week, signups from growth.weekly order by week desc limit 4",
      },
    }
    setReply(id, [
      thinking,
      { ...call, state: "approval-requested", approval: { id: "approval-1" } },
    ])
    setStatus("ready")
    const allowed = await new Promise<boolean>((resolve) => {
      approved.current = resolve
    })
    if (!allowed) {
      setReply(id, [
        thinking,
        {
          ...call,
          state: "output-denied",
          approval: { id: "approval-1", approved: false },
        },
        {
          type: "text",
          text: "I didn't run it. Ask again when you're ready.",
          state: "done",
        },
      ])
      return
    }
    setStatus("streaming")
    setReply(id, [
      thinking,
      {
        ...call,
        state: "approval-responded",
        approval: { id: "approval-1", approved: true },
      },
    ])
    await later(900)
    const done: Part = {
      ...call,
      state: "output-available",
      approval: { id: "approval-1", approved: true },
      output: "4 rows",
    }
    const answer =
      "Signups grew three weeks running: 1,204, then 1,310, 1,388 and 1,452 last week."
    let text = ""
    for (const word of answer.match(/\S+\s*/g) ?? []) {
      text += word
      setReply(id, [thinking, done, { type: "text", text, state: "streaming" }])
      await later(40)
    }
    setReply(id, [thinking, done, { type: "text", text, state: "done" }])
    setStatus("ready")
  }

  React.useEffect(() => () => timers.current.forEach(window.clearTimeout), [])

  return {
    messages,
    status,
    error: null,
    sendMessage: ({ text }) => {
      setMessages((list) => [
        ...list,
        {
          id: `message-${Date.now()}`,
          role: "user",
          parts: [{ type: "text", text }],
        },
      ])
      void respond()
    },
    regenerate: () => {
      setMessages((list) =>
        list.at(-1)?.role === "assistant" ? list.slice(0, -1) : list
      )
      void respond()
    },
    stop: () => {
      timers.current.forEach(window.clearTimeout)
      setStatus("ready")
    },
    setMessages: (list) => setMessages(list),
    addToolApprovalResponse: ({ approved: value }) => approved.current?.(value),
  }
}

export function ThreadAiSdk() {
  const chat = useStandInChat()
  const thread = useAiSdkThread(chat)
  return (
    <div className="h-[36rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
      <Thread controller={thread} />
    </div>
  )
}
