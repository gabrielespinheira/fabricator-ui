// Server only. A coding agent's turn, from the AI SDK harness, as the UI
// message stream `useAgentChat` reads: the harness's own stream plus turn
// metadata, the agent's plan, notices and live session state as data parts.
//
//   const result = await agent.stream({ session, prompt })
//   return createUIMessageStreamResponse({
//     stream: toAgentUIMessageStream(result, { agent: "claude-code" }),
//   })
import {
  createUIMessageStream,
  type InferUIMessageChunk,
  type UIMessage,
  type UIMessageChunk,
  type UIMessageStreamOnFinishCallback,
} from "ai"

import type {
  AgentDataParts,
  AgentMetadata,
  AgentNoticeData,
  AgentOption,
  AgentPlanEntry,
  AgentSessionData,
} from "./agent-ui-message"

type AgentUIMessage = UIMessage<AgentMetadata, AgentDataParts>

/** The part of a harness `stream()` result this file reads. */
type AgentStreamResult = {
  fullStream: AsyncIterable<{ type: string; rawValue?: unknown }>
  toUIMessageStream: (options?: {
    sendReasoning?: boolean
    sendSources?: boolean
    onError?: (error: unknown) => string
    messageMetadata?: (options: {
      part: { type: string } & Record<string, unknown>
    }) => AgentMetadata | undefined
  }) => ReadableStream<UIMessageChunk>
}

type AgentStreamOptions = {
  /** The agent's id, saved in the message's metadata. */
  agent?: string
  /** The agent's display name, for notices: "Claude Code". */
  agentName?: string
  model?: string
  mode?: string
  /** What the person runs to sign the agent in: `claude`, `codex login`. */
  signIn?: string
  /** The chat so far, so the finished message lands in it. */
  originalMessages?: AgentUIMessage[]
  generateMessageId?: () => string
  onFinish?: UIMessageStreamOnFinishCallback<AgentUIMessage>
  /** Epoch milliseconds; injectable for tests. */
  now?: () => number
}

const asRecord = (value: unknown) =>
  value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : undefined
const asString = (value: unknown) =>
  typeof value === "string" && value.length > 0 ? value : undefined
const asNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined

// The phrases agents use when no login is found.
const SIGN_IN_ERROR =
  /authenticat(ion|e) required|not (logged|signed) in|log ?in required|please (log|sign) ?in|unauthori[sz]ed|\b401\b|invalid api key|no credentials/i

/** An ACP config option's choices, flat or grouped. */
function readOptions(value: unknown): AgentOption[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry): AgentOption[] => {
    const option = asRecord(entry)
    if (!option) return []
    if (Array.isArray(option.options)) return readOptions(option.options)
    const id = asString(option.value) ?? asString(option.id)
    if (!id) return []
    return [
      {
        id,
        name: asString(option.name) ?? id,
        ...(asString(option.description)
          ? { description: asString(option.description) }
          : {}),
      },
    ]
  })
}

/** One ACP session update as the session part, or nothing it carries. */
function toSessionData(update: Record<string, unknown>): AgentSessionData {
  switch (update.sessionUpdate) {
    case "usage_update": {
      const used = asNumber(update.used)
      const size = asNumber(update.size)
      return used !== undefined && size !== undefined
        ? { context: { used, size } }
        : {}
    }
    case "current_mode_update": {
      const mode = asString(update.currentModeId)
      return mode ? { mode } : {}
    }
    case "session_info_update": {
      const title = asString(update.title)
      return title ? { title } : {}
    }
    case "available_commands_update": {
      const commands = Array.isArray(update.availableCommands)
        ? update.availableCommands.flatMap((entry) => {
            const command = asRecord(entry)
            const name = asString(command?.name)
            if (!command || !name) return []
            const hint = asString(asRecord(command.input)?.hint)
            return [
              {
                name,
                ...(asString(command.description)
                  ? { description: asString(command.description) }
                  : {}),
                ...(hint ? { hint } : {}),
              },
            ]
          })
        : []
      return { commands }
    }
    case "config_option_update": {
      const data: AgentSessionData = {}
      const options = Array.isArray(update.configOptions)
        ? update.configOptions
        : []
      for (const entry of options) {
        const option = asRecord(entry)
        const id = asString(option?.id)
        const current = asString(option?.currentValue)
        if (id === "model") {
          data.models = readOptions(option?.options)
          if (current) data.model = current
        } else if (id === "mode") {
          data.modes = readOptions(option?.options)
          if (current) data.mode = current
        }
      }
      return data
    }
    default:
      return {}
  }
}

