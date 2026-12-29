"use client"

import * as React from "react"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import type { ChainRun } from "@/styles/base-fabricator/lib/chain-of-thought-model"
import {
  Thread,
  ThreadComposer,
  ThreadMessages,
  ThreadViewport,
} from "@/styles/base-fabricator/ui/thread"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

// Two sessions in one Thread. Each day has a label that stays at the top
// while its messages pass, and going back to a session finds it where it was
// left.

const DAY = 86_400_000
const TOPICS = {
  uploads: [
    "Why do large uploads stall?",
    "Raise the limit to 200 MB.",
    "Add a progress bar.",
    "What happens offline?",
    "Ship it to staff first.",
  ],
  billing: [
    "Which invoices failed last night?",
    "Send those two again.",
    "Add the tax id to the receipt.",
    "Who still pays by transfer?",
    "Draft a note to them.",
  ],
} as const
type Session = keyof typeof TOPICS

const answered = (text: string): ChainRun => ({
  status: "success",
  steps: [{ id: "answer", type: "message", text, status: "success" }],
})

function getMessages(session: Session) {
  const now = new Date().setHours(9, 0, 0, 0)
  return TOPICS[session].flatMap((text, index) => {
    const createdAt = now - (TOPICS[session].length - 1 - index) * DAY * 0.5
    return [
      {
        id: `${session}-q${index}`,
        role: "user" as const,
        status: "sent" as const,
        text,
        createdAt,
      },
      {
        id: `${session}-a${index}`,
        role: "assistant" as const,
        run: answered(
          "Done. I kept the change small, so it's easy to take back, and the tests that cover it pass. The part to watch is the first hour after it ships: errors there would show in the dashboard under the same name as before."
        ),
        createdAt: createdAt + 60_000,
      },
    ]
  })
}

function SessionThread({ session }: { session: Session }) {
  const uploads = useSession("uploads")
  const billing = useSession("billing")
  return (
    <Thread
      controller={session === "uploads" ? uploads : billing}
      scrollKey={session}
    >
      <ThreadViewport>
        <ThreadMessages groupBy="day" />
      </ThreadViewport>
      <ThreadComposer />
    </Thread>
  )
}

function useSession(session: Session) {
  const [initial] = React.useState(() => ({ messages: getMessages(session) }))
  return useLocalThread({
    initial,
    run({ update }) {
      update(() => answered("Noted."))
    },
  })
}

export function ThreadDays() {
  const [session, setSession] = React.useState<Session>("uploads")
  return (
    <div className="flex w-full max-w-2xl flex-col gap-(--density-gap-12)">
      <ToggleGroup
        aria-label="Session"
        value={[session]}
        onValueChange={([next]) => {
          if (next) setSession(next as Session)
        }}
      >
        <ToggleGroupItem value="uploads">Uploads</ToggleGroupItem>
        <ToggleGroupItem value="billing">Billing</ToggleGroupItem>
      </ToggleGroup>
      <div className="h-[32rem] overflow-hidden rounded-(--radius-surface) border border-border">
        <SessionThread session={session} />
      </div>
    </div>
  )
}
