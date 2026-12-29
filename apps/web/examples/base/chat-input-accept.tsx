"use client"

import * as React from "react"

import {
  ChatInput,
  ChatInputActions,
  type ChatInputApi,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
} from "@/styles/base-fabricator/ui/chat-input"

// The draft waits until the server takes the message. The first send fails,
// so the words stay; the second goes through and clears them.

export function ChatInputAccept() {
  const apiRef = React.useRef<ChatInputApi | null>(null)
  const attempts = React.useRef(0)
  const [note, setNote] = React.useState("Send it: the first try fails")

  async function send(text: string) {
    attempts.current += 1
    setNote("")
    await new Promise((resolve) => setTimeout(resolve, 1200))
    if (attempts.current % 2 === 1) {
      setNote("Couldn't send. Your message is still here.")
      throw new Error("Offline")
    }
    setNote(`Sent: ${text}`)
  }

  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-8)">
      <ChatInput
        apiRef={apiRef}
        clearOn="accept"
        onSubmit={send}
        defaultValue="Can you move the launch to Thursday?"
      >
        <ChatInputTextarea aria-label="Message" />
        <ChatInputFooter>
          <ChatInputTools />
          <ChatInputActions>
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
      </ChatInput>
      <p role="status" className="min-h-5 type-sm text-muted-foreground">
        {note}
      </p>
    </div>
  )
}
