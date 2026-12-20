// The AI SDK's `UIMessage` as a chain: reasoning parts become Reasoning steps,
// text parts narration or the answer by position, `tool-*` and `dynamic-tool`
// parts tool steps (with approvals and preliminary outputs), sources one
// sources step per run of them, files media, and `data-*` parts data steps.
// Shapes are read structurally, so this file imports nothing from `ai`, and a
// part type it doesn't know is skipped.
//
// The SDK sends whole messages, not events: pass the previous run through
// `withChainTiming` (or `useChainTiming`) to keep start and end times.

import type { AgentStatus } from "./agent-status-model"
import {
  inferToolKind,
  getMcpToolName,
  type ChainRun,
  type ChainRunStatus,
  type ChainStep,
  type ChainToolStep,
} from "./chain-of-thought-model"
import type { CitationSource } from "./citation-model"
import type { ReasoningVisibility } from "./reasoning-model"
import {
  getToolCallApproval,
  getToolCallStatus,
  type ToolCallKind,
} from "./tool-call-model"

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
  const approval = getToolCallApproval(state)
  const mcp = getMcpToolName(name)
  const isPreliminary = part.preliminary === true
  const output = part.output
  return {
    id: asString(part.toolCallId) ?? `tool-${index}`,
    type: "tool",
    name,
    kind: inferToolKind(name, kinds),
    // A preliminary output is progress: the call is still running.
    status: isPreliminary ? "running" : status,
    ...(asString(part.title) ? { phrase: asString(part.title) } : {}),
    ...(part.input !== undefined ? { input: part.input } : {}),
    ...(output !== undefined && !isPreliminary ? { output } : {}),
    ...(isPreliminary ? { progress: output, preliminary: true } : {}),
    ...(asString(part.errorText) ? { error: asString(part.errorText) } : {}),
    ...(approval ? { approval } : {}),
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
      case part.type === "dynamic-tool" || part.type.startsWith("tool-"): {
        steps.push(toToolStep(part, index, kinds))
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

  // Every step carries its own sources array; freeze the grouping.
  const settledSteps: ChainStep[] = steps.map((step) =>
    step.type === "sources" ? { ...step, sources: [...step.sources] } : step
  )

  let runStatus: ChainRunStatus
  if (status === "error" && error) runStatus = "error"
  else if (isLive) runStatus = "running"
  else runStatus = "success"

  if (!isLive) {
    for (const [index, step] of settledSteps.entries()) {
      if (step.status !== "running" && step.status !== "pending") continue
      if (step.type === "tool" && step.approval === "requested") continue
      // A finished stream that leaves a call with its input and no output
      // hands it to the app: a client-side tool, or a component that asks.
      if (
        step.type === "tool" &&
        runStatus === "success" &&
        !step.preliminary
      ) {
        settledSteps[index] = { ...step, status: "pending", awaiting: true }
        continue
      }
      // Anything else still live when the stream ended was cut off.
      settledSteps[index] = {
        ...step,
        status: step.type === "tool" ? "cancelled" : "success",
      } as ChainStep
    }
  }
  const hasRequest = settledSteps.some(
    (step) =>
      step.type === "tool" &&
      (step.approval === "requested" || step.awaiting === true)
  )
  if (hasRequest && runStatus !== "error") runStatus = "awaiting"

  return {
    status: runStatus,
    steps: settledSteps,
    ...(runStatus === "error" && error
      ? { error: { message: error.message } }
      : {}),
  }
}

export {
  fromAiSdkMessage,
  type AiSdkChatStatus,
  type AiSdkMessage,
  type AiSdkPart,
  type FromAiSdkOptions,
}
