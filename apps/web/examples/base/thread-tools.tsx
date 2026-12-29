"use client"

import * as React from "react"

import { useLocalThread } from "@/styles/base-fabricator/hooks/use-local-thread"
import type {
  ChainRun,
  ChainToolStep,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import type { ThreadMessage } from "@/styles/base-fabricator/lib/thread-model"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import type { ChainToolViews } from "@/styles/base-fabricator/ui/chain-of-thought"
import { Thread, type ThreadNotices } from "@/styles/base-fabricator/ui/thread"

// The app's own views for two of its tools, and its own notices. The file's
// name on the first line is a link; the release stays on screen when the
// work folds. A tool with no view, or whose view throws, draws as usual.

function CheckReport({ step }: { step: ChainToolStep }) {
  const { checks } = step.output as {
    checks: { name: string; passed: boolean }[]
  }
  return (
    <ul className="flex flex-col gap-(--density-6) rounded-(--radius-surface) bg-muted p-(--density-12) text-(length:--type-sm-size)">
      {checks.map((check) => (
        <li key={check.name} className="flex items-center justify-between">
          {check.name}
          <Badge variant={check.passed ? "secondary" : "destructive"}>
            {check.passed ? "Passed" : "Failed"}
          </Badge>
        </li>
      ))}
    </ul>
  )
}

function Release({ step }: { step: ChainToolStep }) {
  const { version, notes } = step.output as { version: string; notes: string }
  return (
    <div className="flex flex-col gap-(--density-4) rounded-(--radius-surface) border border-border p-(--density-16)">
      <span className="font-medium">Version {version} is live</span>
      <span className="text-(length:--type-sm-size) text-muted-foreground">
        {notes}
      </span>
    </div>
  )
}

const TOOLS: ChainToolViews = {
  run_checks: {
    view: CheckReport,
    phrase: () => [
      "Checked ",
      { text: "checkout.tsx", href: "#checkout" },
      " in three browsers",
    ],
  },
  mcp__releases__publish: { view: Release, isPinned: true },
}

function ModelSwitch({ message }: { message: ThreadMessage }) {
  const { from, to } = (message.role === "system" ? message.data : {}) as {
    from: string
    to: string
  }
  return (
    <p className="flex items-center gap-(--density-12) text-(length:--type-sm-size) text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
      Switched from {from} to {to}
    </p>
  )
}

const NOTICES: ThreadNotices = { "model-switch": ModelSwitch }

const RUN: ChainRun = {
  status: "success",
  startedAt: 0,
  endedAt: 96_000,
  steps: [
    {
      id: "checks",
      type: "tool",
      name: "run_checks",
      kind: "custom",
      status: "success",
      output: {
        checks: [
          { name: "Chrome", passed: true },
          { name: "Safari", passed: true },
          { name: "Firefox", passed: true },
        ],
      },
    },
    {
      id: "publish",
      type: "tool",
      name: "mcp__releases__publish",
      kind: "mcp",
      server: "releases",
      status: "success",
      output: {
        version: "2.4.1",
        notes: "Fixes the total that lagged behind the cart.",
      },
    },
    {
      id: "answer",
      type: "message",
      text: "The fix is out. All three browsers pass.",
      status: "success",
    },
  ],
}

export function ThreadTools() {
  const thread = useLocalThread({
    initial: {
      messages: [
        {
          id: "s1",
          role: "system",
          kind: "model-switch",
          text: "Switched to Codex",
          data: { from: "Claude Code", to: "Codex" },
        },
        {
          id: "q1",
          role: "user",
          status: "sent",
          text: "Check the cart fix and ship it.",
        },
        { id: "a1", role: "assistant", run: RUN },
      ],
    },
    run() {
      throw new Error("This example only shows a saved conversation.")
    },
  })
  return (
    <div className="h-[36rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
      <Thread controller={thread} tools={TOOLS} notices={NOTICES} />
    </div>
  )
}
