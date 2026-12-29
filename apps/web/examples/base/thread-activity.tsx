"use client"

import * as React from "react"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import { getBotFaceActivity } from "@/styles/base-fabricator/lib/bot-face-session"
import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
  isChainRunLive,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import type { ThreadController } from "@/styles/base-fabricator/lib/thread-model"
import { BotFace } from "@/styles/base-fabricator/ui/bot-face"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Thread,
  ThreadActivityRow,
  type ThreadActivitySection,
  ThreadComposer,
  ThreadMessages,
  ThreadViewport,
} from "@/styles/base-fabricator/ui/thread"

// The line over the composer for an agent that works for hours. A face acts
// out the step at its start, the goal, the usage limit and the wait for a
// free slot are the app's own sections, and a queued message can join the
// reply that runs. Between runs it offers the next step.

const PLAN = [
  { id: "1", content: "Read the checkout tests" },
  { id: "2", content: "Fix the flaky timeout" },
  { id: "3", content: "Run the suite twice" },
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

const answered = (text: string): ChainRun => ({
  status: "success",
  startedAt: 0,
  endedAt: 42_000,
  steps: [
    {
      id: "read",
      type: "tool",
      name: "Read",
      kind: "read",
      input: { file_path: "tests/checkout.test.ts" },
      status: "success",
    },
    { id: "answer", type: "message", text, status: "success" },
  ],
})

const SECTIONS: readonly ThreadActivitySection[] = [
  {
    id: "goal",
    title: "Goal",
    placement: "before",
    content: (
      <ThreadActivityRow
        actions={
          <Button variant="ghost" size="xs">
            Edit
          </Button>
        }
      >
        No flaky checkout tests by Friday
      </ThreadActivityRow>
    ),
  },
  {
    id: "limit",
    title: "Usage",
    summary: "81% of limit",
    content: (
      <ThreadActivityRow
        actions={
          <span className="pe-(--density-8) text-muted-foreground">
            Resets at 18:00
          </span>
        }
      >
        81% of this week&apos;s limit
      </ThreadActivityRow>
    ),
  },
  {
    id: "slot",
    title: "Waiting for a free slot",
    content: (
      <ThreadActivityRow
        actions={
          <span className="pe-(--density-8) text-muted-foreground">
            Second in line
          </span>
        }
      >
        Review the release notes
      </ThreadActivityRow>
    ),
  },
]

/** What the face acts out: the step that runs, or rest. */
function getActivity(thread: ThreadController) {
  const head = thread.messages.at(-1)
  if (head?.role !== "assistant" || !isChainRunLive(head.run.status)) {
    return undefined
  }
  const step = head.run.steps.findLast((entry) => entry.type !== "plan")
  return step ? getBotFaceActivity(step) : "thinking"
}

export function ThreadActivity() {
  const thread = useLocalThread({
    initial: {
      messages: [
        {
          id: "q1",
          role: "user",
          status: "sent",
          text: "Why does the checkout suite fail on CI?",
        },
        {
          id: "a1",
          role: "assistant",
          run: answered(
            "One test waits for a fixed second, and CI is slower than that. Send me any message and I'll fix it."
          ),
        },
      ],
    },
    onSteer: () => {},
    async run({ update, signal }) {
      const emit = (event: ChainEvent) =>
        update((run, now) => applyChainEvent(run, event, now))
      const plan = (done: number) =>
        emit({
          type: "step-start",
          step: {
            id: "plan",
            type: "plan",
            status: done === PLAN.length ? "success" : "running",
            entries: PLAN.map((entry, index) => ({
              ...entry,
              status:
                index < done
                  ? "completed"
                  : index === done
                    ? "in_progress"
                    : "pending",
            })),
          },
        })
      const steps = [
        {
          name: "Read",
          kind: "read",
          input: { file_path: "checkout.test.ts" },
        },
        {
          name: "Edit",
          kind: "edit",
          input: { file_path: "checkout.test.ts" },
        },
        { name: "Bash", kind: "terminal", input: { command: "bun test" } },
      ] as const
      for (const [index, step] of steps.entries()) {
        plan(index)
        const id = `step-${index}`
        emit({ type: "step-start", step: { id, type: "tool", ...step } })
        await wait(4000, signal)
        emit({ type: "step-end", id })
      }
      plan(PLAN.length)
      emit({
        type: "step-start",
        step: {
          id: "answer",
          type: "message",
          text: "Fixed: the test now waits for the order itself. Two clean runs in a row.",
          status: "success",
        },
      })
    },
  })
  const activity = getActivity(thread)

  return (
    <div className="h-[36rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
      <Thread controller={thread} chain={{ expectWork: true }}>
        <ThreadViewport>
          <ThreadMessages />
        </ThreadViewport>
        <ThreadComposer
          activity={SECTIONS}
          activityProps={{
            restingLabel: "Ready to fix it",
            mark: (
              <BotFace
                color="violet"
                state={activity ?? "idle"}
                frameRate={20}
                followPointer={false}
                style={{ width: "100%", height: "100%" }}
              />
            ),
          }}
        />
      </Thread>
    </div>
  )
}
