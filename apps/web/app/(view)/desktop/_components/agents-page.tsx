"use client"

import * as React from "react"

import { useAgentChat } from "@/styles/base-fabricator/hooks/use-agent-chat"
import type { AgentUIMessage } from "@/styles/base-fabricator/lib/agent-client"
import { AgentChat } from "@/styles/base-fabricator/ui/agent-chat"
import { AppShellPageTitle } from "@/styles/base-fabricator/ui/app-shell"

import { CliCommand } from "../../app-shell/_components/cli-command"
import { getDesktopAgentRuntime } from "../_lib/desktop"

/** Where `agent-runtime-serve.ts` listens: the tab's runtime outside Electron. */
const SERVED_URL = "http://127.0.0.1:4111"
const SERVE_COMMAND =
  "bun apps/web/registry/fabricator/shared/lib/agent-runtime-serve.ts <folder>"

const SUGGESTIONS = [
  {
    label: "What's in this folder?",
    prompt: "What's in this folder? Answer in a few lines.",
  },
  {
    label: "Write a script that prints the date",
    prompt:
      "Write date.js, a Node.js script that prints today's date, then run it.",
  },
]

type SavedChat = {
  agent: string
  mode: string
  messages: AgentUIMessage[]
}

type OpenChat = {
  url: string
  /** The folder the agents work in, when the Electron demo says. */
  workspace?: string
  id: string
  saved?: SavedChat
}

/**
 * The chat the tab shows, for as long as the window is open. Switching tabs
 * remounts the page, so it loads the chat back from the runtime, which saves
 * every turn, and picks up a reply still streaming.
 */
let lastChat: { url: string; id: string; isStarted?: boolean } | undefined

async function loadChat(url: string, id: string) {
  try {
    const response = await fetch(`${url}/chat/${encodeURIComponent(id)}`)
    if (!response.ok) return undefined
    const saved = (await response.json()) as Partial<SavedChat>
    return typeof saved.agent === "string" &&
      typeof saved.mode === "string" &&
      Array.isArray(saved.messages)
      ? (saved as SavedChat)
      : undefined
  } catch {
    // The runtime stopped: the chat starts over.
    return undefined
  }
}

async function openChat(): Promise<OpenChat> {
  const runtime = await getDesktopAgentRuntime(window)
  const url = runtime?.url ?? SERVED_URL
  const workspace = runtime?.workspace
  if (lastChat?.url !== url) {
    lastChat = { url, id: crypto.randomUUID() }
  }
  const { id, isStarted } = lastChat
  // A chat with no message yet has nothing saved, and asking for it would
  // only log the runtime's 404.
  if (!isStarted) return { url, workspace, id }
  return { url, workspace, id, saved: await loadChat(url, id) }
}

/**
 * The Agents tab: a chat with the coding agents installed on this computer,
 * through the runtime the Electron demo starts in its main process.
 */
export function AgentsPage() {
  const [chat, setChat] = React.useState<OpenChat>()
  React.useEffect(() => {
    let isCurrent = true
    void openChat().then((opened) => {
      if (isCurrent) setChat(opened)
    })
    return () => {
      isCurrent = false
    }
  }, [])

  return (
    <div className="flex h-full min-h-[36rem] flex-col gap-6">
      <div className="flex flex-col gap-2">
        <AppShellPageTitle>Agents</AppShellPageTitle>
        <p className="text-muted-foreground">
          Claude Code, Codex and the other coding agents installed on this
          computer, each on the login its own CLI has.{" "}
          {chat?.workspace ? (
            <>
              They work in <code className="break-all">{chat.workspace}</code>;
              set <code>FABRICATOR_AGENT_WORKSPACE</code> to choose another
              folder.
            </>
          ) : chat ? (
            "The Electron demo runs them for this tab. Here, start the runtime in the folder they should work in:"
          ) : null}
        </p>
        {chat && !chat.workspace ? <CliCommand code={SERVE_COMMAND} /> : null}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-(--radius-surface) border border-border">
        {chat ? (
          <AgentsChat
            key={chat.id}
            url={chat.url}
            id={chat.id}
            saved={chat.saved}
          />
        ) : null}
      </div>
    </div>
  )
}

function AgentsChat({
  url,
  id,
  saved,
}: {
  url: string
  id: string
  saved?: SavedChat
}) {
  const controller = useAgentChat({
    url,
    id,
    messages: saved?.messages,
    defaultAgent: saved?.agent,
    defaultMode: saved?.mode,
    // A reply that was streaming when the tab closed carries on.
    resume: Boolean(saved),
  })
  const { isStarted } = controller
  React.useEffect(() => {
    if (isStarted && lastChat?.id === id) lastChat.isStarted = true
  }, [id, isStarted])
  return <AgentChat controller={controller} suggestions={SUGGESTIONS} />
}
