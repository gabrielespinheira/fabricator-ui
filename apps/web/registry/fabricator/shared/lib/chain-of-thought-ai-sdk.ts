// The AI SDK's `UIMessage` as a chain: reasoning parts become Reasoning steps,
// text parts narration or the answer by position, `tool-*` and `dynamic-tool`
// parts tool steps (with approvals, preliminary outputs and the diffs an edit's
// input describes), sources one sources step per run of them, files media, and
// `data-*` parts data steps. An agent runtime's parts (`agent-ui-message`) are
// read too: `data-agent-plan` is a plan step, `data-agent-notice` a notice, the
// harness's `fileChange` calls fold into the call that made them, and the
// metadata's usage and finish reason land on the run. Shapes are read
// structurally, so this file imports nothing from `ai`, and a part type it
// doesn't know is skipped.
//
// The SDK sends whole messages, not events: pass the previous run through
// `withChainTiming` (or `useChainTiming`) to keep start and end times.

import type { AgentStatus } from "./agent-status-model"
import {
  type ChainDiff,
  type ChainRun,
  type ChainRunStatus,
  type ChainStep,
  type ChainToolStep,
  type ChainUsage,
  getMcpToolName,
  inferToolKind,
} from "./chain-of-thought-model"
import type { CitationSource } from "./citation-model"
import type { ReasoningVisibility } from "./reasoning-model"
import {
  getToolCallApproval,
  getToolCallStatus,
  type ToolCallKind,
} from "./tool-call-model"
import { getExitCode, toToolContent } from "./tool-content-model"

/** The parts of an AI SDK message this adapter reads. */
type AiSdkPart = { type: string } & Record<string, unknown>

type AiSdkMessage = {
  id: string
  role: string
  parts: readonly AiSdkPart[]
  metadata?: unknown
}

/** `useChat`'s status, for the message that is streaming. */
type AiSdkChatStatus = "submitted" | "streaming" | "ready" | "error"

type FromAiSdkOptions = {
  /** Your tool names as kinds, where the name alone doesn't say. */
  kinds?: Readonly<Record<string, ToolCallKind>>
  /** `useChat`'s status when this is the last message; settled otherwise. */
  status?: AiSdkChatStatus
  /** `useChat`'s error, when the stream failed. */
  error?: { message: string } | null
}

const asString = (value: unknown) =>
  typeof value === "string" ? value : undefined

const asNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : undefined
}

/**
 * How much of a reasoning part the provider shows. Claude's redacted thinking
 * and OpenAI's and xAI's encrypted reasoning arrive with no text; OpenAI and
 * Codex send summaries.
 */
function getReasoningVisibility(part: AiSdkPart): ReasoningVisibility {
  const metadata = asRecord(part.providerMetadata)
  const text = asString(part.text) ?? ""
  const anthropic = asRecord(metadata?.anthropic)
  const openai = asRecord(metadata?.openai)
  const xai = asRecord(metadata?.xai)
  const isHidden =
    anthropic?.redactedData !== undefined ||
    ((openai?.reasoningEncryptedContent !== undefined ||
      xai?.reasoningEncryptedContent !== undefined) &&
      !text.trim())
  if (isHidden || !text.trim()) return text.trim() ? "full" : "hidden"
  if (openai) return "summary"
  return "full"
}

function getToolName(part: AiSdkPart) {
  if (part.type === "dynamic-tool") return asString(part.toolName) ?? "tool"
  return part.type.slice("tool-".length)
}

/** A file path an agent's tool input names. */
function getInputPath(input: Record<string, unknown>) {
  return (
    asString(input.file_path) ??
    asString(input.filePath) ??
    asString(input.path)
  )
}

/**
 * The diffs a tool's input describes: an edit's old and new text, a write's
 * content, or a list of edits to one file. Claude Code, Grok Build and most
 * coding agents name them this way.
 */