function toPlanEntries(update: Record<string, unknown>): AgentPlanEntry[] {
  if (!Array.isArray(update.entries)) return []
  return update.entries.flatMap((entry): AgentPlanEntry[] => {
    const value = asRecord(entry)
    const content = asString(value?.content)
    if (!value || !content) return []
    const status =
      value.status === "completed" || value.status === "in_progress"
        ? value.status
        : "pending"
    const priority =
      value.priority === "high" ||
      value.priority === "medium" ||
      value.priority === "low"
        ? value.priority
        : undefined
    return [{ content, status, ...(priority ? { priority } : {}) }]
  })
}

/** ACP's `{ type: "terminal", terminalId }`: output the harness never reads. */
const isTerminalReference = (value: unknown) =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every((item) => asRecord(item)?.type === "terminal")

/**
 * Agents run their own tools, and the harness reports an input error for
 * some it never ran itself: one it doesn't declare (`AI_NoSuchToolError`),
 * or one whose input doesn't fit its schema (`Invalid input for tool …`),
 * as when Codex sends a command's call before its input. The agent ran them;
 * show them as ordinary tool calls, dynamic ones when the harness doesn't
 * know the tool. A command's output that is only a reference to the agent's
 * terminal is dropped, so the step shows the command without it.
 */
function normalizeChunk(chunk: UIMessageChunk): UIMessageChunk {
  if (
    chunk.type === "tool-output-available" &&
    isTerminalReference(chunk.output)
  ) {
    return { ...chunk, output: undefined }
  }
  if (
    chunk.type === "tool-input-error" &&
    chunk.providerExecuted === true &&
    /NoSuchToolError|InvalidToolInputError|Invalid input for tool/.test(
      chunk.errorText
    )
  ) {
    const { errorText, ...call } = chunk
    return {
      ...call,
      type: "tool-input-available",
      ...(/NoSuchToolError/.test(errorText) ? { dynamic: true } : {}),
    }
  }
  return chunk
}

function describeError(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === "string") return error
  // ACP's errors arrive as JSON-RPC objects: `{ code, message, data }`.
  const record = asRecord(error)
  return (
    asString(record?.message) ??
    asString(asRecord(record?.error)?.message) ??
    "The agent stopped with an error."
  )
}

