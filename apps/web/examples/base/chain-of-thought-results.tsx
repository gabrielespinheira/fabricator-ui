"use client"

import type { ChainRun } from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { ChainOfThought } from "@/styles/base-fabricator/ui/chain-of-thought"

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

const RUN: ChainRun = {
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

export function ChainOfThoughtResults() {
  return (
    <div className="w-full max-w-xl">
      <ChainOfThought run={RUN} defaultOpen />
    </div>
  )
}
