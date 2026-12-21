"use client"

import * as React from "react"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  applyChainEvent,
  type ChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadSuggestions,
  ThreadViewport,
} from "@/styles/base-fabricator/ui/thread"

// A stand-in model: it thinks, then answers, a few words at a time.
const REPLIES: Record<string, { thought: string; answer: string }> = {
  default: {
    thought:
      "They want a short, practical answer. Lead with the recommendation, then the one reason that matters.",
    answer:
      "Start with the step that changed most recently. A drop that doubles in a week almost always follows a release, so compare the funnel before and after it, one step at a time.",
  },
  "Why do drafts vanish after a failed upload?": {
    thought:
      "The composer clears its draft before the upload settles. When the upload throws, nothing puts the text back. Keeping the draft until the send succeeds fixes it.",
    answer:
      "The composer clears the draft as soon as you press send, before the upload finishes. When the upload fails, nothing restores it.\n\nKeep the draft until the send succeeds: hold it in a ref, clear it on success, and put it back on failure.",
  },
}

const STARTERS = [
  "Why do drafts vanish after a failed upload?",
  "How should I name feature flags?",
  "Summarise last week's release",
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

async function stream(
  id: string,
  text: string,
  update: (change: (run: ChainRun, now: number) => ChainRun) => void,
  signal: AbortSignal
) {
  for (const word of text.match(/\S+\s*/g) ?? []) {
    await wait(35, signal)
    update((run, now) =>
      applyChainEvent(run, { type: "step-delta", id, text: word }, now)
    )
  }
  update((run, now) => applyChainEvent(run, { type: "step-end", id }, now))
}

export function ThreadDemo() {
  const thread = useLocalThread({
    async run({ messages, update, signal }) {
      const question = messages.at(-1)
      const reply =
        REPLIES[question?.role === "user" ? question.text : ""] ??
        REPLIES.default!
      await wait(600, signal)
      update((run, now) =>
        applyChainEvent(
          run,
          {
            type: "step-start",
            step: {
              id: "think",
              type: "reasoning",
              visibility: "full",
              text: "",
            },
          },
          now
        )
      )
      await stream("think", reply.thought, update, signal)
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
      await stream("answer", reply.answer, update, signal)
    },
  })

  return (
    <div className="h-[36rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
      <Thread controller={thread}>
        <ThreadViewport>
          <ThreadEmpty>
            <p className="font-heading text-(length:--type-h4-size) font-semibold">
              What are you working on?
            </p>
            <ThreadSuggestions suggestions={STARTERS} />
          </ThreadEmpty>
          <ThreadMessages />
        </ThreadViewport>
        <ThreadComposer />
      </Thread>
    </div>
  )
}
