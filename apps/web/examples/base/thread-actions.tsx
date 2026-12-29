"use client"

import * as React from "react"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  applyChainEvent,
  type ChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import type { ThreadMessage } from "@/styles/base-fabricator/lib/thread-model"
import { MessageAction } from "@/styles/base-fabricator/ui/message-actions"
import { Thread } from "@/styles/base-fabricator/ui/thread"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// A command line agent keeps one line of history: Edit rewinds to a message
// and drops what follows, only a failed reply runs again, and Fork is the
// app's own button beside Copy.

const answered = (text: string): ChainRun => ({
  status: "success",
  steps: [{ id: "answer", type: "message", text, status: "success" }],
})

const canRetry = (message: ThreadMessage) =>
  message.role !== "assistant" || message.run.status === "error"

export function ThreadActions() {
  const [forked, setForked] = React.useState<string>()
  const thread = useLocalThread({
    editMode: "rewind",
    canRetry,
    initial: {
      messages: [
        {
          id: "q1",
          role: "user",
          status: "sent",
          text: "Which jobs still run on the old queue?",
        },
        {
          id: "a1",
          role: "assistant",
          run: answered("Two: `send-receipts` and `sync-inventory`."),
          meta: { model: "Claude Opus 5.6", effort: "high" },
        },
        {
          id: "q2",
          role: "user",
          status: "sent",
          text: "Move the receipts one.",
        },
        {
          id: "a2",
          role: "assistant",
          run: {
            status: "error",
            error: { message: "The agent lost its connection" },
            steps: [],
          },
          meta: { model: "Claude Opus 5.6", effort: "high" },
        },
      ],
    },
    async run({ update, setMeta }) {
      setMeta({ model: "Claude Opus 5.6", effort: "high" })
      await new Promise((resolve) => setTimeout(resolve, 900))
      update((run, now) =>
        applyChainEvent(
          run,
          {
            type: "step-start",
            step: {
              id: "answer",
              type: "message",
              text: "Moved. `send-receipts` now runs on the new queue, and its retries kept their schedule.",
              status: "success",
            },
          },
          now
        )
      )
    },
  })

  const renderActions = React.useCallback(
    (message: ThreadMessage) =>
      message.role === "assistant" && message.run.status !== "error" ? (
        <MessageAction label="Fork" onClick={() => setForked(message.id)}>
          <IconPlaceholder
            lucide="GitForkIcon"
            tabler="IconGitFork"
            hugeicons="GitForkIcon"
            phosphor="GitForkIcon"
            remixicon="RiGitForkLine"
          />
        </MessageAction>
      ) : null,
    []
  )

  return (
    <div className="flex w-full max-w-2xl flex-col gap-2">
      <div className="h-[34rem] overflow-hidden rounded-(--radius-surface) border border-border">
        <Thread controller={thread} renderActions={renderActions} />
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {forked ? "Forked into a new session" : "Nothing forked yet"}
      </p>
    </div>
  )
}
