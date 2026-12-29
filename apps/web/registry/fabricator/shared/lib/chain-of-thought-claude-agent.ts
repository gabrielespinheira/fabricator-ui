// The Claude Agent SDK as a chain. `query()` yields `SDKMessage`s;
// `applyClaudeAgentMessage` folds each one into the run: thinking, text and
// tool calls from assistant messages, results from user messages, sub-agent
// work nested under its Task call by `parent_tool_use_id`, and retries,
// compaction, refusals, rate limits and the result as notices and the run's
// end. With `includePartialMessages` the stream events draw text as it
// arrives and the assistant message that follows confirms it. Permission
// requests come through `canUseTool`, so `applyClaudeAgentPermission` takes
// its arguments. Messages are read structurally: nothing here imports the
// SDK, and a message this file doesn't know is ignored.

import {
  applyChainEvent,
  type ChainApprovalRequest,
  type ChainDiff,
  type ChainQuestion,
  type ChainRun,
  type ChainStep,
  type ChainStepInput,
  type ChainToolStep,
  type ChainUsage,
  findStep,
  getMcpToolName,
  inferToolKind,
} from "./chain-of-thought-model"
import type { CitationSource } from "./citation-model"
import type { TodoItem } from "./todo-list-model"
import type { ToolCallKind } from "./tool-call-model"
import { toToolContent } from "./tool-content-model"

/** An `SDKMessage`, read structurally. */
type ClaudeAgentMessage = { type: string } & Record<string, unknown>

/** `canUseTool`'s arguments: the call waiting for the person. */
type ClaudeAgentPermission = {
  toolName: string
  input: Record<string, unknown>
  toolUseID: string
  /** From its options: why it asks, such as a hook's or a rule's reason. */
  decisionReason?: string
  /** From its options: the rules that would stop it asking again. */
  suggestions?: readonly unknown[]
}

type ClaudeAgentOptions = {
  /** Your tool names as kinds, where the name doesn't say. */
  kinds?: Readonly<Record<string, ToolCallKind>>
}

/**
 * The run with the message each scope is streaming, so stream events find
 * their steps. It's a `ChainRun`; pass it back in as it is.
 */
