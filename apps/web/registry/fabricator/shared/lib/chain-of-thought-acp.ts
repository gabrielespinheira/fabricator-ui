// The Agent Client Protocol as a chain. ACP agents (Claude through
// `claude-agent-acp`, Codex through `codex-acp`, `gemini --acp`, Grok Build,
// Copilot CLI, Cursor, OpenCode, Goose and others) stream `session/update`
// notifications; `applyAcpUpdate` folds each one into the run. ACP has no
// sub-agent nesting yet, so an agent's sub-agent calls arrive as flat tools. Permission
// requests arrive as their own call (`applyAcpPermission`), and the prompt's
// response ends the turn (`applyAcpStopReason`). Shapes are read
// structurally, so nothing here imports an ACP SDK, and an update this file
// doesn't know is ignored.

import type { AgentStatus } from "./agent-status-model"
import {
  applyChainEvent,
  type ChainDiff,
  type ChainEvent,
  type ChainRun,
  type ChainToolStep,
  findStep,
} from "./chain-of-thought-model"
import type { CitationSource } from "./citation-model"
import type { TodoItem } from "./todo-list-model"
import type { ToolCallKind } from "./tool-call-model"
import { getExitCode, toToolContent } from "./tool-content-model"

/** A `session/update` notification's `update`. */
type AcpUpdate = { sessionUpdate: string } & Record<string, unknown>

/** A `session/request_permission` request's params. */
type AcpPermissionRequest = {
  toolCall: { toolCallId: string } & Record<string, unknown>
  options: readonly {
    optionId: string
    name: string
    kind: "allow_once" | "allow_always" | "reject_once" | "reject_always"
  }[]
}

type AcpStopReason =
  "end_turn" | "max_tokens" | "max_turn_requests" | "refusal" | "cancelled"

type AcpOptions = {
  /** Your tool titles or names as kinds, where ACP's kind doesn't say. */
  kinds?: Readonly<Record<string, ToolCallKind>>
}

// ACP's tool kinds in Tool Call's words. `think` is reasoning by a tool;
// `delete` and `move` change files, like an edit.
const ACP_KINDS: Readonly<Record<string, ToolCallKind>> = {
  read: "read",
  edit: "edit",
  delete: "edit",
  move: "edit",
  search: "search",
  execute: "terminal",
  think: "thinking",
  fetch: "request",
  switch_mode: "custom",
  other: "custom",
}

const ACP_STATUSES: Readonly<Record<string, AgentStatus>> = {
  pending: "pending",
  in_progress: "running",
  completed: "success",
  failed: "error",
}

const asString = (value: unknown) =>
  typeof value === "string" ? value : undefined
const asArray = (value: unknown): readonly unknown[] =>
  Array.isArray(value) ? value : []
const asRecord = (value: unknown) =>
  value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : undefined

/** A content block's text, or nothing for images, audio and links. */
function getBlockText(block: unknown) {
  const record = asRecord(block)
  if (record?.type === "text") return asString(record.text)
  return undefined
}

/** The step that text arrives into: the open one of its type at the end. */
function getOpenTextStep(
  run: ChainRun,
  type: "reasoning" | "message",
  messageId: string | undefined
) {
  const last = run.steps.at(-1)
  if (!last || last.type !== type) return undefined
  if (messageId !== undefined && !last.id.endsWith(`:${messageId}`))
    return undefined
  return last
}

/** Text streams until something else arrives: then it has ended. */
function endOpenText(run: ChainRun, now: number) {
  return run.steps.reduce(
    (next, step) =>
      (step.type === "reasoning" || step.type === "message") &&
      step.status === "running"
        ? applyChainEvent(next, { type: "step-end", id: step.id }, now)
        : next,
    run
  )
}

function appendText(
  run: ChainRun,
  type: "reasoning" | "message",
  update: AcpUpdate,
  now: number
): ChainRun {
  const content = update.content
  const text = getBlockText(content)
  const messageId = asString(update.messageId)
  const block = asRecord(content)
  // Images in a message are media; links are sources.
  if (text === undefined) {
    if (block?.type === "image") {
      const data = asString(block.data)
      const mimeType = asString(block.mimeType) ?? "image/png"
      const url =
        asString(block.uri) ??
        (data ? `data:${mimeType};base64,${data}` : undefined)
      if (!url) return run
      return applyChainEvent(
        run,
        {
          type: "step-start",
          step: {
            id: `media-${run.steps.length}`,
            type: "media",
            mediaType: mimeType,
            url,
            status: "success",
          },
        },
        now
      )
    }
    if (block?.type === "resource_link") return addSource(run, block, now)
    return run
  }
  const open = getOpenTextStep(run, type, messageId)
  if (open)
    return applyChainEvent(run, { type: "step-delta", id: open.id, text }, now)
  // A new block of text: whatever text came before it has ended.
  const next = endOpenText(run, now)
  const id = `${type}-${next.steps.length}${messageId ? `:${messageId}` : ""}`
  const step =
    type === "reasoning"
      ? ({ id, type, text, visibility: "full" } as const)
      : ({ id, type, text } as const)
  return applyChainEvent(next, { type: "step-start", step }, now)
}

