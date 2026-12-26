"use client"

import * as React from "react"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import {
  applyChainEvent,
  type ChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import type {
  ThreadController,
  ThreadMessageInit,
} from "@/styles/base-fabricator/lib/thread-model"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/styles/base-fabricator/ui/select"
import { Thread } from "@/styles/base-fabricator/ui/thread"

// Each way a chat fails, with what the person sees and how they recover.
// The banner states come from the controller's `connection`, `retryAt` and
// `history`; the rest from the reply's run.

type Scenario =
  | "not-sent"
  | "reply-failed"
  | "mid-stream"
  | "reconnecting"
  | "rate-limited"
  | "offline"
  | "history"

const SCENARIOS: { label: string; value: Scenario }[] = [
  { label: "Message not sent", value: "not-sent" },
  { label: "Reply failed before output", value: "reply-failed" },
  { label: "Reply failed mid-stream", value: "mid-stream" },
  { label: "Stream dropped", value: "reconnecting" },
  { label: "Rate limited", value: "rate-limited" },
  { label: "Offline", value: "offline" },
  { label: "Earlier messages failed", value: "history" },
]

const answered = (text: string): ChainRun => ({
  status: "success",
  steps: [{ id: "answer", type: "message", text, status: "success" }],
})

const SAVED: ThreadMessageInit[] = [
  { id: "q1", role: "user", status: "sent", text: "Which plan includes SSO?" },
  {
    id: "a1",
    role: "assistant",
    run: answered("SSO comes with the Business plan and above."),
  },
]

function initialFor(scenario: Scenario): ThreadMessageInit[] {
  if (scenario === "not-sent") {
    return [
      ...SAVED,
      {
        id: "q2",
        role: "user",
        status: "failed",
        error: { message: "Network error" },
        text: "Can I add it to my current plan?",
      },
    ]
  }
  if (scenario === "reply-failed") {
    return [
      ...SAVED,
      {
        id: "q2",
        role: "user",
        status: "sent",
        text: "Can I add it to my current plan?",
      },
      {
        id: "a2",
        role: "assistant",
        run: {
          status: "error",
          error: { message: "the model is unavailable" },
          steps: [],
        },
      },
    ]
  }
  if (scenario === "mid-stream") {
    return [
      ...SAVED,
      {
        id: "q2",
        role: "user",
        status: "sent",
        text: "Can I add it to my current plan?",
      },
      {
        id: "a2",
        role: "assistant",
        run: {
          status: "error",
          startedAt: 0,
          endedAt: 42_000,
          error: { message: "The connection closed" },
          steps: [
            {
              id: "read",
              type: "tool",
              name: "Read",
              kind: "read",
              status: "success",
              input: { file_path: "billing/plans.md" },
            },
            {
              id: "answer",
              type: "message",
              status: "success",
              text: "Yes. On Team you can add SSO as an extra for",
            },
            {
              id: "failed",
              type: "notice",
              severity: "error",
              status: "success",
              message: "The connection closed",
            },
          ],
        },
      },
    ]
  }
  return SAVED
}

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      window.clearTimeout(timer)
      reject(new DOMException("Stopped", "AbortError"))
    })
  })
}

function Chat({ scenario }: { scenario: Scenario }) {
  const [retryAt] = React.useState(() => Date.now() + 40_000)
  const local = useLocalThread({
    initial: { messages: initialFor(scenario) },
    hasEarlier: scenario === "history",
    loadEarlier: async () => ({ messages: [], hasEarlier: false }),
    async run({ update, signal }) {
      await wait(500, signal)
      update((run, now) =>
        applyChainEvent(
          run,
          {
            type: "step-start",
            step: {
              id: "answer",
              type: "message",
              text: "Yes. On Team you can add SSO as an extra for $4 a seat each month.",
            },
          },
          now
        )
      )
    },
  })

  // The banner states are the controller's: a real one reports them.
  const thread: ThreadController = {
    ...local,
    ...(scenario === "reconnecting"
      ? { connection: "reconnecting", resume: () => {} }
      : scenario === "offline"
        ? { connection: "offline" }
        : scenario === "rate-limited"
          ? { retryAt }
          : scenario === "history"
            ? {
                history: {
                  hasEarlier: true,
                  loading: false,
                  error: { message: "Timed out" },
                },
              }
            : {}),
  }
  return <Thread controller={thread} />
}

export function ThreadErrors() {
  const [scenario, setScenario] = React.useState<Scenario>("not-sent")
  return (
    <div className="flex w-full max-w-2xl flex-col gap-(--density-gap-12)">
      <Select
        items={SCENARIOS}
        value={scenario}
        onValueChange={(value) => {
          if (value) setScenario(value as Scenario)
        }}
      >
        <SelectTrigger aria-label="What failed" className="w-64">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {SCENARIOS.map((entry) => (
              <SelectItem key={entry.value} value={entry.value}>
                {entry.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <div className="h-[30rem] w-full overflow-hidden rounded-(--radius-surface) border border-border">
        <Chat key={scenario} scenario={scenario} />
      </div>
    </div>
  )
}