type ClaudeAgentRun = ChainRun & {
  claudeStream?: Readonly<Record<string, string>>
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

// ── Scopes ──────────────────────────────────────────────────────────────────
// A sub-agent's messages carry its Task call's id. Its steps live in that
// call's `steps`, so each change runs on a run made of them.

function inScope(
  run: ClaudeAgentRun,
  parentId: string | null | undefined,
  now: number,
  update: (scope: ChainRun) => ChainRun
): ClaudeAgentRun {
  if (!parentId) return { ...update(run), claudeStream: run.claudeStream }
  const parent = findStep(run.steps, parentId)
  if (parent?.type !== "tool")
    return { ...update(run), claudeStream: run.claudeStream }
  const scope = update({
    status: "running",
    steps: parent.steps ?? [],
    startedAt: parent.startedAt,
  })
  return {
    ...applyChainEvent(
      run,
      {
        type: "step-update",
        id: parentId,
        patch: { steps: scope.steps, kind: "agent" },
      },
      now
    ),
    claudeStream: run.claudeStream,
  }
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

/** When the step before this one ended: a whole block's start. */
function getLastEnd(run: ChainRun) {
  for (let index = run.steps.length - 1; index >= 0; index--) {
    const end = run.steps[index]!.endedAt
    if (end !== undefined) return end
  }
  return run.startedAt
}

function startStep(run: ChainRun, step: ChainStepInput, now: number) {
  return applyChainEvent(
    endOpenText(run, now),
    { type: "step-start", step },
    now
  )
}

// ── Tools ───────────────────────────────────────────────────────────────────

const getPath = (input: Record<string, unknown>) =>
  asString(input.file_path) ??
  asString(input.notebook_path) ??
  asString(input.path)

function getDiffs(
  name: string,
  input: Record<string, unknown>
): ChainDiff[] | undefined {
  const path = getPath(input)
  if (!path) return undefined
  if (name === "Edit") {
    return [
      {
        path,
        oldText: asString(input.old_string) ?? "",
        newText: asString(input.new_string) ?? "",
      },
    ]
  }
  if (name === "MultiEdit") {
    return asArray(input.edits).map((edit) => {
      const record = asRecord(edit) ?? {}
      return {
        path,
        oldText: asString(record.old_string) ?? "",
        newText: asString(record.new_string) ?? "",
      }
    })
  }
  if (name === "Write")
    return [{ path, newText: asString(input.content) ?? "" }]
  return undefined
}

/** Every question of an `AskUserQuestion`. Its answers go back by label. */
function getQuestions(input: Record<string, unknown>): ChainQuestion[] {
  return asArray(input.questions).flatMap((entry) => {
    const record = asRecord(entry)
    const prompt = asString(record?.question)
    if (!record || !prompt) return []
    const header = asString(record.header)
    const options = asArray(record.options).flatMap((value) => {
      const option = asRecord(value)
      const label = asString(option?.label)
      if (!option || !label) return []
      const description = asString(option.description)
      const preview = asString(option.preview)
      return [
        {
          id: label,
          label,
          ...(description ? { description } : {}),
          // A preview can also be Markdown or HTML, which don't draw here.
          ...(preview && /^(https?:|data:image\/)\S+$/.test(preview)
            ? { preview: { src: preview, alt: label } }
            : {}),
        },
      ]
    })
    return [
      {
        prompt,
        ...(header ? { header } : {}),
        ...(options.length > 0 ? { options } : {}),
        ...(record.multiSelect === true ? { multiple: true } : {}),
      },
    ]
  })
}

// Where a rule is kept, in the person's words.
const SCOPES: Readonly<Record<string, string>> = {
  session: "In this session",
  localSettings: "In this project, for me",
  projectSettings: "In this project",
  userSettings: "In all my projects",
}

function getRequest({
  decisionReason,
  suggestions,
}: ClaudeAgentPermission): ChainApprovalRequest | undefined {
  const places = new Set(
    asArray(suggestions)
      .map((suggestion) => asString(asRecord(suggestion)?.destination))
      .filter((place): place is string => !!place && place in SCOPES)
  )
  if (!decisionReason && places.size === 0) return undefined
  return {
    ...(decisionReason ? { reason: decisionReason } : {}),
    ...(places.size > 0
      ? { scopes: [...places].map((id) => ({ id, label: SCOPES[id]! })) }
      : {}),
  }
}

function toTodos(input: Record<string, unknown>): TodoItem[] {
  return asArray(input.todos).map((todo) => {
    const record = asRecord(todo) ?? {}
    const status = asString(record.status)
    return {
      content: asString(record.content) ?? "",
      status:
        status === "completed"
          ? "completed"
          : status === "in_progress"
            ? "in_progress"
            : "pending",
      ...(asString(record.activeForm)
        ? { activeForm: asString(record.activeForm) }
        : {}),
    }
  })
}

function toToolStep(
  block: Record<string, unknown>,
  options: ClaudeAgentOptions,
  scopeKey = ""
): ChainStepInput | undefined {
  const id = asString(block.id)
  const name = asString(block.name)
  if (!id || !name) return undefined
  const input = asRecord(block.input) ?? {}
  // The to-do list is the turn's plan.
  // One plan per scope, replaced by each update. A call still streaming its
  // input has no entries yet: the message after it brings them.
  if (name === "TodoWrite") {
    const entries = toTodos(input)
    return entries.length > 0
      ? {
          id: scopeKey ? `${scopeKey}:plan` : "plan",
          type: "plan",
          entries,
          status: "success",
        }
      : undefined
  }
  const mcp = getMcpToolName(name)
  const server = asString(block.server_name) ?? mcp?.server
  const kind =
    options.kinds?.[name] ??
    (block.type === "mcp_tool_use" ? "mcp" : inferToolKind(name))
  const path = getPath(input)
  const diffs = getDiffs(name, input)
  const questions = name === "AskUserQuestion" ? getQuestions(input) : []
  const [question] = questions
  const plan = name === "ExitPlanMode" ? asString(input.plan) : undefined
  return {
    id,
    type: "tool",
    name,
    kind,
    input,
    status: "running",
    ...(server ? { server } : {}),
    ...(path ? { locations: [path] } : {}),
    ...(diffs ? { diffs } : {}),
    ...(question ? { question, status: "pending" } : {}),
    // One question with one answer keeps the short form.
    ...(questions.length > 1 || question?.multiple ? { questions } : {}),
    ...(input.run_in_background === true ? { background: true } : {}),
    ...(block.type === "server_tool_use" ? { providerExecuted: true } : {}),
    ...(plan
      ? {
          phrase: "Proposed a plan",
          request: { title: "Go ahead with this plan?", plan },
        }
      : {}),
  }
}

/** A tool result's content as text. */
function getResultText(content: unknown) {
  if (typeof content === "string") return content
  const texts = asArray(content)
    .map((block) => asRecord(block))
    .filter((block) => block?.type === "text")
    .map((block) => asString(block!.text) ?? "")
  return texts.length > 0 ? texts.join("\n") : undefined
}

function toSources(content: unknown): CitationSource[] {
  return asArray(content)
    .map((item) => asRecord(item))
    .filter(
      (item): item is Record<string, unknown> =>
        item?.type === "web_search_result"
    )
    .map((item) => {
      const url = asString(item.url) ?? ""
      return { id: url, title: asString(item.title) ?? url, url }
    })
}

// ── Assistant content ───────────────────────────────────────────────────────

/** A streamed step this block confirms: same message, same type and text. */
function findStreamed(
  run: ChainRun,
  messageId: string,
  type: "reasoning" | "message",
  text: string
) {
  return run.steps.find(
    (step) =>
      step.id.startsWith(`${messageId}:`) &&
      step.type === type &&
      (step.text ?? "").length > 0 &&
      text.startsWith(step.text ?? "")
  )
}

function applyBlock(
  run: ChainRun,
  messageId: string,
  block: Record<string, unknown>,
  now: number,
  options: ClaudeAgentOptions,
  scopeKey: string
): ChainRun {
  const nextId = `${messageId}:${run.steps.filter((step) => step.id.startsWith(`${messageId}:`)).length}`
  // A whole block arrives at once: it ran from the end of the step before.
  const startedAt = getLastEnd(run)
  const timing = startedAt !== undefined ? { startedAt, endedAt: now } : {}
  switch (block.type) {
    case "thinking":
    case "redacted_thinking": {
      const text = asString(block.thinking) ?? ""
      const streamed = text
        ? findStreamed(run, messageId, "reasoning", text)
        : undefined
      if (streamed) {
        return applyChainEvent(
          run,
          {
            type: "step-update",
            id: streamed.id,
            patch: { text, status: "success" },
          },
          now
        )
      }
      // Redacted thinking, and thinking a model's settings hide, has no text.
      return startStep(
        run,
        {
          id: nextId,
          type: "reasoning",
          text,
          visibility: text ? "full" : "hidden",
          status: "success",
          ...timing,
        },
        now
      )
    }
    case "text": {
      const text = asString(block.text) ?? ""
      const streamed = findStreamed(run, messageId, "message", text)
      if (streamed) {
        return applyChainEvent(
          run,
          {
            type: "step-update",
            id: streamed.id,
            patch: { text, status: "success" },
          },
          now
        )
      }
      if (!text) return run
      return startStep(
        run,
        { id: nextId, type: "message", text, status: "success", ...timing },
        now
      )
    }
    case "tool_use":
    case "server_tool_use":
    case "mcp_tool_use": {
      const step = toToolStep(block, options, scopeKey)
      if (!step) return run
      const existing = findStep(run.steps, step.id)
      // The streamed call keeps its status; the message brings its input.
      if (existing?.type === "tool" && step.type === "tool") {
        const { status: _status, ...patch } = step
        return applyChainEvent(
          run,
          {
            type: "step-update",
            id: step.id,
            patch: patch as Partial<ChainStep>,
          },
          now
        )
      }
      return startStep(run, step, now)
    }
    case "web_search_tool_result": {
      const id = asString(block.tool_use_id)
      const sources = toSources(block.content)
      let next = id
        ? applyChainEvent(run, { type: "step-end", id, status: "success" }, now)
        : run
      if (sources.length > 0) {
        next = applyChainEvent(
          next,
          {
            type: "step-start",
            step: {
              id: `${id ?? nextId}:sources`,
              type: "sources",
              sources,
              status: "success",
            },
          },
          now
        )
      }
      return next
    }
    default:
      return run
  }
}

// ── Stream events ───────────────────────────────────────────────────────────

function applyStreamEvent(
  run: ClaudeAgentRun,
  scopeKey: string,
  event: Record<string, unknown>,
  now: number,
  options: ClaudeAgentOptions
): { scope: (scope: ChainRun) => ChainRun; stream?: Record<string, string> } {
  const messageId = run.claudeStream?.[scopeKey]
  const index = asNumber(event.index)
  switch (event.type) {
    case "message_start": {
      const id = asString(asRecord(event.message)?.id)
      if (!id) return { scope: (scope) => scope }
      return {
        scope: (scope) => scope,
        stream: { ...run.claudeStream, [scopeKey]: id },
      }
    }
    case "content_block_start": {
      const block = asRecord(event.content_block)
      if (!block || !messageId || index === undefined)
        return { scope: (scope) => scope }
      const id = `${messageId}:${index}`
      if (block.type === "thinking" || block.type === "redacted_thinking") {
        return {
          scope: (scope) =>
            startStep(
              scope,
              {
                id,
                type: "reasoning",
                text: "",
                visibility: block.type === "thinking" ? "full" : "hidden",
              },
              now
            ),
        }
      }
      if (block.type === "text") {
        return {
          scope: (scope) =>
            startStep(scope, { id, type: "message", text: "" }, now),
        }
      }
      if (
        block.type === "tool_use" ||
        block.type === "server_tool_use" ||
        block.type === "mcp_tool_use"
      ) {
        const step = toToolStep(block, options, scopeKey)
        return {
          scope: (scope) => (step ? startStep(scope, step, now) : scope),
        }
      }
      return { scope: (scope) => scope }
    }
    case "content_block_delta": {
      const delta = asRecord(event.delta)
      if (!delta || !messageId || index === undefined)
        return { scope: (scope) => scope }
      const id = `${messageId}:${index}`
      const text =
        delta.type === "text_delta"
          ? asString(delta.text)
          : delta.type === "thinking_delta"
            ? asString(delta.thinking)
            : undefined
      if (!text) return { scope: (scope) => scope }
      return {
        scope: (scope) =>
          applyChainEvent(scope, { type: "step-delta", id, text }, now),
      }
    }
    case "content_block_stop": {
      if (!messageId || index === undefined) return { scope: (scope) => scope }
      const id = `${messageId}:${index}`
      return {
        scope: (scope) => {
          const step = findStep(scope.steps, id)
          // A call runs on after its input has streamed.
          if (!step || step.type === "tool") return scope
          return applyChainEvent(scope, { type: "step-end", id }, now)
        },
      }
    }
    default:
      return { scope: (scope) => scope }
  }
}

// ── Messages ────────────────────────────────────────────────────────────────

function readUsage(message: Record<string, unknown>): ChainUsage | undefined {
  const usage = asRecord(message.usage)
  const models = Object.values(asRecord(message.modelUsage) ?? {}).map(asRecord)
  const contextWindow = models
    .map((model) => asNumber(model?.contextWindow))
    .find((value) => value !== undefined)
  if (!usage && contextWindow === undefined) return undefined
  const input = asNumber(usage?.input_tokens)
  const output = asNumber(usage?.output_tokens)
  const cached = asNumber(usage?.cache_read_input_tokens)
  return {
    ...(input !== undefined ? { inputTokens: input } : {}),
    ...(output !== undefined ? { outputTokens: output } : {}),
    ...(cached !== undefined ? { cachedInputTokens: cached } : {}),
    ...(input !== undefined && output !== undefined
      ? { totalTokens: input + output + (cached ?? 0) }
      : {}),
    ...(contextWindow !== undefined ? { contextWindow } : {}),
  }
}

const RESULT_ERRORS: Readonly<Record<string, string>> = {
  error_max_turns: "The agent reached its limit of turns",
  error_max_budget_usd: "The agent reached its budget",
  error_max_structured_output_retries:
    "The agent couldn't produce the requested format",
  error_during_execution: "The agent stopped with an error",
}

function denyTool(
  run: ClaudeAgentRun,
  id: string,
  reason: string | undefined,
  now: number
): ClaudeAgentRun {
  // A sub-agent's call lives in its parent's steps, which `findStep` searches.
  if (!findStep(run.steps, id)) return run
  return {
    ...applyChainEvent(
      run,
      {
        type: "step-update",
        id,
        patch: {
          approval: "denied",
          status: "cancelled",
          ...(reason ? { error: reason } : {}),
        } as Partial<ChainStep>,
      },
      now
    ),
    claudeStream: run.claudeStream,
  }
}

function addNotice(
  run: ClaudeAgentRun,
  parentId: string | null | undefined,
  notice: {
    id: string
    severity: "info" | "warning" | "error"
    message: string
    code: string
    retryAt?: number
    detail?: string
  },
  now: number,
  options: { replaceLast?: boolean } = {}
): ClaudeAgentRun {
  return inScope(run, parentId, now, (scope) => {
    const last = scope.steps.at(-1)
    // A second retry replaces the first, so retries don't pile up.
    const id =
      options.replaceLast &&
      last?.type === "notice" &&
      last.code === notice.code
        ? last.id
        : notice.id
    return applyChainEvent(
      endOpenText(scope, now),
      {
        type: "step-start",
        step: {
          ...notice,
          id,
          type: "notice",
          status: notice.retryAt ? "running" : "success",
        },
      },
      now
    )
  })
}

/** Folds one `SDKMessage` into the run. */
function applyClaudeAgentMessage(
  run: ChainRun,
  message: ClaudeAgentMessage,
  now: number,
  options: ClaudeAgentOptions = {}
): ClaudeAgentRun {
  const current = run as ClaudeAgentRun
  const parentId = asString(message.parent_tool_use_id) ?? null
  switch (message.type) {
    case "assistant": {
      const body = asRecord(message.message)
      const messageId =
        asString(body?.id) ??
        asString(message.uuid) ??
        `message-${run.steps.length}`
      const blocks = asArray(body?.content)
        .map(asRecord)
        .filter((block) => block !== undefined)
      return inScope(current, parentId, now, (scope) =>
        blocks.reduce<ChainRun>(
          (next, block) =>
            applyBlock(next, messageId, block!, now, options, parentId ?? ""),
          scope
        )
      )
    }
    case "stream_event": {
      const event = asRecord(message.event)
      if (!event) return current
      const scopeKey = parentId ?? ""
      const { scope, stream } = applyStreamEvent(
        current,
        scopeKey,
        event,
        now,
        options
      )
      const next = inScope(current, parentId, now, scope)
      return stream ? { ...next, claudeStream: stream } : next
    }
    case "user": {
      const blocks = asArray(asRecord(message.message)?.content).map(asRecord)
      const results = blocks.filter((block) => block?.type === "tool_result")
      if (results.length === 0) return current
      return inScope(current, parentId, now, (scope) =>
        results.reduce<ChainRun>((next, block) => {
          const id = asString(block!.tool_use_id)
          const step = id ? findStep(next.steps, id) : undefined
          if (!id || step?.type !== "tool") return next
          const isError = block!.is_error === true
          const said = getResultText(block!.content)
          // A command that fails leads its output with the code.
          const exit =
            isError && step.kind === "terminal"
              ? /^Exit code (\d+)(?:\n|$)/.exec(said ?? "")
              : null
          const text = exit ? said!.slice(exit[0].length) : said
          const content = toToolContent(block!.content)
          const data =
            step.kind === "mcp" && results.length === 1
              ? asRecord(message.tool_use_result)?.structuredContent
              : undefined
          // A call the person answered or declined has already settled.
          if (step.approval === "denied") return next
          return applyChainEvent(
            next,
            {
              type: "step-update",
              id,
              patch: {
                status: isError ? "error" : "success",
                ...(text !== undefined ? { output: text } : {}),
                ...(isError && said ? { error: text || said } : {}),
                ...(exit ? { exitCode: Number(exit[1]) } : {}),
                ...(content ? { content } : {}),
                ...(data != null ? { data } : {}),
                ...(step.approval === "requested"
                  ? { approval: "approved" }
                  : {}),
              } as Partial<ChainToolStep>,
            },
            now
          )
        }, scope)
      )
    }
    case "tool_progress": {
      const id = asString(message.tool_use_id)
      if (!id || !findStep(current.steps, id)) return current
      return {
        ...applyChainEvent(
          current,
          {
            type: "step-update",
            id,
            patch: {
              status: "running",
              progress: {
                elapsedSeconds: asNumber(message.elapsed_time_seconds),
              },
            },
          },
          now
        ),
        claudeStream: current.claudeStream,
      }
    }
    case "rate_limit_event": {
      const info = asRecord(message.rate_limit_info)
      const status = asString(info?.status)
      const resetsAt = asNumber(info?.resetsAt)
      if (status === "rejected") {
        return addNotice(
          current,
          parentId,
          {
            id: "rate-limit",
            severity: "error",
            code: "rate_limit",
            message: "Usage limit reached",
            ...(resetsAt !== undefined ? { retryAt: resetsAt * 1000 } : {}),
          },
          now
        )
      }
      if (status === "allowed_warning") {
        return addNotice(
          current,
          parentId,
          {
            id: "rate-limit",
            severity: "warning",
            code: "rate_limit",
            message: "Close to the usage limit",
          },
          now
        )
      }
      return current
    }
    case "system":
      return applySystemMessage(current, message, parentId, now)
    case "result": {
      const subtype = asString(message.subtype)
      const usage = readUsage(message)
      let next: ClaudeAgentRun = current
      for (const denial of asArray(message.permission_denials)) {
        const id = asString(asRecord(denial)?.tool_use_id)
        if (id) next = denyTool(next, id, undefined, now)
      }
      const stopReason = asString(message.stop_reason)
      const failed = subtype !== "success" || message.is_error === true
      if (failed) {
        const errors = asArray(message.errors).map(asString).filter(Boolean)
        const text =
          (subtype ? RESULT_ERRORS[subtype] : undefined) ??
          errors[0] ??
          asString(message.result) ??
          "The agent stopped with an error"
        const withUsage = usage
          ? { ...next, usage: { ...next.usage, ...usage } }
          : next
        return {
          ...applyChainEvent(
            withUsage,
            {
              type: "run-error",
              error: { message: text, ...(subtype ? { code: subtype } : {}) },
            },
            now
          ),
          claudeStream: undefined,
        }
      }
      return {
        ...applyChainEvent(
          next,
          {
            type: "run-end",
            status: "success",
            ...(stopReason ? { stopReason } : {}),
            ...(usage ? { usage } : {}),
          },
          now
        ),
        claudeStream: undefined,
      }
    }
    default:
      return current
  }
}

function applySystemMessage(
  run: ClaudeAgentRun,
  message: ClaudeAgentMessage,
  parentId: string | null,
  now: number
): ClaudeAgentRun {
  switch (message.subtype) {
    case "api_retry": {
      const attempt = asNumber(message.attempt)
      const max = asNumber(message.max_retries)
      const delay = asNumber(message.retry_delay_ms) ?? 0
      return addNotice(
        run,
        parentId,
        {
          id: `retry-${run.steps.length}`,
          severity: "warning",
          code: "retry",
          message: "The API didn't answer",
          detail:
            attempt !== undefined && max !== undefined
              ? `${attempt} of ${max}`
              : undefined,
          retryAt: now + delay,
        },
        now,
        { replaceLast: true }
      )
    }
    case "compact_boundary": {
      const metadata = asRecord(message.compact_metadata)
      const before = asNumber(metadata?.pre_tokens)
      const after = asNumber(metadata?.post_tokens)
      const next = addNotice(
        run,
        parentId,
        {
          id: `compaction-${run.steps.length}`,
          severity: "info",
          code: "compaction",
          message: "Compacted the conversation",
        },
        now
      )
      return after !== undefined || before !== undefined
        ? { ...next, usage: { ...next.usage, contextUsed: after ?? before } }
        : next
    }
    case "permission_denied": {
      const id = asString(message.tool_use_id)
      return id
        ? denyTool(run, id, asString(message.decision_reason), now)
        : run
    }
    case "model_refusal_fallback":
      return addNotice(
        run,
        parentId,
        {
          id: `refusal-${run.steps.length}`,
          severity: "warning",
          code: "refusal",
          message:
            asString(message.content) ??
            `Switched to ${asString(message.fallback_model) ?? "another model"}`,
        },
        now
      )
    case "model_refusal_no_fallback": {
      const next = addNotice(
        run,
        parentId,
        {
          id: `refusal-${run.steps.length}`,
          severity: "error",
          code: "refusal",
          message:
            asString(message.content) ?? "The model declined to continue",
        },
        now
      )
      return { ...next, stopReason: "refusal" }
    }
    default:
      // init, status, hooks, tasks, notifications and newer messages.
      return run
  }
}

/**
 * A call waiting for the person, from `canUseTool`. Answer it there; the
 * result message settles the step.
 */
function applyClaudeAgentPermission(
  run: ChainRun,
  permission: ClaudeAgentPermission,
  now: number,
  options: ClaudeAgentOptions = {}
): ClaudeAgentRun {
  const current = run as ClaudeAgentRun
  const id = permission.toolUseID
  let next: ChainRun = current
  if (!findStep(current.steps, id)) {
    const step = toToolStep(
      {
        type: "tool_use",
        id,
        name: permission.toolName,
        input: permission.input,
      },
      options
    )
    if (step) next = startStep(next, step, now)
  }
  const step = findStep(next.steps, id)
  const request = getRequest(permission)
  return {
    ...applyChainEvent(
      next,
      {
        type: "step-update",
        id,
        patch: {
          approval: "requested",
          status: "pending",
          ...(request && step?.type === "tool"
            ? { request: { ...step.request, ...request } }
            : {}),
        },
      },
      now
    ),
    claudeStream: current.claudeStream,
  }
}

export {
  applyClaudeAgentMessage,
  applyClaudeAgentPermission,
  type ClaudeAgentMessage,
  type ClaudeAgentOptions,
  type ClaudeAgentPermission,
  type ClaudeAgentRun,
}
