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
import type { ThreadAuthor } from "@/registry/fabricator/shared/lib/thread-model"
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

// What tools give back, in the shape it has: a test run in the terminal's
// colours with its exit code, a list of issues as a table, one deployment as
// labelled rows, and a config too deep for either as a tree.

const e = "\u001B"
const OUTPUT = [
  `${e}[1mbun test${e}[0m ${e}[2mv1.5.0${e}[0m`,
  "",
  `${e}[32m✓${e}[0m adds a line ${e}[2m[1.20ms]${e}[0m`,
  `${e}[32m✓${e}[0m removes a line ${e}[2m[0.84ms]${e}[0m`,
  `${e}[31m✗${e}[0m keeps the total in step ${e}[2m[3.10ms]${e}[0m`,
  `  Expected: ${e}[32m42${e}[0m`,
  `  Received: ${e}[31m40${e}[0m`,
  "",
  ` ${e}[32m2 pass${e}[0m`,
  ` ${e}[31m1 fail${e}[0m`,
].join("\n")

const RESULTS_RUN: ChainRun = {
  status: "success",
  startedAt: 0,
  endedAt: 18_000,
  steps: [
    {
      id: "test",
      type: "tool",
      name: "Bash",
      kind: "terminal",
      input: { command: "bun test cart" },
      output: OUTPUT,
      exitCode: 1,
      status: "error",
    },
    {
      id: "issues",
      type: "tool",
      name: "mcp__linear__list_issues",
      kind: "mcp",
      server: "linear",
      input: { project: "Checkout", state: "open" },
      data: {
        issues: [
          { id: "CHK-41", title: "Total lags behind the cart", points: 3 },
          { id: "CHK-38", title: "Tax id missing on receipts", points: 1 },
          { id: "CHK-35", title: "Slow first load on 3G", points: 5 },
        ],
      },
      status: "success",
    },
    {
      id: "deploy",
      type: "tool",
      name: "mcp__deploys__get_latest",
      kind: "mcp",
      server: "deploys",
      data: {
        environment: "production",
        version: "2.4.0",
        is_healthy: true,
        error_rate: 0.02,
      },
      status: "success",
    },
    {
      id: "config",
      type: "tool",
      name: "mcp__flags__read_config",
      kind: "mcp",
      server: "flags",
      data: {
        flags: { new_total: { on: true, share: 5, countries: ["PT", "ES"] } },
        updated_by: "release-bot",
      },
      status: "success",
    },
    {
      id: "answer",
      type: "message",
      text: "The total is computed before the last line is added.",
      status: "success",
    },
  ],
}

// Sub-agents the app knows by name: each line has its face, still, so a
// thread full of them costs nothing.

const TEAM: Record<string, ThreadAuthor> = {
  quill: {
    id: "quill",
    name: "Quill",
    face: { shape: "squircle", color: "violet", eyes: "dots" },
  },
  mira: { id: "mira", name: "Mira", face: { color: "teal" } },
  otto: { id: "otto", name: "Otto", face: { color: "orange" } },
}

const resolveAgent = (step: ChainToolStep) =>
  TEAM[(step.input as { subagent_type?: string }).subagent_type ?? ""]

const ask = (
  id: string,
  subagent_type: string,
  description: string
): ChainToolStep => ({
  id,
  type: "tool",
  name: "Task",
  kind: "agent",
  input: { subagent_type, description },
  output: "Done, with notes in the pull request.",
  status: "success",
})

const FACES_RUN: ChainRun = {
  status: "success",
  startedAt: 0,
  endedAt: 134_000,
  steps: [
    ask("a1", "mira", "Review the checkout diff"),
    {
      id: "note",
      type: "message",
      text: "Mira found two things worth a second look.",
      status: "success",
    },
    ask("a2", "quill", "Write the release notes"),
    ask("a3", "otto", "Test on a slow connection"),
    {
      id: "answer",
      type: "message",
      text: "The release is ready.",
      status: "success",
    },
  ],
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
      <Example title="What tools give back">
        <View className="self-stretch">
          <ChainOfThought defaultOpen run={RESULTS_RUN} />
        </View>
      </Example>
      <Example title="Agents by name">
        <View className="self-stretch">
          <ChainOfThought
            defaultOpen
            run={FACES_RUN}
            resolveAgent={resolveAgent}
          />
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { ChainOfThoughtExample }
