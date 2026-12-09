// What Tool Call reads from an agent run: a status from the SDK's tool part
// state, the tail of a long output, and one status for a group of calls.

import { toAgentStatus, type AgentStatus } from "./agent-status-model"

// AI SDK tool parts (`tool-<name>`) move through these states; the approval
// states arrive when a tool needs the person's permission.
const AI_SDK_TOOL_STATES: Readonly<Record<string, AgentStatus>> = {
  "input-streaming": "pending",
  "input-available": "running",
  "approval-requested": "pending",
  "approval-responded": "running",
  "output-available": "success",
  "output-error": "error",
  "output-denied": "cancelled",
}

/** A tool part's state (AI SDK or the shared names) as an agent status. */
function getToolCallStatus(state: string): AgentStatus {
  return AI_SDK_TOOL_STATES[state] ?? toAgentStatus(state)
}

/**
 * The last `maxLines` lines of an output, where a failure says why, and how
 * many lines were left out above them.
 */
function getToolOutputTail(output: string, maxLines?: number) {
  const lines = output.replace(/\n$/, "").split("\n")
  const totalLines = lines.length
  if (maxLines === undefined || totalLines <= maxLines) {
    return { text: lines.join("\n"), hiddenLines: 0, totalLines }
  }
  return {
    text: lines.slice(totalLines - maxLines).join("\n"),
    hiddenLines: totalLines - maxLines,
    totalLines,
  }
}

/** One status for consecutive calls: the most urgent one wins. */
function getToolCallGroupStatus(statuses: readonly AgentStatus[]): AgentStatus {
  if (statuses.some((status) => status === "running")) return "running"
  if (statuses.every((status) => status === "pending")) return "pending"
  if (statuses.some((status) => status === "pending")) return "running"
  if (statuses.some((status) => status === "error")) return "error"
  if (statuses.some((status) => status === "warning")) return "warning"
  if (statuses.every((status) => status === "cancelled")) return "cancelled"
  return "success"
}

export { getToolCallGroupStatus, getToolCallStatus, getToolOutputTail }
