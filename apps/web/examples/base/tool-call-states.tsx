"use client"

import * as React from "react"

import { ToolCall, ToolCallOutput } from "@/styles/base-fabricator/ui/tool-call"

const BUILD_LOG = [
  "$ bun run build",
  "vite v7.1.4 building for production...",
  "transforming (412) src/chat/tool-call.tsx",
  "src/chat/tool-call.tsx:42:7",
  "error TS2322: Type 'string' is not assignable to type 'ToolCallStatus'.",
  "",
  "  40 |   const status = part.state",
  "  41 |   return (",
  "> 42 |     <ToolCall status={status}",
  "     |       ^",
  "Found 1 error.",
].join("\n")

export function ToolCallStates() {
  const [startedAt] = React.useState(() => Date.now() - 4200)
  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-4)">
      <ToolCall
        status="pending"
        kind="search"
        title="Waiting to search"
        tool="grep"
      />
      <ToolCall
        kind="terminal"
        status="running"
        title="Installing dependencies"
        tool="bun install"
        progress="412 of 1,280 packages"
        startedAt={startedAt}
        onStop={() => {}}
      />
      <ToolCall
        kind="terminal"
        status="success"
        title="Ran accessibility tests"
        tool="bun test"
        startedAt={0}
        endedAt={6100}
      />
      <ToolCall
        kind="terminal"
        status="error"
        title="Build failed"
        tool="bun run build"
        result="Exit 1"
        startedAt={0}
        endedAt={9400}
        onRetry={() => {}}
      >
        <ToolCallOutput output={BUILD_LOG} maxLines={6} />
      </ToolCall>
      <ToolCall
        kind="terminal"
        status="cancelled"
        title="Watching for changes"
        tool="bun run dev"
        startedAt={0}
        endedAt={130_000}
      />
      <ToolCall
        kind="terminal"
        status="cancelled"
        approval="denied"
        title="Delete the build cache"
        tool="rm -rf .cache"
      />
    </div>
  )
}
