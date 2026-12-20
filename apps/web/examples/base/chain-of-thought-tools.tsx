"use client"

import {
  createChainRun,
  type ChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { ChainOfThought } from "@/styles/base-fabricator/ui/chain-of-thought"

const RUN: ChainRun = createChainRun({
  status: "success",
  startedAt: 0,
  endedAt: 47_000,
  steps: [
    {
      id: "read",
      type: "tool",
      name: "Read",
      kind: "read",
      status: "success",
      locations: ["src/upload.ts"],
      startedAt: 0,
      endedAt: 400,
    },
    {
      id: "grep",
      type: "tool",
      name: "Grep",
      kind: "search",
      status: "success",
      input: { pattern: "retry\\(" },
      output: "src/upload.ts:42\nsrc/sync.ts:17",
      startedAt: 500,
      endedAt: 900,
    },
    {
      id: "web",
      type: "tool",
      name: "WebSearch",
      kind: "web",
      status: "success",
      providerExecuted: true,
      input: { query: "exponential backoff jitter" },
      startedAt: 1_000,
      endedAt: 4_000,
    },
    {
      id: "mcp",
      type: "tool",
      name: "mcp__linear__get_issue",
      kind: "mcp",
      server: "linear",
      status: "success",
      input: { id: "FAB-212" },
      output: "Uploads give up after one failed retry",
      startedAt: 4_100,
      endedAt: 5_000,
    },
    {
      id: "edit",
      type: "tool",
      name: "Edit",
      kind: "edit",
      status: "success",
      locations: ["src/upload.ts"],
      diffs: [
        {
          path: "src/upload.ts",
          oldText:
            "export async function upload(file: File) {\n  return retry(() => put(file), 1)\n}",
          newText:
            'export async function upload(file: File) {\n  return retry(() => put(file), 5, { backoff: "exponential", jitter: true })\n}',
        },
      ],
      startedAt: 5_100,
      endedAt: 6_000,
    },
    {
      id: "test",
      type: "tool",
      name: "Bash",
      kind: "terminal",
      status: "error",
      input: { command: "bun test upload" },
      output:
        "upload.test.ts:\n✓ retries five times\n✗ waits longer each time\n\n 1 pass\n 1 fail",
      error: "Exited with code 1",
      startedAt: 6_100,
      endedAt: 20_000,
    },
    {
      id: "test-2",
      type: "tool",
      name: "Bash",
      kind: "terminal",
      status: "success",
      input: { command: "bun test upload" },
      output:
        "upload.test.ts:\n✓ retries five times\n✓ waits longer each time\n\n 2 pass\n 0 fail",
      startedAt: 30_000,
      endedAt: 46_000,
    },
  ],
})

export function ChainOfThoughtTools() {
  return <ChainOfThought className="w-full max-w-lg" run={RUN} defaultOpen />
}
