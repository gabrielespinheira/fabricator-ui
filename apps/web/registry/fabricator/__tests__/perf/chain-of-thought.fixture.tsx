import * as React from "react"

import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
  type ChainStep,
  createChainRun,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import {
  ChainOfThought,
  ChainOfThoughtMessage,
} from "@/registry/bases/__base__/ui/chain-of-thought"

import { mountFixture } from "./mount"

// A 500-step run: a thought, then 25 sub-agents of 19 steps each (reads,
// searches, commands and narration). The last agent still works, and its
// newest step streams.
const AGENTS = 25
const CHILDREN = 19

function child(agent: number, index: number, live: boolean): ChainStep {
  const id = `a${agent}-${index}`
  const status = live ? "running" : "success"
  switch (index % 4) {
    case 0:
      return {
        id,
        type: "tool",
        name: "Read",
        kind: "read",
        status,
        locations: [`src/module-${agent}/file-${index}.ts`],
      }
    case 1:
      return {
        id,
        type: "tool",
        name: "Grep",
        kind: "search",
        status,
        input: { pattern: `retry${index}`, path: `src/module-${agent}` },
        output: `src/module-${agent}/file-${index}.ts:${index + 4}: retry()`,
      }
    case 2:
      return {
        id,
        type: "tool",
        name: "Bash",
        kind: "terminal",
        status,
        input: { command: `bun test module-${agent}` },
        output: `${index} pass\n0 fail`,
      }
    default:
      return {
        id,
        type: "message",
        status,
        text: `Module ${agent} retries once, at line ${index + 4}.`,
      }
  }
}

function agent(index: number, live: boolean): ChainStep {
  const count = live ? CHILDREN - 1 : CHILDREN
  return {
    id: `a${index}`,
    type: "tool",
    name: "Task",
    kind: "agent",
    phrase: `Explored module ${index}`,
    status: live ? "running" : "success",
    input: { description: `Explore module ${index}` },
    steps: Array.from({ length: count }, (_, step) =>
      child(index, step, false)
    ),
  }
}

const RUN: ChainRun = createChainRun({
  status: "running",
  startedAt: Date.now(),
  steps: [
    {
      id: "think",
      type: "reasoning",
      status: "success",
      visibility: "full",
      text: "Each module has its own retry. Send an agent per module.",
    },
    ...Array.from({ length: AGENTS }, (_, index) =>
      agent(index, index === AGENTS - 1)
    ),
  ],
})

// Every step on the rail draws inside a Profiler named for it, so the bench
// can tell the streaming step's renders from everyone else's.
function countStep(id: string) {
  const renders = (window.__perf.stepRenders ??= {}) as Record<string, number>
  renders[id] = (renders[id] ?? 0) + 1
}

function renderStep(
  step: ChainStep,
  render: (step: ChainStep) => React.ReactNode
) {
  return (
    <React.Profiler id={step.id} onRender={countStep}>
      {render(step)}
    </React.Profiler>
  )
}

function Chain() {
  const [run, setRun] = React.useState(RUN)
  React.useEffect(() => {
    window.__perf.apply = (events: ChainEvent[]) =>
      setRun((current) =>
        events.reduce(
          (next, event) => applyChainEvent(next, event, Date.now()),
          current
        )
      )
  }, [])
  return (
    <ChainOfThought
      run={run}
      renderStep={renderStep}
      className="w-full max-w-2xl"
    />
  )
}

// The same step streaming on its own: what a delta restyles with no chain
// around it, the ceiling for the chain.
function Alone() {
  const [text, setText] = React.useState("")
  React.useEffect(() => {
    window.__perf.apply = (events: ChainEvent[]) =>
      setText((current) =>
        events.reduce(
          (next, event) =>
            event.type === "step-delta" ? next + (event.text ?? "") : next,
          current
        )
      )
  }, [])
  return (
    <div className="w-full max-w-2xl">
      <ChainOfThoughtMessage step={{ text: text || " ", status: "running" }} />
    </div>
  )
}

mountFixture({ chain: () => <Chain />, alone: () => <Alone /> })
