// Recorded agent turns (see docs/plans/ai-sdk-harness.md, Spike results):
// each request's UI message chunks as @ai-sdk/harness-acp streamed them, and
// for one turn the raw ACP updates. These helpers replay them in tests.
import type { UIMessageChunk } from "ai"

import type { AgentStreamResult } from "../../agent-stream"

type RecordedChunk = { t: number; chunk?: UIMessageChunk; stop?: boolean }

type AgentRecording = {
  agent: string
  prompt: string
  followUp?: string
  requests: {
    after?: "approval" | "follow-up"
    approved?: boolean
    chunks: RecordedChunk[]
  }[]
  raw?: { t: number; raw: Record<string, unknown> }[]
}

function chunksOf(recording: AgentRecording, request = 0): UIMessageChunk[] {
  return (recording.requests[request]?.chunks ?? []).flatMap((entry) =>
    entry.chunk ? [entry.chunk] : []
  )
}

function toStream<T>(values: readonly T[]) {
  return new ReadableStream<T>({
    start(controller) {
      for (const value of values) controller.enqueue(value)
      controller.close()
    },
  })
}

/** A fake harness result that plays one recorded request. */
function toHarnessResult(
  recording: AgentRecording,
  request = 0
): AgentStreamResult {
  const chunks = chunksOf(recording, request)
  return {
    fullStream: (async function* () {
      for (const entry of request === 0 ? (recording.raw ?? []) : []) {
        yield { type: "raw", rawValue: entry.raw }
      }
    })(),
    toUIMessageStream: (options) =>
      toStream(
        chunks.map((chunk) => {
          if (chunk.type !== "start" && chunk.type !== "finish") return chunk
          const { messageMetadata: _recorded, ...rest } = chunk as {
            messageMetadata?: unknown
          } & UIMessageChunk
          const metadata = options?.messageMetadata?.({
            part: {
              ...rest,
              ...(chunk.type === "finish"
                ? { totalUsage: { inputTokens: 1200, outputTokens: 80 } }
                : {}),
            },
          })
          return (metadata ? { ...rest, messageMetadata: metadata } : rest) as UIMessageChunk
        })
      ),
  }
}

async function collect<T>(stream: ReadableStream<T>) {
  const values: T[] = []
  const reader = stream.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return values
    values.push(value)
  }
}

export {
  chunksOf,
  collect,
  toHarnessResult,
  toStream,
  type AgentRecording,
  type RecordedChunk,
}
