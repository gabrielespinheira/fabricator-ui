// The Codex SDK as a chain. `thread.runStreamed()` yields `ThreadEvent`s
// (and `codex exec --json` prints the same, one per line); `applyCodexEvent`
// folds each one into the run. Items arrive whole on every event, so each
// event replaces its step. Codex runs without asking, so there are no
// approvals here; for approvals, run Codex over ACP (`codex-acp`) and use
// that adapter. Events are read structurally: nothing here imports the SDK,
// and an item this file doesn't know is ignored.

import type { AgentStatus } from "./agent-status-model"
import {
  applyChainEvent,
  type ChainRun,
  type ChainStepInput,
  type ChainUsage,
  inferToolKind,
} from "./chain-of-thought-model"
import type { ToolCallKind } from "./tool-call-model"
import { toToolContent } from "./tool-content-model"

/** A `ThreadEvent`, read structurally. */
type CodexEvent = { type: string } & Record<string, unknown>

type CodexOptions = {
  /** Your tool names as kinds, where the name doesn't say. */
  kinds?: Readonly<Record<string, ToolCallKind>>
}

const asString = (value: unknown) =>
  typeof value === "string" ? value : undefined
const asNumber = (value: unknown) =>
  typeof value === "number" ? value : undefined
const asArray = (value: unknown): readonly unknown[] =>
  Array.isArray(value) ? value : []
const asRecord = (value: unknown) =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined

// Codex's item statuses. A started item without one is running.
const STATUSES: Readonly<Record<string, AgentStatus>> = {
  in_progress: "running",
  completed: "success",
  failed: "error",
  interrupted: "cancelled",
}

function getStatus(
  item: Record<string, unknown>,
  settled: boolean
): AgentStatus {
  const status = asString(item.status)
  if (status && STATUSES[status]) return STATUSES[status]
  return settled ? "success" : "running"
}

/** An MCP result's text, or its structured content. */
function getMcpOutput(result: unknown) {
  const record = asRecord(result)
  if (!record) return undefined
  const texts = asArray(record.content)
    .map(asRecord)
    .filter((block) => block?.type === "text")
    .map((block) => asString(block!.text) ?? "")
  if (texts.length > 0) return texts.join("\n")
  return record.structured_content ?? undefined
}

