"use client"

import {
  type ChainRun,
  createChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { ChainOfThought } from "@/styles/base-fabricator/ui/chain-of-thought"

// Claude's Task and Codex's spawn_agent: a call whose body is its own chain.
const RUN: ChainRun = createChainRun({
  status: "success",
  startedAt: 0,
  endedAt: 64_000,
  steps: [
    {
      id: "think",
      type: "reasoning",
      status: "success",
      visibility: "full",
      text: "Two independent questions: where uploads retry, and what the issue tracker says. Send an agent for each.",
      startedAt: 0,
      endedAt: 2_000,
    },
    {
      id: "explore",
      type: "tool",
      name: "Task",
      kind: "agent",
      phrase: "Explored the upload code",
      status: "success",
      input: { description: "Find the retry logic", subagent_type: "Explore" },
      startedAt: 2_000,
      endedAt: 31_000,
      steps: [
        {
          id: "e1",
          type: "tool",
          name: "Glob",
          kind: "search",
          status: "success",
          input: { pattern: "src/**/upload*" },
          startedAt: 3_000,
          endedAt: 3_400,
        },
        {
          id: "e2",
          type: "tool",
          name: "Read",
          kind: "read",
          status: "success",
          locations: ["src/upload.ts"],
          startedAt: 3_500,
          endedAt: 4_000,
        },
        {
          id: "e3",
          type: "message",
          status: "success",
          text: "Retries live in `upload.ts:42`: one retry, no backoff.",
          startedAt: 4_000,
          endedAt: 31_000,
        },
      ],
    },
    {
      id: "triage",
      type: "tool",
      name: "Task",
      kind: "agent",
      phrase: "Read the issue",
      status: "success",
      input: { description: "Summarise FAB-212" },
      startedAt: 2_000,
      endedAt: 22_000,
      steps: [
        {
          id: "t1",
          type: "tool",
          name: "mcp__linear__get_issue",
          kind: "mcp",
          server: "linear",
          status: "success",
          input: { id: "FAB-212" },
          startedAt: 3_000,
          endedAt: 4_000,
        },
        {
          id: "t2",
          type: "message",
          status: "success",
          text: "Reported by 14 people on slow networks.",
          startedAt: 4_000,
          endedAt: 22_000,
        },
      ],
    },
  ],
})

export function ChainOfThoughtSubAgents() {
  return <ChainOfThought className="w-full max-w-lg" run={RUN} defaultOpen />
}
