"use client"

import * as React from "react"

import {
  type ChainRun,
  createChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { ChainOfThought } from "@/styles/base-fabricator/ui/chain-of-thought"

export function ChainOfThoughtErrors() {
  const [now] = React.useState(() => Date.now())
  const [retried, setRetried] = React.useState(0)

  const runs = React.useMemo<[string, ChainRun][]>(
    () => [
      [
        "An API retry, counting down",
        createChainRun({
          status: "running",
          startedAt: now - 6_000,
          steps: [
            {
              id: "1",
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
        }),
      ],
      [
        "Compacting the conversation",
        createChainRun({
          status: "running",
          startedAt: now - 3_000,
          steps: [
            {
              id: "c",
              type: "notice",
              severity: "info",
              code: "compaction",
              status: "running",
              message: "Compacting the conversation",
            },
          ],
        }),
      ],
      [
        "A step fails, the run goes on",
        createChainRun({
          status: "running",
          startedAt: now - 12_000,
          steps: [
            {
              id: "t",
              type: "tool",
              name: "Bash",
              kind: "terminal",
              status: "error",
              input: { command: "bun run typecheck" },
              output: "src/a.ts(4,7): error TS2322",
              error: "Exited with code 2",
              startedAt: now - 11_000,
              endedAt: now - 8_000,
            },
            {
              id: "r",
              type: "tool",
              name: "Read",
              kind: "read",
              status: "running",
              locations: ["src/a.ts"],
              startedAt: now - 1_000,
            },
          ],
        }),
      ],
      [
        "The run fails",
        createChainRun({
          status: "error",
          startedAt: now - 42_000,
          endedAt: now,
          error: { message: "Usage limit reached" },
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
              id: "limit",
              type: "notice",
              severity: "error",
              code: "rate_limit",
              status: "success",
              message: "Usage limit reached. It resets at 4 pm.",
            },
          ],
        }),
      ],
      [
        "Declined",
        createChainRun({
          status: "success",
          stopReason: "refusal",
          startedAt: now - 2_000,
          endedAt: now,
          steps: [
            {
              id: "r",
              type: "notice",
              severity: "warning",
              code: "refusal",
              status: "success",
              message: "The model declined to continue",
            },
          ],
        }),
      ],
    ],
    [now]
  )

  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-20)">
      {runs.map(([label, run]) => (
        <div key={label} className="flex flex-col gap-(--density-gap-4)">
          <p className="type-xs text-muted-foreground">{label}</p>
          <ChainOfThought
            run={run}
            defaultOpen
            onRetry={() => setRetried((count) => count + 1)}
          />
        </div>
      ))}
      <p className="type-xs text-muted-foreground" aria-live="polite">
        {retried > 0 ? `Retry pressed ${retried}×` : null}
      </p>
    </div>
  )
}
