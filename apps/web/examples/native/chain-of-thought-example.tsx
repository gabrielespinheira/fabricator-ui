import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
  type ChainToolStep,
  createChainRun,
  splitChainTurn,
} from "@/registry/fabricator/shared/lib/chain-of-thought-model"
import { Button } from "@/registry/native/ui/button"
import {
  ChainOfThought,
  ChainOfThoughtSteps,
} from "@/registry/native/ui/chain-of-thought"
import { MessageResponse } from "@/registry/native/ui/message-response"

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
      text: "The draft is lost when sending fails, so it must clear before the request settles.",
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
      },
    },
  ],
  [900, { type: "step-end", id: "read" }],
  [
    100,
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
    700,
    {
      type: "step-delta",
      id: "test",
      output:
        "✓ keeps the draft when sending fails\n✓ clears the draft once sent\n",
    },
  ],
  [500, { type: "step-end", id: "test" }],
  [
    300,
    {
      type: "step-start",
      step: {
        id: "answer",
        type: "message",
        text: "The draft now stays in the composer when sending fails.",
      },
    },
  ],
  [300, { type: "step-end", id: "answer" }],
  [0, { type: "run-end" }],
]

function useScriptedRun(take: number) {
  const [run, setRun] = React.useState<ChainRun>(() => createChainRun())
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
  return run
}

function createApprovalRun(now: number): ChainRun {
  return createChainRun({
    status: "awaiting",
    startedAt: now - 9_000,
    steps: [
      {
        id: "plan",
        type: "plan",
        status: "success",
        entries: [
          { content: "Find the slow query", status: "completed" },
          {
            content: "Add an index",
            activeForm: "Adding an index",
            status: "in_progress",
          },
        ],
      },
      {
        id: "read",
        type: "tool",
        name: "Read",
        kind: "read",
        status: "success",
        locations: ["convex/schema.ts"],
        startedAt: now - 8_000,
        endedAt: now - 7_000,
      },
      {
        id: "deploy",
        type: "tool",
        name: "Bash",
        kind: "terminal",
        status: "pending",
        approval: "requested",
        input: { command: "bunx convex deploy" },
        startedAt: now - 2_000,
      },
    ],
  })
}

function ChainOfThoughtExample() {
  const [take, setTake] = React.useState(0)
  const run = useScriptedRun(take)
  const { answer, answering } = splitChainTurn(run)
  const isDone = run.status === "success"

  const [approval, setApproval] = React.useState(() =>
    createApprovalRun(Date.now())
  )
  const answerApproval = (step: ChainToolStep, approved: boolean) =>
    setApproval((current) => {
      const next = applyChainEvent(
        current,
        {
          type: "step-update",
          id: step.id,
          patch: approved
            ? { approval: "approved", status: "success" }
            : { approval: "denied", status: "cancelled" },
        },
        Date.now()
      )
      return applyChainEvent(
        next,
        { type: "run-end", status: approved ? "success" : "cancelled" },
        Date.now()
      )
    })

  const [now] = React.useState(() => Date.now())

  return (
    <ExampleWrapper>
      <Example title="An agent turn">
        <View className="gap-3 self-stretch">
          <ChainOfThought key={take} run={run} />
          {answering ? (
            <MessageResponse streaming={!isDone}>{answer}</MessageResponse>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            disabled={!isDone}
            className="self-start"
            onPress={() => setTake((value) => value + 1)}
          >
            Run again
          </Button>
        </View>
      </Example>
      <Example title="Plan and approval">
        <View className="gap-3 self-stretch">
          <ChainOfThought
            run={approval}
            defaultOpen
            onApprove={(step) => answerApproval(step, true)}
            onDeny={(step) => answerApproval(step, false)}
          />
          <ChainOfThoughtSteps steps={splitChainTurn(approval).pinned} />
        </View>
      </Example>
      <Example title="Errors">
        <View className="gap-4 self-stretch">
          <ChainOfThought
            run={createChainRun({
              status: "running",
              startedAt: now - 6_000,
              steps: [
                {
                  id: "r",
                  type: "tool",
                  name: "Read",
                  kind: "read",
                  status: "success",
                  locations: ["README.md"],
                },
                {
                  id: "retry",
                  type: "notice",
                  severity: "warning",
                  code: "retry",
                  status: "running",
                  message: "The model is overloaded.",
                  detail: "2 of 10",
                  retryAt: now + 30_000,
                },
              ],
            })}
            defaultOpen
          />
          <ChainOfThought
            run={createChainRun({
              status: "error",
              startedAt: now - 42_000,
              endedAt: now,
              steps: [
                {
                  id: "g",
                  type: "tool",
                  name: "Grep",
                  kind: "search",
                  status: "success",
                  input: { pattern: "draft" },
                },
                {
                  id: "limit",
                  type: "notice",
                  severity: "error",
                  code: "rate_limit",
                  status: "success",
                  message: "Usage limit reached",
                },
              ],
            })}
            onRetry={() => {}}
          />
        </View>
      </Example>
      <Example title="Sub-agents and sources">
        <View className="self-stretch">
          <ChainOfThought
            defaultOpen
            run={createChainRun({
              status: "success",
              startedAt: 0,
              endedAt: 31_000,
              steps: [
                {
                  id: "explore",
                  type: "tool",
                  name: "Task",
                  kind: "agent",
                  phrase: "Explored the upload code",
                  status: "success",
                  startedAt: 0,
                  endedAt: 29_000,
                  steps: [
                    {
                      id: "e1",
                      type: "tool",
                      name: "Glob",
                      kind: "search",
                      status: "success",
                      input: { pattern: "src/**/upload*" },
                    },
                    {
                      id: "e2",
                      type: "message",
                      status: "success",
                      text: "Retries live in `upload.ts:42`.",
                    },
                  ],
                },
                {
                  id: "sources",
                  type: "sources",
                  status: "success",
                  query: "exponential backoff",
                  sources: [
                    {
                      id: "mdn",
                      title: "MDN",
                      url: "https://developer.mozilla.org",
                    },
                    {
                      id: "aws",
                      title: "Exponential backoff and jitter",
                      url: "https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/",
                    },
                  ],
                },
              ],
            })}
          />
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { ChainOfThoughtExample }
