// What Reasoning says about one block of a model's thinking: "Thinking" or the
// latest summary's title while it streams, "Thought for 8s" once it settles,
// and one quiet sentence when the provider keeps the thinking to itself.

import { type AgentStatus, formatAgentDuration } from "./agent-status-model"

/**
 * How much of the thinking the provider shows: all of it, summaries of it
 * (OpenAI, Codex, Gemini's thought summaries), or nothing (Claude's
 * `redacted_thinking`, OpenAI and Grok's `encrypted_content`).
 */
type ReasoningVisibility = "full" | "summary" | "hidden"

const REASONING_HIDDEN_TEXT = "Reasoning hidden by the provider"

/** The same after "Thought for 8s", where the line already says what it is. */
const REASONING_HIDDEN_NOTE = "Hidden by the provider"

const SECOND = 1000

/**
 * The title of the newest summary section, from the `**Title**` line Codex
 * and OpenAI summaries open each section with. Nothing when no line is only
 * a bold title, so prose with bold words in it never becomes a title.
 */
function getReasoningSummaryTitle(text: string | undefined) {
  if (!text) return undefined
  let title: string | undefined
  for (const match of text.matchAll(/^[ \t]*\*\*([^*\n]+?)\*\*[ \t]*$/gm)) {
    title = match[1]?.trim() || title
  }
  return title
}

/** The thinking's length: stored milliseconds win over the two times. */
function getReasoningDuration({
  startedAt,
  endedAt,
  duration,
}: {
  startedAt?: number
  endedAt?: number
  duration?: number
}) {
  if (duration !== undefined) return Math.max(0, duration)
  if (startedAt === undefined || endedAt === undefined) return undefined
  return Math.max(0, endedAt - startedAt)
}

/**
 * The line's words. Live: the newest summary title, or "Thinking". Settled:
 * "Thought for 8s" in whole seconds (a moment's thinking reads 1s), "Thought"
 * when no time was kept, or the hidden sentence when the provider hid it
 * and no time was kept either.
 */
function getReasoningLabel({
  status,
  visibility = "full",
  startedAt,
  endedAt,
  duration,
  summaryTitle,
}: {
  status: AgentStatus
  visibility?: ReasoningVisibility
  startedAt?: number
  endedAt?: number
  duration?: number
  summaryTitle?: string
}) {
  if (status === "running" || status === "pending") {
    return summaryTitle ?? "Thinking"
  }
  if (status === "error") return "Thinking stopped"
  if (status === "cancelled") return "Stopped thinking"
  const elapsed = getReasoningDuration({ startedAt, endedAt, duration })
  if (elapsed === undefined) {
    return visibility === "hidden" ? REASONING_HIDDEN_TEXT : "Thought"
  }
  // Whole seconds below a minute: "Thought for 1.2s" reads as a benchmark.
  const rounded =
    elapsed < 60 * SECOND
      ? Math.max(1, Math.round(elapsed / SECOND)) * SECOND
      : elapsed
  return `Thought for ${formatAgentDuration(rounded)}`
}

/**
 * Whether the block has a body to open: text to read. Hidden thinking with
 * no text has none, so its line has no chevron.
 */
function hasReasoningBody(text: string | undefined) {
  return Boolean(text?.trim())
}

export {
  getReasoningDuration,
  getReasoningLabel,
  getReasoningSummaryTitle,
  hasReasoningBody,
  REASONING_HIDDEN_NOTE,
  REASONING_HIDDEN_TEXT,
  type ReasoningVisibility,
}
