"use client"

import {
  type ChainRun,
  createChainRun,
  splitChainTurn,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { ChainOfThought } from "@/styles/base-fabricator/ui/chain-of-thought"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

const RUN: ChainRun = createChainRun({
  status: "success",
  startedAt: 0,
  endedAt: 30_000,
  steps: [
    {
      id: "m1",
      type: "message",
      status: "success",
      text: "First I'll see how the scroller anchors new messages.",
    },
    {
      id: "r1",
      type: "tool",
      name: "Read",
      kind: "read",
      status: "success",
      locations: ["message-scroller.tsx"],
      startedAt: 1_000,
      endedAt: 2_000,
    },
    {
      id: "r2",
      type: "tool",
      name: "Grep",
      kind: "search",
      status: "success",
      input: { pattern: "scrollAnchor" },
      startedAt: 2_000,
      endedAt: 3_000,
    },
    {
      id: "m2",
      type: "message",
      status: "success",
      text: "It anchors to the person's last message. Now the tests:",
    },
    {
      id: "t1",
      type: "tool",
      name: "Bash",
      kind: "terminal",
      status: "success",
      input: { command: "bun test message-scroller" },
      startedAt: 4_000,
      endedAt: 28_000,
    },
    {
      id: "m3",
      type: "message",
      status: "success",
      text: "All 31 pass, so anchoring already works; the jump comes from the image loading late.",
    },
  ],
})

// Interleaved: each stretch of work is its own chain, between the text.
export function ChainOfThoughtInterleaved() {
  const { segments = [] } = splitChainTurn(RUN, { narration: "interleaved" })
  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-8)">
      {segments.map((segment) =>
        segment.type === "text" ? (
          <MessageResponse key={segment.id}>{segment.text}</MessageResponse>
        ) : (
          <ChainOfThought
            key={segment.id}
            run={{
              status: "success",
              steps: segment.steps,
              startedAt: segment.steps[0]?.startedAt,
              endedAt: segment.steps.at(-1)?.endedAt,
            }}
          />
        )
      )}
    </div>
  )
}
