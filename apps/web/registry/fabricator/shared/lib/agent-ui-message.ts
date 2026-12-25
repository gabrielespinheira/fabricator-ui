// What an agent runtime streams on top of the AI SDK's UI message: metadata
// about the turn and three data parts. A runtime writes them (`agent-stream`),
// `fromAiSdkMessage` reads them into chain steps, and `useAgentChat` keeps the
// session part. Types only, so neither package takes a dependency; with `ai`
// installed the message is `UIMessage<AgentMetadata, AgentDataParts>`.

/** Tokens a turn spent, and how full the agent's context window is. */
type AgentUsage = {
  inputTokens?: number
  outputTokens?: number
  reasoningTokens?: number
  cachedInputTokens?: number
  totalTokens?: number
  /** Tokens in the context window after the turn. */
  contextUsed?: number
  /** The context window's size. */
  contextWindow?: number
}

/** The assistant message's metadata, written at the turn's start and end. */
type AgentMetadata = {
  /** The agent's id in the runtime: `claude-code`, `codex`, … */
  agent?: string
  model?: string
  mode?: string
  usage?: AgentUsage
  /**
   * The AI SDK's finish reason, `stop`, `tool-calls`, `length`, …, or `abort`
   * for a turn that was stopped.
   */
  finishReason?: string
  /** Epoch milliseconds. */
  startedAt?: number
  endedAt?: number
}

type AgentPlanEntryStatus = "pending" | "in_progress" | "completed"

type AgentPlanEntry = {
  content: string
  status: AgentPlanEntryStatus
  priority?: "high" | "medium" | "low"
}

/** `data-agent-plan`: the agent's plan, replaced whole on each update. */
type AgentPlanData = { entries: readonly AgentPlanEntry[] }

/**
 * `data-agent-notice`: something about the run rather than the answer.
 * `code` names the case (`sign-in`, `rate-limit`, `not-installed`, …) and
 * `command` is what the person runs to fix it.
 */
type AgentNoticeData = {
  severity: "info" | "warning" | "error"
  message: string
  code?: string
  command?: string
  /** Epoch milliseconds, when retrying makes sense again. */
  retryAt?: number
}

type AgentOption = { id: string; name: string; description?: string }

type AgentCommand = { name: string; description?: string; hint?: string }

/**
 * `data-agent-session`, sent transient (not saved in the message): the live
 * session's state and what it offers. Each part carries only what changed.
 */
type AgentSessionData = {
  state?: "idle" | "running" | "awaiting"
  title?: string
  mode?: string
  modes?: readonly AgentOption[]
  model?: string
  models?: readonly AgentOption[]
  /** The agent's slash commands. */
  commands?: readonly AgentCommand[]
  /** Tokens in the context window, and its size. */
  context?: { used: number; size: number }
}

/** The data parts, keyed the way the AI SDK's `UIMessage` takes them. */
type AgentDataParts = {
  "agent-plan": AgentPlanData
  "agent-notice": AgentNoticeData
  "agent-session": AgentSessionData
}

/** Merges a session part into what the session already knew. */
function mergeAgentSession(
  current: AgentSessionData,
  update: AgentSessionData
): AgentSessionData {
  return { ...current, ...update }
}

export {
  mergeAgentSession,
  type AgentCommand,
  type AgentDataParts,
  type AgentMetadata,
  type AgentNoticeData,
  type AgentOption,
  type AgentPlanData,
  type AgentPlanEntry,
  type AgentPlanEntryStatus,
  type AgentSessionData,
  type AgentUsage,
}