/** The turn as `useAgentChat` reads it. */
function toAgentUIMessageStream(
  result: AgentStreamResult,
  {
    agent,
    agentName = "The agent",
    model,
    mode,
    signIn,
    originalMessages,
    generateMessageId,
    onFinish,
    now = Date.now,
  }: AgentStreamOptions = {}
): ReadableStream<UIMessageChunk> {
  let context: { used: number; size: number } | undefined
  let modelInUse = model
  let modeInUse = mode
  let isAwaiting = false

  return createUIMessageStream<AgentUIMessage>({
    ...(originalMessages ? { originalMessages } : {}),
    ...(generateMessageId ? { generateId: generateMessageId } : {}),
    ...(onFinish ? { onFinish } : {}),
    onError: describeError,
    execute: async ({ writer }) => {
      const writeSession = (data: AgentSessionData) => {
        if (Object.keys(data).length === 0) return
        writer.write({ type: "data-agent-session", data, transient: true })
      }
      const writeNotice = (data: AgentNoticeData) =>
        writer.write({ type: "data-agent-notice", data })

      // The harness's raw parts carry every ACP session update.
      const readRaw = (async () => {
        for await (const part of result.fullStream) {
          if (part.type !== "raw") continue
          const update = asRecord(part.rawValue)
          if (!update || typeof update.sessionUpdate !== "string") continue
          if (update.sessionUpdate === "plan") {
            writer.write({
              type: "data-agent-plan",
              id: "plan",
              data: { entries: toPlanEntries(update) },
            })
            continue
          }
          const data = toSessionData(update)
          if (data.context) context = data.context
          if (data.model) modelInUse = data.model
          if (data.mode) modeInUse = data.mode
          writeSession(data)
        }
      })()

      writeSession({ state: "running" })
      const stream = result.toUIMessageStream({
        sendReasoning: true,
        sendSources: true,
        onError: describeError,
        messageMetadata: ({ part }) => {
          if (part.type === "start") {
            return {
              ...(agent ? { agent } : {}),
              ...(modelInUse ? { model: modelInUse } : {}),
              ...(modeInUse ? { mode: modeInUse } : {}),
              startedAt: now(),
            }
          }
          if (part.type !== "finish") return undefined
          const usage = asRecord(part.totalUsage)
          const read = (key: string) => asNumber(usage?.[key])
          return {
            ...(asString(part.finishReason)
              ? { finishReason: asString(part.finishReason) }
              : {}),
            ...(modelInUse ? { model: modelInUse } : {}),
            usage: {
              ...(read("inputTokens") !== undefined
                ? { inputTokens: read("inputTokens") }
                : {}),
              ...(read("outputTokens") !== undefined
                ? { outputTokens: read("outputTokens") }
                : {}),
              ...(read("reasoningTokens") !== undefined
                ? { reasoningTokens: read("reasoningTokens") }
                : {}),
              ...(read("cachedInputTokens") !== undefined
                ? { cachedInputTokens: read("cachedInputTokens") }
                : {}),
              ...(read("totalTokens") !== undefined
                ? { totalTokens: read("totalTokens") }
                : {}),
            },
            endedAt: now(),
          }
        },
      })
      writer.merge(
        stream.pipeThrough(
          new TransformStream<UIMessageChunk, UIMessageChunk>({
            async transform(chunk, controller) {
              if (
                chunk.type === "error" &&
                SIGN_IN_ERROR.test(chunk.errorText)
              ) {
                writeNotice({
                  severity: "error",
                  code: "sign-in",
                  message: `${agentName} isn't signed in. Sign in once in a terminal, then try again.`,
                  ...(signIn ? { command: signIn } : {}),
                })
              }
              if (chunk.type === "tool-approval-request") isAwaiting = true
              // A stopped turn ends without a finish part: its metadata says
              // so, and the chain shows the run stopped.
              if (chunk.type === "abort") {
                controller.enqueue({
                  type: "message-metadata",
                  messageMetadata: { finishReason: "abort", endedAt: now() },
                })
              }
              if (chunk.type === "finish") {
                // Usage updates arrive on the raw stream; read them all first.
                await readRaw.catch(() => undefined)
                if (context) {
                  const metadata = asRecord(chunk.messageMetadata) ?? {}
                  chunk = {
                    ...chunk,
                    messageMetadata: {
                      ...metadata,
                      usage: {
                        ...asRecord(metadata.usage),
                        contextUsed: context.used,
                        contextWindow: context.size,
                      },
                    },
                  }
                }
              }
              if (chunk.type === "finish" || chunk.type === "abort") {
                writeSession({
                  state:
                    chunk.type === "finish" && isAwaiting ? "awaiting" : "idle",
                })
              }
              controller.enqueue(normalizeChunk(chunk))
            },
          })
        ) as ReadableStream<InferUIMessageChunk<AgentUIMessage>>
      )
      await readRaw.catch(() => undefined)
    },
  })
}

export {
  normalizeChunk,
  toAgentUIMessageStream,
  toPlanEntries,
  toSessionData,
  type AgentStreamOptions,
  type AgentStreamResult,
  type AgentUIMessage,
}
