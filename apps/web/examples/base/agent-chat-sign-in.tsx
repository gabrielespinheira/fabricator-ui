"use client"

import * as React from "react"

import { useAgentChat } from "@/styles/base-fabricator/hooks/use-agent-chat"
import {
  type AgentReplayRequest,
  type AgentRuntimeInfo,
  createReplayTransport,
} from "@/styles/base-fabricator/lib/agent-client"
import { AgentChat } from "@/styles/base-fabricator/ui/agent-chat"

// Cursor's CLI here has no login, so the turn ends in an error and a notice
// that names the command to run. Fabricator UI never asks for a password or
// a token: each agent uses the login made in its own CLI.

export function AgentChatSignIn() {
  const [transport] = React.useState(() => createReplayTransport(SIGNED_OUT))
  const controller = useAgentChat({ transport, runtime: RUNTIME })
  return (
    <div className="h-[36rem] w-full max-w-2xl overflow-hidden rounded-(--radius-surface) border border-border">
      <AgentChat controller={controller} suggestions={SUGGESTIONS} />
    </div>
  )
}

const SUGGESTIONS = ["Reply with exactly five words about notes."]

const RUNTIME: AgentRuntimeInfo = {
  agents: [
    {
      id: "cursor",
      name: "Cursor",
      command: "cursor-agent",
      signIn: "cursor-agent login",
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
  defaultMode: "ask",
}

// Recorded through the agent runtime and trimmed: each request's chunks, with
// when each arrived in milliseconds.
const SIGNED_OUT: AgentReplayRequest[] = [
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
      { t: 10, chunk: { type: "start", messageMetadata: { agent: "cursor" } } },
      {
        t: 910,
        chunk: {
          type: "data-agent-notice",
          data: {
            severity: "error",
            code: "sign-in",
            message:
              "Cursor isn't signed in. Sign in once in a terminal, then try again.",
            command: "cursor-agent login",
          },
        },
      },
      {
        t: 910,
        chunk: {
          type: "error",
          errorText:
            "Error: ACP session initialization failed: Authentication required",
        },
      },
    ],
  },
]