function getInputDiffs(value: unknown): ChainDiff[] {
  const input = asRecord(value)
  const path = input && getInputPath(input)
  if (!input || !path) return []
  const oldText = asString(input.old_string) ?? asString(input.oldText)
  const newText = asString(input.new_string) ?? asString(input.newText)
  if (newText !== undefined) {
    return [{ path, ...(oldText !== undefined ? { oldText } : {}), newText }]
  }
  if (typeof input.content === "string") {
    return [{ path, newText: input.content }]
  }
  if (Array.isArray(input.edits)) {
    return input.edits.flatMap((entry) => {
      const edit = asRecord(entry)
      const next = asString(edit?.new_string) ?? asString(edit?.newText)
      if (next === undefined) return []
      const previous = asString(edit?.old_string) ?? asString(edit?.oldText)
      return [
        {
          path,
          ...(previous !== undefined ? { oldText: previous } : {}),
          newText: next,
        },
      ]
    })
  }
  return []
}

/** The call a harness `fileChange` part belongs to, by its ACP id. */
function getFileChangeTarget(part: AiSdkPart) {
  if (part.type !== "dynamic-tool" || part.toolName !== "fileChange") return
  const metadata =
    asRecord(part.callProviderMetadata) ?? asRecord(part.providerMetadata)
  return asString(asRecord(metadata?.acp)?.toolCallId)
}

function toToolStep(
  part: AiSdkPart,
  index: number,
  kinds: FromAiSdkOptions["kinds"]
): ChainToolStep {
  const name = getToolName(part)
  const state = asString(part.state) ?? "input-available"
  let status: AgentStatus
  try {
    status = getToolCallStatus(state)
  } catch {
    status = "running"
  }
  const answer = asRecord(part.approval)
  // A denial answered but not yet settled still reads as denied.
  const isDenied = answer?.approved === false
  const approval = isDenied ? "denied" : getToolCallApproval(state)
  if (isDenied) status = "cancelled"
  const approvalReason = asString(answer?.reason)
  const isAutomatic = answer?.isAutomatic === true
  const diffs = getInputDiffs(part.input)
  const mcp = getMcpToolName(name)
  const isPreliminary = part.preliminary === true
  const output = part.output
  const kind = inferToolKind(name, kinds)
  const requestReason = asString(answer?.requestReason)
  // An MCP client hands over the server's whole result.
  const result = asRecord(output)
  const content = toToolContent(result?.content)
  const data = Array.isArray(result?.content)
    ? result.structuredContent
    : undefined
  const exitCode =
    kind === "terminal" && !isPreliminary ? getExitCode(output) : undefined
  return {
    id: asString(part.toolCallId) ?? `tool-${index}`,
    type: "tool",
    name,
    kind,
    // A preliminary output is progress: the call is still running.
    status: isPreliminary ? "running" : status,
    ...(asString(part.title) ? { phrase: asString(part.title) } : {}),
    ...(part.input !== undefined ? { input: part.input } : {}),
    ...(output !== undefined && !isPreliminary ? { output } : {}),
    ...(isPreliminary ? { progress: output, preliminary: true } : {}),
    ...(asString(part.errorText) && !isDenied
      ? { error: asString(part.errorText) }
      : {}),
    ...(approval ? { approval } : {}),
    ...(approvalReason ? { approvalReason } : {}),
    ...(requestReason ? { request: { reason: requestReason } } : {}),
    ...(exitCode !== undefined ? { exitCode } : {}),
    ...(content && !isPreliminary ? { content } : {}),
    ...(data != null && !isPreliminary ? { data } : {}),
    ...(isAutomatic ? { autoApproved: true } : {}),
    ...(diffs.length > 0 ? { diffs } : {}),
    ...(mcp ? { server: mcp.server } : {}),
    ...(part.providerExecuted === true ? { providerExecuted: true } : {}),
  }
}

function toSource(part: AiSdkPart, index: number): CitationSource {
  const url = asString(part.url)
  return {
    id: asString(part.sourceId) ?? `source-${index}`,
    title:
      asString(part.title) ??
      asString(part.filename) ??
      (url ? safeHost(url) : "Source"),
    ...(url ? { url } : {}),
  }
}

