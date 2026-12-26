"use client"

import * as React from "react"

import { useAgentChat } from "@/styles/base-fabricator/hooks/use-agent-chat"
import {
  type AgentReplayRequest,
  type AgentRuntimeInfo,
  createReplayTransport,
} from "@/styles/base-fabricator/lib/agent-client"
import { AgentChat } from "@/styles/base-fabricator/ui/agent-chat"
import { Switch } from "@/styles/base-fabricator/ui/switch"

// The chat asks the runtime for its agents when it mounts. While the runtime
// is down the composer says so; Retry asks again. Turn the runtime on, then
// Retry: the agents it found fill the settings, and one that isn't installed
// can't be picked.

export function AgentChatRuntime() {
  const id = React.useId()
  const [isRunning, setRunning] = React.useState(false)
  const running = React.useRef(isRunning)
  running.current = isRunning
  // Stands in for the network: `GET /agents` answers only while running.
  const [fetch] = React.useState(
    () =>
      (async () => {
        if (!running.current) throw new TypeError("Failed to fetch")
        return new Response(JSON.stringify(RUNTIME), {
          headers: { "content-type": "application/json" },
        })
      }) as typeof globalThis.fetch
  )
  const [transport] = React.useState(() => createReplayTransport(GROK_TURN))
  const controller = useAgentChat({
    transport,
    fetch,
    defaultAgent: "grok-build",
  })
  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-(--density-gap-16)">
      <label
        className="flex items-center gap-(--density-gap-8) type-sm"
        htmlFor={`${id}-running`}
      >
        <Switch
          id={`${id}-running`}
          size="sm"
          checked={isRunning}
          onCheckedChange={setRunning}
        />
        Runtime running
      </label>
      <div className="h-[36rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
        <AgentChat controller={controller} suggestions={SUGGESTIONS} />
      </div>
    </div>
  )
}

const SUGGESTIONS = ["Reply with exactly five words about notes."]

const RUNTIME: AgentRuntimeInfo = {
  agents: [
    {
      id: "claude-code",
      name: "Claude Code",
      command: "claude",
      signIn: "claude",
      installed: true,
    },
    {
      id: "codex",
      name: "Codex",
      command: "codex",
      signIn: "codex login",
      installed: true,
    },
    {
      id: "grok-build",
      name: "Grok Build",
      command: "grok",
      signIn: "grok login",
      installed: true,
    },
    {
      id: "antigravity",
      name: "Antigravity",
      command: "agy",
      signIn: "agy",
      installed: false,
    },
  ],
  modes: [
    { id: "ask", name: "Ask first", description: "Asks before every change" },
    {
      id: "edit",
      name: "Auto-edit",
      description: "Edits files, asks for commands",
    },
    {
      id: "full",
      name: "Full access",
      description: "Runs anything without asking",
    },
  ],
  defaultMode: "ask",
}

// Recorded through the agent runtime and trimmed: each request's chunks, with
// when each arrived in milliseconds. Grok Build streams its reasoning before
// the answer.
const GROK_TURN: AgentReplayRequest[] = [
  {
    chunks: [
      {
        t: 0,
        chunk: {
          type: "data-agent-session",
          data: { state: "running" },
          transient: true,
        },
      },
      {
        t: 10,
        chunk: { type: "start", messageMetadata: { agent: "grok-build" } },
      },
      { t: 910, chunk: { type: "start-step" } },
      { t: 920, chunk: { type: "reasoning-start", id: "reasoning-1" } },
      {
        t: 1030,
        chunk: {
          type: "reasoning-delta",
          id: "reasoning-1",
          delta: "The user wants me to reply with exactly five words about",
        },
      },
      {
        t: 1140,
        chunk: {
          type: "reasoning-delta",
          id: "reasoning-1",
          delta:
            " notes. This is a simple request - I should reply with exactly",
        },
      },
      {
        t: 1270,
        chunk: {
          type: "reasoning-delta",
          id: "reasoning-1",
          delta: " five words about notes.\n",
        },
      },
      { t: 1860, chunk: { type: "reasoning-end", id: "reasoning-1" } },
      { t: 1870, chunk: { type: "text-start", id: "text-1" } },
      {
        t: 1980,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta: "Notes hold ideas for later.",
        },
      },
      { t: 2210, chunk: { type: "text-end", id: "text-1" } },
      { t: 2220, chunk: { type: "finish-step" } },
      {
        t: 2230,
        chunk: {
          type: "data-agent-session",
          data: { state: "idle" },
          transient: true,
        },
      },
      {
        t: 2230,
        chunk: {
          type: "finish",
          finishReason: "stop",
          messageMetadata: { finishReason: "stop" },
        },
      },
    ],
  },
]
