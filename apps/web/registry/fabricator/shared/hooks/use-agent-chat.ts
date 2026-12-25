"use client"

import * as React from "react"
import { useChat, type UseChatHelpers } from "@ai-sdk/react"
import {
  type ChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from "ai"

import { useAiSdkThread } from "@/registry/bases/__base__/hooks/use-ai-sdk-thread"
import {
  AGENT_RUNTIME_URL,
  type AgentRuntimeInfo,
  type AgentUIMessage,
  createAgentTransport,
  readAgentRuntime,
} from "@/registry/bases/__base__/lib/agent-client"
import {
  type AgentSessionData,
  mergeAgentSession,
} from "@/registry/bases/__base__/lib/agent-ui-message"
import type {
  AiSdkChat,
  AiSdkThreadOptions,
} from "@/registry/bases/__base__/lib/thread-ai-sdk"
import type { ThreadController } from "@/registry/bases/__base__/lib/thread-model"

type UseAgentChatOptions = AiSdkThreadOptions & {
  /** The runtime's address: `http://127.0.0.1:4111` by default. */
  url?: string
  /** The chat's id; a new one each time by default. */
  id?: string
  /**
   * The agent a new chat starts with: `claude-code`, `codex`, … The runtime's
   * first installed agent by default.
   */
  defaultAgent?: string
  /** The mode a new chat starts with: `ask`, `edit` or `full`. */
  defaultMode?: string
  /** Messages a saved chat starts with. */
  messages?: AgentUIMessage[]
  /**
   * Another transport, such as `createReplayTransport` for a preview. Read
   * once, when the chat mounts.
   */
  transport?: ChatTransport<AgentUIMessage>
  /**
   * What the runtime offers, when it's known ahead. Nothing asks the runtime
   * then: a preview passes it with a replay transport.
   */
  runtime?: AgentRuntimeInfo
  /**
   * The `fetch` the runtime's transport uses: `expo/fetch` on a React Native
   * app that keeps React Native's own, which can't stream.
   */
  fetch?: typeof globalThis.fetch
  /** Reconnects to a turn still running after a reload. */
  resume?: boolean
}

type AgentRuntimeState =
  | { status: "loading" }
  | { status: "offline" }
  | ({ status: "ready" } & AgentRuntimeInfo)

type AgentRuntime = AgentRuntimeState & {
  /** Asks the runtime again: after starting it, or installing an agent. */
  refresh: () => void
}

type AgentChatController = {
  /** For `<Thread controller={thread} />`. */
  thread: ThreadController
  /** What the running session reports: state, mode, model, commands, context. */
  session: AgentSessionData
  /** `useChat`'s own helpers, for anything the thread doesn't cover. */
  chat: UseChatHelpers<AgentUIMessage>
  /** Whether the runtime is running, and the agents and modes it offers. */
  runtime: AgentRuntime
  /** The agent the chat runs. */
  agent: string | undefined
  /** How far the agent may go without asking. */
  mode: string | undefined
  setAgent: (agent: string) => void
  setMode: (mode: string) => void
  /**
   * The chat has messages. The runtime starts the agent's session with the
   * agent and mode, so they're chosen before the first message.
   */
  isStarted: boolean
}

/**
 * A chat with a coding agent through the agent runtime: `useChat` with the
 * runtime's transport, approvals that send themselves once answered, the
 * agent and mode the chat runs, the session's live state and the Thread
 * controller.
 *
 * ```tsx
 * const controller = useAgentChat()
 * return <AgentChat controller={controller} />
 * ```
 */
function useAgentChat({
  url = AGENT_RUNTIME_URL,
  id,
  defaultAgent,
  defaultMode,
  messages,
  transport,
  runtime: knownRuntime,
  fetch,
  resume = false,
  ...threadOptions
}: UseAgentChatOptions = {}): AgentChatController {
  const runtime = useAgentRuntime(url, { fetch, info: knownRuntime })
  const [chosenAgent, setAgent] = React.useState(defaultAgent)
  const [chosenMode, setMode] = React.useState(defaultMode)
  const [session, setSession] = React.useState<AgentSessionData>({})
  const info = runtime.status === "ready" ? runtime : undefined
  const agent =
    chosenAgent ??
    (info?.agents.find((entry) => entry.installed) ?? info?.agents[0])?.id
  const mode = chosenMode ?? info?.defaultMode

  // The transport reads the latest agent and mode on each turn.
  const settings = React.useRef({ agent, mode })
  settings.current = { agent, mode }
  const [chatTransport] = React.useState(
    () =>
      transport ??
      createAgentTransport({
        url,
        fetch,
        getSettings: () => settings.current,
      })
  )
  const chat = useChat<AgentUIMessage>({
    ...(id ? { id } : {}),
    ...(messages ? { messages } : {}),
    transport: chatTransport,
    resume,
    // An answered approval continues the turn on its own.
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
    onData: (part) => {
      if (part.type === "data-agent-session") {
        setSession((current) => mergeAgentSession(current, part.data))
      }
    },
  })
  const thread = useAiSdkThread(chat as unknown as AiSdkChat, threadOptions)
  return {
    thread,
    session,
    chat,
    runtime,
    agent,
    mode,
    setAgent,
    setMode,
    isStarted: chat.messages.length > 0,
  }
}

/**
 * Whether the runtime at `url` is running, and the agents and modes it
 * offers. Asks again when `url` changes or `refresh` is called. With `info`
 * it asks nothing and reports that.
 */
function useAgentRuntime(
  url = AGENT_RUNTIME_URL,
  {
    fetch,
    info,
  }: {
    fetch?: typeof globalThis.fetch
    info?: AgentRuntimeInfo
  } = {}
): AgentRuntime {
  const [state, setState] = React.useState<AgentRuntimeState>(
    info ? { status: "ready", ...info } : { status: "loading" }
  )
  const [attempt, setAttempt] = React.useState(0)
  const isKnown = info !== undefined
  React.useEffect(() => {
    if (isKnown) return
    let isCurrent = true
    setState({ status: "loading" })
    void readAgentRuntime(url, fetch).then((found) => {
      if (!isCurrent) return
      setState(found ? { status: "ready", ...found } : { status: "offline" })
    })
    return () => {
      isCurrent = false
    }
  }, [url, fetch, attempt, isKnown])
  const refresh = React.useCallback(() => setAttempt((count) => count + 1), [])
  return React.useMemo(() => ({ ...state, refresh }), [state, refresh])
}

export {
  useAgentChat,
  useAgentRuntime,
  type AgentChatController,
  type AgentRuntime,
  type AgentRuntimeState,
  type UseAgentChatOptions,
}
