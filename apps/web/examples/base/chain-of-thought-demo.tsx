"use client"

import * as React from "react"

import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
  createChainRun,
  splitChainTurn,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { Button } from "@/styles/base-fabricator/ui/button"
import { ChainOfThought } from "@/styles/base-fabricator/ui/chain-of-thought"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

// One agent turn as an adapter would send it, each event after a delay.
const SCRIPT: readonly [delay: number, event: ChainEvent][] = [
  [0, { type: "run-start" }],
  [
    400,
    {
      type: "step-start",
      step: {
        id: "think",
        type: "reasoning",
        text: "**Finding where the draft clears**\n\n",
        visibility: "summary",
      },
    },
  ],
  [
    500,
    {
      type: "step-delta",
      id: "think",
      text: "The draft is lost when sending fails, so it must clear ",
    },
  ],
  [
    500,
    {
      type: "step-delta",
      id: "think",
      text: "before the request settles. The composer's submit handler is the place to look.",
    },
  ],
  [700, { type: "step-end", id: "think" }],
  [
    100,
    {
      type: "step-start",
      step: {
        id: "read",
        type: "tool",
        name: "Read",
        kind: "read",
        locations: ["src/chat-input.tsx"],
        input: { file_path: "src/chat-input.tsx" },
      },
    },
  ],
  [900, { type: "step-end", id: "read" }],
  [
    100,
    {
      type: "step-start",
      step: {
        id: "grep",
        type: "tool",
        name: "Grep",
        kind: "search",
        input: { pattern: "setDraft" },
      },
    },
  ],
  [
    800,
    {
      type: "step-update",
      id: "grep",
      patch: { output: 'src/chat-input.tsx:88:  setDraft("")' },
    },
  ],
  [100, { type: "step-end", id: "grep" }],
  [
    200,
    {
      type: "step-start",
      step: {
        id: "say",
        type: "message",
        text: "It clears on submit, before the request settles. Moving it after.",
        phase: "commentary",
      },
    },
  ],
  [600, { type: "step-end", id: "say" }],
  [
    100,
    {
      type: "step-start",
      step: {
        id: "edit",
        type: "tool",
        name: "Edit",
        kind: "edit",
        locations: ["src/chat-input.tsx"],
        diffs: [
          {
            path: "src/chat-input.tsx",
            oldText: '  setDraft("")\n  await send(draft)',
            newText: '  const ok = await send(draft)\n  if (ok) setDraft("")',
          },
        ],
      },
    },
  ],
  [900, { type: "step-end", id: "edit" }],
  [
    100,
    {
      type: "step-start",
      step: {
        id: "test",
        type: "tool",
        name: "Bash",
        kind: "terminal",
        input: { command: "bun test chat-input" },
      },
    },
  ],
  [
    600,
    {
      type: "step-delta",
      id: "test",
      output: "bun test v1.3\n\nchat-input.test.tsx:\n",
    },
  ],
  [
    700,
    {
      type: "step-delta",
      id: "test",
      output:
        "✓ keeps the draft when sending fails\n✓ clears the draft once sent\n",
    },
  ],
  [500, { type: "step-delta", id: "test", output: "\n 12 pass\n 0 fail\n" }],
  [200, { type: "step-end", id: "test" }],
  [
    300,
    {
      type: "step-start",
      step: { id: "answer", type: "message", text: "The draft now stays " },
    },
  ],
  [
    250,
    {
      type: "step-delta",
      id: "answer",
      text: "in the composer when sending fails, ",
    },
  ],
  [
    250,
    {
      type: "step-delta",
      id: "answer",
      text: "and clears only once the message is sent. Both cases have a test.",
    },
  ],
  [300, { type: "step-end", id: "answer" }],
  [0, { type: "run-end" }],
]

export function ChainOfThoughtDemo() {
  const [run, setRun] = React.useState<ChainRun>(() => createChainRun())
  const [take, setTake] = React.useState(0)

  React.useEffect(() => {
    setRun(createChainRun())
    const timers: ReturnType<typeof setTimeout>[] = []
    let at = 0
    for (const [delay, event] of SCRIPT) {
      at += delay
      timers.push(
        setTimeout(
          () =>
            setRun((current) => applyChainEvent(current, event, Date.now())),
          at
        )
      )
    }
    return () => timers.forEach(clearTimeout)
  }, [take])

  const { answer, answering } = splitChainTurn(run)
  const isDone = run.status === "success"

  return (
    <div className="flex w-full max-w-lg flex-col items-start gap-(--density-gap-12)">
      <ChainOfThought className="w-full" run={run} />
      {answering ? (
        <MessageResponse streaming={!isDone}>{answer}</MessageResponse>
      ) : null}
      <Button
        variant="outline"
        size="sm"
        disabled={!isDone}
        onClick={() => setTake((value) => value + 1)}
      >
        Run again
      </Button>
    </div>
  )
}
