"use client"

import * as React from "react"

import { useAgentChat } from "@/styles/base-fabricator/hooks/use-agent-chat"
import {
  type AgentReplayRequest,
  type AgentRuntimeInfo,
  createReplayTransport,
} from "@/styles/base-fabricator/lib/agent-client"
import { AgentChat } from "@/styles/base-fabricator/ui/agent-chat"

// A Codex turn replayed through the runtime's stream. The session reports
// its slash commands (type /) and how full the context window is (the ring
// beside send), and the command Codex ran shows as a step.

export function AgentChatSession() {
  const [transport] = React.useState(() => createReplayTransport(COMMAND_TURN))
  const controller = useAgentChat({ transport, runtime: RUNTIME })
  return (
    <div className="h-[36rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
      <AgentChat controller={controller} suggestions={SUGGESTIONS} />
    </div>
  )
}

const SUGGESTIONS = [
  {
    label: "Which Node.js version is this?",
    prompt:
      "Run 'node --version' in the shell and tell me the result in one short sentence.",
  },
]

const RUNTIME: AgentRuntimeInfo = {
  agents: [
    {
      id: "codex",
      name: "Codex",
      command: "codex",
      signIn: "codex login",
      installed: true,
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
  defaultMode: "full",
}

// Recorded through the agent runtime and trimmed: each request's chunks, with
// when each arrived in milliseconds.
const COMMAND_TURN: AgentReplayRequest[] = [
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
      { t: 10, chunk: { type: "start", messageMetadata: { agent: "codex" } } },
      {
        t: 180,
        chunk: {
          type: "data-agent-session",
          data: {
            commands: [
              { name: "plan", description: "Turn plan mode on." },
              {
                name: "mcp",
                description:
                  "Show the status of the MCP servers, or reconnect them.",
                hint: "[reconnect]",
              },
              { name: "skills", description: "List available skills." },
              {
                name: "status",
                description: "Display session configuration and token usage.",
              },
              {
                name: "review",
                description:
                  "Review uncommitted changes, or review with custom instructions.",
                hint: "optional review instructions",
              },
            ],
          },
          transient: true,
        },
      },
      { t: 1080, chunk: { type: "start-step" } },
      { t: 1090, chunk: { type: "text-start", id: "text-1" } },
      {
        t: 1200,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta: "I’ll check the Node.js version.",
        },
      },
      {
        t: 2100,
        chunk: {
          type: "data-agent-session",
          data: { context: { used: 20446, size: 258400 } },
          transient: true,
        },
      },
      { t: 2100, chunk: { type: "text-end", id: "text-1" } },
      {
        t: 2110,
        chunk: {
          type: "tool-input-available",
          toolCallId: "exec-1",
          toolName: "exec_command",
          input: { command: "/bin/zsh -lc 'node --version'", cwd: "." },
          providerExecuted: true,
        },
      },
      {
        t: 2120,
        chunk: {
          type: "tool-output-available",
          toolCallId: "exec-1",
          output: undefined,
          providerExecuted: true,
        },
      },
      { t: 2130, chunk: { type: "finish-step" } },
      { t: 3030, chunk: { type: "start-step" } },
      { t: 3040, chunk: { type: "text-start", id: "text-2" } },
      {
        t: 3150,
        chunk: {
          type: "text-delta",
          id: "text-2",
          delta: "Node.js is running version `v26.15.1`.",
        },
      },
      {
        t: 3510,
        chunk: {
          type: "data-agent-session",
          data: { context: { used: 21335, size: 258400 } },
          transient: true,
        },
      },
      { t: 3510, chunk: { type: "text-end", id: "text-2" } },
      { t: 3520, chunk: { type: "finish-step" } },
      {
        t: 3530,
        chunk: {
          type: "data-agent-session",
          data: { state: "idle" },
          transient: true,
        },
      },
      {
        t: 3530,
        chunk: {
          type: "finish",
          finishReason: "stop",
          messageMetadata: {
            finishReason: "stop",
            usage: { contextUsed: 21335, contextWindow: 258400 },
          },
        },
      },
    ],
  },
]