function addSource(
  run: ChainRun,
  block: Record<string, unknown>,
  now: number
): ChainRun {
  const uri = asString(block.uri)
  if (!uri) return run
  const source: CitationSource = {
    id: uri,
    title: asString(block.title) ?? asString(block.name) ?? uri,
    url: uri,
    ...(asString(block.description)
      ? { snippet: asString(block.description) }
      : {}),
  }
  const last = run.steps.at(-1)
  if (last?.type === "sources") {
    return applyChainEvent(
      run,
      {
        type: "step-update",
        id: last.id,
        patch: { sources: [...last.sources, source] },
      },
      now
    )
  }
  return applyChainEvent(
    run,
    {
      type: "step-start",
      step: {
        id: `sources-${run.steps.length}`,
        type: "sources",
        sources: [source],
        status: "success",
      },
    },
    now
  )
}

/** A tool call's content: its text output and its diffs. */
function readToolContent(content: unknown) {
  const diffs: ChainDiff[] = []
  const texts: string[] = []
  const blocks: unknown[] = []
  for (const item of asArray(content)) {
    const record = asRecord(item)
    if (!record) continue
    if (record.type === "diff") {
      const path = asString(record.path)
      if (path) {
        diffs.push({
          path,
          ...(asString(record.oldText) !== undefined
            ? { oldText: asString(record.oldText) }
            : {}),
          ...(asString(record.newText) !== undefined
            ? { newText: asString(record.newText) }
            : {}),
        })
      }
    } else if (record.type === "content") {
      blocks.push(record.content)
      const text = getBlockText(record.content)
      if (text !== undefined) texts.push(text)
    }
  }
  return {
    diffs,
    text: texts.length > 0 ? texts.join("\n") : undefined,
    blocks: toToolContent(blocks),
  }
}

function readToolFields(update: Record<string, unknown>, options: AcpOptions) {
  const title = asString(update.title)
  const kind =
    (title ? options.kinds?.[title] : undefined) ??
    (asString(update.kind) ? ACP_KINDS[asString(update.kind)!] : undefined)
  const status = asString(update.status)
    ? ACP_STATUSES[asString(update.status)!]
    : undefined
  const { diffs, text, blocks } = readToolContent(update.content)
  // Agents that run the command themselves report its end beside the update.
  const exitCode =
    getExitCode(update.rawOutput) ??
    getExitCode(asRecord(update._meta)?.terminal_exit)
  const plan = asString(asRecord(update.rawInput)?.plan)
  const locations = asArray(update.locations)
    .map((location) => asString(asRecord(location)?.path))
    .filter((path): path is string => path !== undefined)
  const patch: Partial<ChainToolStep> = {}
  if (title) patch.phrase = title
  if (kind) patch.kind = kind
  if (status) patch.status = status
  if (update.rawInput !== undefined) patch.input = update.rawInput
  if (text !== undefined) patch.output = text
  else if (update.rawOutput !== undefined) patch.output = update.rawOutput
  if (blocks) patch.content = blocks
  if (exitCode !== undefined) patch.exitCode = exitCode
  if (plan && update.kind === "switch_mode") patch.request = { plan }
  if (diffs.length > 0) patch.diffs = diffs
  if (locations.length > 0) patch.locations = locations
  if (status === "error" && text !== undefined) patch.error = text
  return patch
}

function toPlanEntries(entries: unknown): TodoItem[] {
  return asArray(entries).map((entry, index) => {
    const record = asRecord(entry) ?? {}
    const status = asString(record.status)
    return {
      id: asString(record.id) ?? `entry-${index}`,
      content: asString(record.content) ?? "",
      status:
        status === "completed"
          ? "completed"
          : status === "in_progress"
            ? "in_progress"
            : "pending",
    }
  })
}

