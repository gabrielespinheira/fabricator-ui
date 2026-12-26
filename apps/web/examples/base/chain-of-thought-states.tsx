"use client"

import * as React from "react"

import {
  type ChainRun,
  createChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { ChainOfThought } from "@/styles/base-fabricator/ui/chain-of-thought"

const MINUTE = 60_000

function useStates(): [string, ChainRun][] {
  // Times relative to the first render, so live clocks tick from there.
  const [now] = React.useState(() => Date.now())
  return React.useMemo(
    () => [
      [
        "Before the first event",
        createChainRun({ status: "running", startedAt: now }),
      ],
      [
        "Waiting for approval",
        createChainRun({
          status: "awaiting",
          startedAt: now - 20_000,
          steps: [
            {
              id: "r",
              type: "tool",
              name: "Read",
              kind: "read",
              status: "success",
              locations: ["package.json"],
              startedAt: now - 18_000,
              endedAt: now - 17_000,
            },
            {
              id: "b",
              type: "tool",
              name: "Bash",
              kind: "terminal",
              status: "pending",
              approval: "requested",
              input: { command: "bun add zod" },
              startedAt: now - 2_000,
            },
          ],
        }),
      ],
      [
        "Done, with tools",
        createChainRun({
          status: "success",
          startedAt: now - 2 * MINUTE - 14_000,
          endedAt: now,
          steps: [
            {
              id: "1",
              type: "tool",
              name: "Read",
              kind: "read",
              status: "success",
              locations: ["a.ts"],
            },
            {
              id: "2",
              type: "tool",
              name: "Read",
              kind: "read",
              status: "success",
              locations: ["b.ts"],
            },
            {
              id: "3",
              type: "tool",
              name: "Edit",
              kind: "edit",
              status: "success",
              locations: ["a.ts"],
            },
            {
              id: "4",
              type: "tool",
              name: "Bash",
              kind: "terminal",
              status: "error",
              input: { command: "bun test" },
              error: "1 test failed",
            },
          ],
        }),
      ],
      [
        "Done, thinking only",
        createChainRun({
          status: "success",
          startedAt: now - 8_000,
          endedAt: now,
          steps: [
            {
              id: "t",
              type: "reasoning",
              status: "success",
              visibility: "full",
              text: "**Weighing the options**\n\nA queue keeps order; a debounce drops keystrokes.",
              startedAt: now - 8_000,
              endedAt: now,
            },
            {
              id: "a",
              type: "message",
              status: "success",
              text: "Use a queue.",
            },
          ],
        }),
      ],
      [
        "The run failed",
        createChainRun({
          status: "error",
          startedAt: now - 42_000,
          endedAt: now,
          error: { message: "The API stopped answering" },
          steps: [
            {
              id: "1",
              type: "tool",
              name: "Grep",
              kind: "search",
              status: "success",
              input: { pattern: "draft" },
            },
            {
              id: "n",
              type: "notice",
              severity: "error",
              status: "success",
              message: "The API stopped answering",
            },
          ],
        }),
      ],
      [
        "Stopped by the person",
        createChainRun({
          status: "cancelled",
          startedAt: now - 42_000,
          endedAt: now,
          steps: [
            {
              id: "1",
              type: "tool",
              name: "Bash",
              kind: "terminal",
              status: "cancelled",
              input: { command: "bun run build" },
            },
          ],
        }),
      ],
      [
        "Reloaded without timing",
        createChainRun({
          status: "success",
          steps: [
            {
              id: "1",
              type: "tool",
              name: "WebSearch",
              kind: "web",
              status: "success",
              input: { query: "bun test watch" },
            },
            {
              id: "2",
              type: "tool",
              name: "WebFetch",
              kind: "request",
              status: "success",
              input: { url: "https://bun.sh/docs/cli/test" },
            },
          ],
        }),
      ],
    ],
    [now]
  )
}

export function ChainOfThoughtStates() {
  const states = useStates()
  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-20)">
      {states.map(([label, run]) => (
        <div key={label} className="flex flex-col gap-(--density-gap-4)">
          <p className="type-xs text-muted-foreground">{label}</p>
          <ChainOfThought run={run} />
        </div>
      ))}
    </div>
  )
}