function toStep(
  item: Record<string, unknown>,
  settled: boolean,
  options: CodexOptions
): ChainStepInput | undefined {
  const id = asString(item.id)
  if (!id) return undefined
  const status = getStatus(item, settled)
  switch (item.type) {
    case "agent_message": {
      const phase = asString(item.phase)
      return {
        id,
        type: "message",
        text: asString(item.text) ?? "",
        status,
        ...(phase === "commentary"
          ? { phase: "commentary" }
          : phase
            ? { phase: "answer" }
            : {}),
      }
    }
    case "reasoning":
      // Codex shows reasoning summaries, never the raw chain.
      return {
        id,
        type: "reasoning",
        text: asString(item.text) ?? "",
        visibility: "summary",
        status,
      }
    case "command_execution": {
      const exitCode = asNumber(item.exit_code)
      const failed =
        status === "error" || (exitCode !== undefined && exitCode !== 0)
      return {
        id,
        type: "tool",
        name: "shell",
        kind: "terminal",
        input: { command: asString(item.command) ?? "" },
        output: asString(item.aggregated_output) ?? "",
        status: failed && settled ? "error" : status,
        ...(settled && exitCode !== undefined ? { exitCode } : {}),
        ...(failed && settled && exitCode !== undefined
          ? { error: `Exited with code ${exitCode}` }
          : {}),
      }
    }
    case "file_change": {
      const paths = asArray(item.changes)
        .map((change) => asString(asRecord(change)?.path))
        .filter((path): path is string => path !== undefined)
      return {
        id,
        type: "tool",
        name: "apply_patch",
        kind: "edit",
        input: { changes: item.changes },
        locations: paths,
        diffs: paths.map((path) => ({ path })),
        status,
      }
    }
    case "mcp_tool_call": {
      const server = asString(item.server)
      const tool = asString(item.tool) ?? "tool"
      const error = asString(asRecord(item.error)?.message)
      const output = getMcpOutput(item.result)
      const result = asRecord(item.result)
      const content = toToolContent(result?.content)
      const data = result?.structured_content
      return {
        id,
        type: "tool",
        name: server ? `mcp__${server}__${tool}` : tool,
        kind: "mcp",
        input: item.arguments,
        status,
        ...(server ? { server } : {}),
        ...(output !== undefined ? { output } : {}),
        ...(content ? { content } : {}),
        ...(data != null ? { data } : {}),
        ...(error ? { error } : {}),
      }
    }
    case "tool_call": {
      const name = asString(item.tool) ?? "tool"
      return {
        id,
        type: "tool",
        name,
        kind: options.kinds?.[name] ?? inferToolKind(name),
        status,
      }
    }
    case "collab_tool_call": {
      const name = asString(item.tool) ?? "agent"
      const prompt = asString(item.prompt)
      return {
        id,
        type: "tool",
        name,
        kind: "agent",
        status,
        input: {
          ...(prompt ? { prompt } : {}),
          agents: item.receiver_thread_ids,
        },
        ...(item.agents_states ? { output: item.agents_states } : {}),
      }
    }
    case "web_search": {
      const query = asString(item.query)
      return {
        id,
        type: "tool",
        name: "web_search",
        kind: "web",
        input: { query },
        providerExecuted: true,
        status,
      }
    }
    case "todo_list":
      // One plan per turn, replaced as its steps change.
      return {
        id: "plan",
        type: "plan",
        status: "success",
        entries: asArray(item.items).map((entry) => {
          const record = asRecord(entry) ?? {}
          return {
            content: asString(record.text) ?? "",
            status: record.completed === true ? "completed" : "pending",
          }
        }),
      }
    case "error": {
      const message = asString(item.message)
      if (!message) return undefined
      return {
        id,
        type: "notice",
        severity: item.severity === "warning" ? "warning" : "error",
        message,
        status: "success",
      }
    }
    default:
      // function_call_output, hook_prompt, sub_agent_activity and newer items.
      return undefined
  }
}

function readUsage(usage: unknown): ChainUsage | undefined {
  const record = asRecord(usage)
  if (!record) return undefined
  const input = asNumber(record.input_tokens)
  const output = asNumber(record.output_tokens)
  const cached = asNumber(record.cached_input_tokens)
  const reasoning = asNumber(record.reasoning_output_tokens)
  return {
    ...(input !== undefined ? { inputTokens: input } : {}),
    ...(output !== undefined ? { outputTokens: output } : {}),
    ...(cached !== undefined ? { cachedInputTokens: cached } : {}),
    ...(reasoning !== undefined ? { reasoningTokens: reasoning } : {}),
    ...(input !== undefined && output !== undefined
      ? { totalTokens: input + output }
      : {}),
  }
}

/** Folds one `ThreadEvent` into the run. */
function applyCodexEvent(
  run: ChainRun,
  event: CodexEvent,
  now: number,
  options: CodexOptions = {}
): ChainRun {
  switch (event.type) {
    case "turn.started":
      return applyChainEvent(run, { type: "run-start" }, now)
    case "item.started":
    case "item.updated":
    case "item.completed": {
      const item = asRecord(event.item)
      if (!item) return run
      const step = toStep(item, event.type === "item.completed", options)
      // The reducer treats a start for a known id as its update.
      return step
        ? applyChainEvent(run, { type: "step-start", step }, now)
        : run
    }
    case "turn.completed": {
      const usage = readUsage(event.usage)
      return applyChainEvent(
        run,
        { type: "run-end", status: "success", ...(usage ? { usage } : {}) },
        now
      )
    }
    case "turn.failed":
    case "error": {
      const message =
        asString(asRecord(event.error)?.message) ??
        asString(event.message) ??
        "Codex stopped with an error"
      return applyChainEvent(
        run,
        { type: "run-error", error: { message } },
        now
      )
    }
    default:
      // thread.started and newer events.
      return run
  }
}

export { applyCodexEvent, type CodexEvent, type CodexOptions }