/** Folds one `session/update` into the run. */
function applyAcpUpdate(
  run: ChainRun,
  update: AcpUpdate,
  now: number,
  options: AcpOptions = {}
): ChainRun {
  switch (update.sessionUpdate) {
    case "agent_thought_chunk":
      return appendText(run, "reasoning", update, now)
    case "agent_message_chunk":
      return appendText(run, "message", update, now)
    case "tool_call": {
      const id = asString(update.toolCallId)
      if (!id) return run
      const next = endOpenText(run, now)
      const fields = readToolFields(update, options)
      const step: ChainToolStep = {
        id,
        type: "tool",
        name: asString(update.title) ?? "tool",
        kind: "custom",
        status: "pending",
        ...fields,
      }
      return applyChainEvent(next, { type: "step-start", step }, now)
    }
    case "tool_call_update": {
      const id = asString(update.toolCallId)
      if (!id) return run
      // An update may arrive before its call (out of order): start it then.
      if (!findStep(run.steps, id)) {
        return applyAcpUpdate(
          run,
          { ...update, sessionUpdate: "tool_call" },
          now,
          options
        )
      }
      const patch = readToolFields(update, options)
      // An approval answered resolves when the call moves on.
      const current = findStep(run.steps, id) as ChainToolStep
      if (
        current.approval === "requested" &&
        patch.status &&
        patch.status !== "pending"
      ) {
        patch.approval = patch.status === "error" ? "denied" : "approved"
      }
      return applyChainEvent(run, { type: "step-update", id, patch }, now)
    }
    case "plan":
      // Each plan update is the whole plan, so it replaces the last one.
      return applyChainEvent(
        endOpenText(run, now),
        {
          type: "step-start",
          step: {
            id: "plan",
            type: "plan",
            entries: toPlanEntries(update.entries),
            status: "success",
          },
        },
        now
      )
    // Unstable in ACP: the context meter.
    case "usage_update": {
      const used = typeof update.used === "number" ? update.used : undefined
      const size = typeof update.size === "number" ? update.size : undefined
      return {
        ...run,
        usage: {
          ...run.usage,
          ...(used !== undefined ? { contextUsed: used } : {}),
          ...(size !== undefined ? { contextWindow: size } : {}),
        },
      }
    }
    default:
      // user_message_chunk, available_commands_update, current_mode_update,
      // config and session info, and updates from newer agents.
      return run
  }
}

/**
 * A permission request as the step's approval. The options stay with the
 * request, so the app answers with the one the person picks.
 */
function applyAcpPermission(
  run: ChainRun,
  request: AcpPermissionRequest,
  now: number,
  options: AcpOptions = {}
): ChainRun {
  const id = request.toolCall.toolCallId
  let next = run
  if (!findStep(run.steps, id)) {
    next = applyAcpUpdate(
      run,
      { ...request.toolCall, sessionUpdate: "tool_call" },
      now,
      options
    )
  }
  const step = findStep(next.steps, id)
  return applyChainEvent(
    next,
    {
      type: "step-update",
      id,
      patch: {
        approval: "requested",
        status: "pending",
        request: {
          ...(step?.type === "tool" ? step.request : undefined),
          // The answer is one of the agent's options, and carries no words.
          takesNote: false,
          scopes: request.options
            .filter((option) => option.kind === "allow_always")
            .map((option) => ({ id: option.optionId, label: option.name })),
        },
      },
    },
    now
  )
}

/** The prompt's response: how the turn ended. */
function applyAcpStopReason(
  run: ChainRun,
  stopReason: AcpStopReason | (string & {}),
  now: number
): ChainRun {
  const event: ChainEvent =
    stopReason === "cancelled"
      ? { type: "run-end", status: "cancelled", stopReason }
      : { type: "run-end", status: "success", stopReason }
  let next = applyChainEvent(run, event, now)
  if (stopReason === "max_tokens" || stopReason === "max_turn_requests") {
    next = {
      ...next,
      steps: [
        ...next.steps,
        {
          id: `stop-${stopReason}`,
          type: "notice",
          severity: "warning",
          code: stopReason,
          message:
            stopReason === "max_tokens"
              ? "The reply hit the model's length limit"
              : "The agent hit its limit of requests for this turn",
          status: "success",
          startedAt: now,
          endedAt: now,
        },
      ],
    }
  }
  if (stopReason === "refusal") {
    next = {
      ...next,
      steps: [
        ...next.steps,
        {
          id: "refusal",
          type: "notice",
          severity: "warning",
          code: "refusal",
          message: "The model declined to continue",
          status: "success",
          startedAt: now,
          endedAt: now,
        },
      ],
    }
  }
  return next
}

export {
  applyAcpPermission,
  applyAcpStopReason,
  applyAcpUpdate,
  type AcpOptions,
  type AcpPermissionRequest,
  type AcpStopReason,
  type AcpUpdate,
}
