"use client"

import * as React from "react"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  applyChainEvent,
  type ChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { Thread } from "@/styles/base-fabricator/ui/thread"

// Retry makes a new version of a reply, Edit a new version of a message.
// The pager under each steps between them, and everything below follows.
const answered = (text: string): ChainRun => ({
  status: "success",
  steps: [{ id: "answer", type: "message", text, status: "success" }],
})

const SAVED = [
  {
    id: "q1",
    role: "user" as const,
    status: "sent" as const,
    text: "Suggest a name for a feature flag that hides the new billing page.",
  },
  {
    id: "a1",
    role: "assistant" as const,
    run: answered(
      "`billing-page-v2`. It names the surface, and the version says it replaces one."
    ),
  },
]

const TAKES = [
  "`new-billing-page`. Plain, and it reads well in a dashboard of flags.",
  "`billing.redesign`. A namespace keeps billing flags together as they grow.",
  "`show-billing-v2`. Starting with a verb says what turning it on does.",
]

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      window.clearTimeout(timer)
      reject(new DOMException("Stopped", "AbortError"))
    })
  })
}

export function ThreadBranches() {
  const take = React.useRef(0)
  const thread = useLocalThread({
    initial: { messages: SAVED },
    async run({ update, signal }) {
      const text = TAKES[take.current++ % TAKES.length]!
      await wait(400, signal)
      update((run, now) =>
        applyChainEvent(
          run,
          {
            type: "step-start",
            step: { id: "answer", type: "message", text: "" },
          },
          now
        )
      )
      for (const word of text.match(/\S+\s*/g) ?? []) {
        await wait(40, signal)
        update((run, now) =>
          applyChainEvent(
            run,
            { type: "step-delta", id: "answer", text: word },
            now
          )
        )
      }
    },
  })

  return (
    <div className="h-[30rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
      <Thread controller={thread} />
    </div>
  )
}
