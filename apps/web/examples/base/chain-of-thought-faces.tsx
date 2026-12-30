"use client"

import type {
  ChainRun,
  ChainToolStep,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import type { ThreadAuthor } from "@/styles/base-fabricator/lib/thread-model"
import { ChainOfThought } from "@/styles/base-fabricator/ui/chain-of-thought"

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

const RUN: ChainRun = {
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

export function ChainOfThoughtFaces() {
  return (
    <div className="w-full max-w-xl">
      <ChainOfThought run={RUN} defaultOpen resolveAgent={resolveAgent} />
    </div>
  )
}