function safeHost(url: string) {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

function isLiveStatus(status: AiSdkChatStatus | undefined) {
  return status === "submitted" || status === "streaming"
}

/**
 * One assistant message as a chain run. Steps keep the part's id where it
 * has one (tool calls, reasoning ids) and their position otherwise, so a
 * step keeps its identity from one snapshot to the next.
 */
function fromAiSdkMessage(
  message: AiSdkMessage,
  { kinds, status, error }: FromAiSdkOptions = {}
): ChainRun {
  const isLive = isLiveStatus(status)
  const steps: ChainStep[] = []
  // Files a harness reports changed, by the call that changed them.
  const changes = new Map<string, string[]>()
  let sources: CitationSource[] | undefined
  let sourcesIndex = 0

  message.parts.forEach((part, index) => {
    if (part.type !== "source-url" && part.type !== "source-document") {
      sources = undefined
    }
    switch (true) {
      case part.type === "reasoning": {
        const isStreaming =
          part.state === "streaming" ||
          (isLive &&
            part.state === undefined &&
            index === message.parts.length - 1)
        steps.push({
          id: asString(part.id) ?? `reasoning-${index}`,
          type: "reasoning",
          status: isStreaming ? "running" : "success",
          text: asString(part.text) ?? "",
          visibility: getReasoningVisibility(part),
        })
        return
      }
      case part.type === "text": {
        const isStreaming =
          part.state === "streaming" ||
          (isLive &&
            part.state === undefined &&
            index === message.parts.length - 1)
        steps.push({
          id: `text-${index}`,
          type: "message",
          status: isStreaming ? "running" : "success",
          text: asString(part.text) ?? "",
        })
        return
      }
      case getFileChangeTarget(part) !== undefined: {
        const input = asRecord(part.input)
        const path = input && getInputPath(input)
        const target = getFileChangeTarget(part)!
        if (path) changes.set(target, [...(changes.get(target) ?? []), path])
        return
      }
      case part.type === "dynamic-tool" || part.type.startsWith("tool-"): {
        steps.push(toToolStep(part, index, kinds))
        return
      }
      case part.type === "data-agent-plan": {
        const data = asRecord(part.data)
        const entries = Array.isArray(data?.entries) ? data.entries : []
        steps.push({
          id: asString(part.id) ?? `plan-${index}`,
          type: "plan",
          status: "success",
          entries: entries.flatMap((entry) => {
            const value = asRecord(entry)
            const content = asString(value?.content)
            if (!value || !content) return []
            const status =
              value.status === "completed" || value.status === "in_progress"
                ? value.status
                : ("pending" as const)
            return [{ content, status }]
          }),
        })
        return
      }
      case part.type === "data-agent-notice": {
        const data = asRecord(part.data)
        const message = asString(data?.message)
        if (!data || !message) return
        const severity =
          data.severity === "error" || data.severity === "warning"
            ? data.severity
            : ("info" as const)
        const command = asString(data.command)
        steps.push({
          id: asString(part.id) ?? `notice-${index}`,
          type: "notice",
          status: "success",
          severity,
          message: command ? `${message} Run \`${command}\`.` : message,
          ...(asString(data.code) ? { code: asString(data.code) } : {}),
          ...(asNumber(data.retryAt) !== undefined
            ? { retryAt: asNumber(data.retryAt) }
            : {}),
        })
        return
      }
      case part.type === "source-url" || part.type === "source-document": {
        const source = toSource(part, index)
        if (sources) {
          sources.push(source)
          return
        }
        sources = [source]
        sourcesIndex += 1
        steps.push({
          id: `sources-${sourcesIndex}`,
          type: "sources",
          status: "success",
          // The array keeps growing while the run of source parts lasts.
          sources,
        })
        return
      }
      case part.type === "file": {
        const url = asString(part.url)
        if (!url) return
        steps.push({
          id: `file-${index}`,
          type: "media",
          status: "success",
          mediaType: asString(part.mediaType) ?? "application/octet-stream",
          url,
          ...(asString(part.filename)
            ? { caption: asString(part.filename) }
            : {}),
        })
        return
      }
      case part.type.startsWith("data-"): {
        steps.push({
          id: asString(part.id) ?? `data-${index}`,
          type: "data",
          status: "success",
          name: part.type.slice("data-".length),
          data: part.data,
        })
        return
      }
      default:
        // step-start, custom content and parts from newer SDKs.
        return
    }
  })

  // Every step carries its own sources array; freeze the grouping. Changed
  // files join the call that changed them.
  const settledSteps: ChainStep[] = steps.map((step) => {
    if (step.type === "sources") return { ...step, sources: [...step.sources] }
    const changed = step.type === "tool" ? changes.get(step.id) : undefined
    if (step.type !== "tool" || !changed) return step
    return {
      ...step,
      locations: [...new Set([...(step.locations ?? []), ...changed])],
    }
  })

  const metadata = asRecord(message.metadata)
  // The agent runtime marks a turn that was stopped; the call it cut off
  // ends in the agent's own error, which is the stop, not a failure.
  const isStopped = !isLive && metadata?.finishReason === "abort"
  let runStatus: ChainRunStatus
  if (status === "error" && error) runStatus = "error"
  else if (isLive) runStatus = "running"
  else if (isStopped) runStatus = "cancelled"
  else runStatus = "success"
  if (isStopped) {
    const last = settledSteps.findLastIndex((step) => step.type === "tool")
    const step = settledSteps[last]
    if (step?.type === "tool" && step.status === "error") {
      const { error: _stopNote, ...stopped } = step
      settledSteps[last] = { ...stopped, status: "cancelled" }
    }
  }

  if (!isLive) {
    for (const [index, step] of settledSteps.entries()) {
      if (step.status !== "running" && step.status !== "pending") continue
      if (step.type === "tool" && step.approval === "requested") continue
      // A finished stream that leaves a call with its input and no output
      // hands it to the app: a client-side tool, or a component that asks.
      // An agent's own tool is never the app's to answer.
      if (
        step.type === "tool" &&
        runStatus === "success" &&
        !step.preliminary &&
        !step.providerExecuted
      ) {
        settledSteps[index] = { ...step, status: "pending", awaiting: true }
        continue
      }
      // Anything else still live when the stream ended was cut off.
      settledSteps[index] = {
        ...step,
        status: step.type === "tool" ? "cancelled" : "success",
      }
    }
  }
  const hasRequest = settledSteps.some(
    (step) =>
      step.type === "tool" &&
      (step.approval === "requested" || step.awaiting === true)
  )
  if (hasRequest && runStatus !== "error") runStatus = "awaiting"

  const usage = toUsage(metadata?.usage)
  const stopReason = isStopped ? undefined : asString(metadata?.finishReason)
  return {
    status: runStatus,
    steps: settledSteps,
    ...(usage ? { usage } : {}),
    ...(stopReason && !isLive ? { stopReason } : {}),
    ...(runStatus === "error" && error
      ? { error: { message: error.message } }
      : {}),
  }
}

const USAGE_KEYS = [
  "inputTokens",
  "outputTokens",
  "reasoningTokens",
  "cachedInputTokens",
  "totalTokens",
  "contextWindow",
  "contextUsed",
] as const

/** An agent runtime's usage metadata (`agent-ui-message`) as the run's. */
function toUsage(value: unknown): ChainUsage | undefined {
  const usage = asRecord(value)
  if (!usage) return
  const result: ChainUsage = {}
  for (const key of USAGE_KEYS) {
    const amount = asNumber(usage[key])
    if (amount !== undefined) result[key] = amount
  }
  return Object.keys(result).length > 0 ? result : undefined
}

export {
  fromAiSdkMessage,
  type AiSdkChatStatus,
  type AiSdkMessage,
  type AiSdkPart,
  type FromAiSdkOptions,
}
