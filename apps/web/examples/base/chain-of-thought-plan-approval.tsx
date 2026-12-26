"use client"

import * as React from "react"

import {
  applyChainEvent,
  type ChainRun,
  type ChainToolStep,
  createChainRun,
  splitChainTurn,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import {
  ChainOfThought,
  ChainOfThoughtSteps,
} from "@/styles/base-fabricator/ui/chain-of-thought"

function createRun(now: number): ChainRun {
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
            content: "Add an index on messages.threadId",
            activeForm: "Adding an index on messages.threadId",
            status: "in_progress",
          },
          { content: "Measure again", status: "pending" },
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
        id: "migrate",
        type: "tool",
        name: "Bash",
        kind: "terminal",
        status: "pending",
        approval: "requested",
        input: { command: "bunx convex deploy --prod" },
        startedAt: now - 2_000,
      },
    ],
  })
}

export function ChainOfThoughtPlanApproval() {
  const [run, setRun] = React.useState(() => createRun(Date.now()))
  const { pinned } = splitChainTurn(run)

  const answer = (step: ChainToolStep, approved: boolean) => {
    const now = Date.now()
    setRun((current) => {
      let next = applyChainEvent(
        current,
        {
          type: "step-update",
          id: step.id,
          patch: approved
            ? { approval: "approved", status: "running" }
            : { approval: "denied", status: "cancelled" },
        },
        now
      )
      if (!approved)
        next = applyChainEvent(
          next,
          { type: "run-end", status: "cancelled" },
          now
        )
      return next
    })
    if (approved) {
      setTimeout(() => {
        setRun((current) =>
          applyChainEvent(
            applyChainEvent(
              current,
              { type: "step-end", id: step.id },
              Date.now()
            ),
            { type: "run-end" },
            Date.now()
          )
        )
      }, 1_500)
    }
  }

  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-12)">
      <ChainOfThought
        run={run}
        defaultOpen
        onApprove={(step) => answer(step, true)}
        onDeny={(step) => answer(step, false)}
      />
      {/* The live plan sits under the chain, outside its fold. */}
      <ChainOfThoughtSteps steps={pinned} />
    </div>
  )
}
