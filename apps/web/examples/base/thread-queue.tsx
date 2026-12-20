"use client"

import * as React from "react"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  applyChainEvent,
  type ChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { Thread } from "@/styles/base-fabricator/ui/thread"

// A slow reply, so there's time to queue. Messages sent while it runs wait
// in the tray above the composer and go in order; ↑ in an empty composer
// takes the last one back, and Send now stops the reply for it.

const ANSWER =
  "Here's the rollout plan. Ship behind the flag to staff first, then 5% of workspaces for a day, watching checkout errors and the support queue. If both hold, go to 50% and then everyone by Friday. Keep the old page reachable for a week so anyone mid-checkout can finish."

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      window.clearTimeout(timer)
      reject(new DOMException("Stopped", "AbortError"))
    })
  })
}

const answered = (text: string): ChainRun => ({
  status: "success",
  steps: [{ id: "answer", type: "message", text, status: "success" }],
})

export function ThreadQueue() {
  const thread = useLocalThread({
    initial: {
      messages: [
        {
          id: "q1",
          role: "user",
          status: "sent",
          text: "Is the new billing page ready to roll out?",
        },
        {
          id: "a1",
          role: "assistant",
          run: answered(
            "Yes. QA signed off yesterday and the flag is in place."
          ),
        },
      ],
    },
    async run({ messages, update, signal }) {
      const question = messages.at(-1)
      const text =
        question?.role === "user" && messages.length > 3
          ? `Noted: “${question.text}”. I'll fold that into the plan.`
          : ANSWER
      await wait(700, signal)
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
      // Slow on purpose: a word every 120ms.
      for (const word of text.match(/\S+\s*/g) ?? []) {
        await wait(120, signal)
        update((run, now) =>
          applyChainEvent(
            run,
            { type: "step-delta", id: "answer", text: word },
            now
          )
        )
      }
      update((run, now) =>
        applyChainEvent(run, { type: "step-end", id: "answer" }, now)
      )
    },
  })

  return (
    <div className="h-[34rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
      <Thread controller={thread} />
    </div>
  )
}
