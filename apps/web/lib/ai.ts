import type {
  ConnectConnectionAdapter,
  UIMessage as TanStackMessage,
} from "@tanstack/ai-client"
import { EventType } from "@tanstack/ai/client"
import type { ChatTransport, UIMessage, UIMessageChunk } from "ai"

export function getMessageText(message: Pick<UIMessage, "parts">) {
  return message.parts.reduce(
    (text, part) => (part.type === "text" ? text + part.text : text),
    ""
  )
}

// Examples replay recorded turns locally. Each connection owns its cursor so
// resetting one demo never cancels or advances a second instance.
type Turn = {
  role: "user" | "assistant"
  id: string
  text: string
  pause: number
}
type Timing = { delayMs: number }
function transcript<M, T>(
  format: (turn: Turn) => M,
  transport: (turns: Turn[], timing: Timing) => T
) {
  const turns: Turn[] = []
  let pause = 0
  function record(role: Turn["role"], text: string, id?: string) {
    turns.push({ role, text, id: id ?? `turn-${turns.length}`, pause })
    pause = 0
    return script
  }
  const script = {
    user: (text: string, options?: { id: string }) =>
      record("user", text, options?.id),
    assistant: (text: string) => record("assistant", text),
    sleep(ms: number) {
      pause += ms
      return script
    },
    get(count = turns.length) {
      return turns.slice(0, count).map(format)
    },
    next(messages: readonly unknown[]) {
      const turn = turns[messages.length]
      return turn?.role === "user" ? format(turn) : undefined
    },
    transport: (timing: Timing) => transport(turns, timing),
  }
  return script
}
async function* replay(turn: Turn, { delayMs }: Timing, signal?: AbortSignal) {
  if (turn.pause)
    await new Promise((resolve) => setTimeout(resolve, turn.pause))
  for (const token of turn.text.match(/\S+\s*|\s+/g) ?? []) {
    signal?.throwIfAborted()
    yield token
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs))
  }
}
export function createChat() {
  return transcript<UIMessage, ChatTransport<UIMessage>>(
    ({ id, role, text }) => ({ id, role, parts: [{ type: "text", text }] }),
    (turns, timing) => ({
      async reconnectToStream() {
        return null
      },
      async sendMessages({ messages, abortSignal }) {
        const turn = turns[messages.length]
        if (turn?.role !== "assistant")
          throw new Error("Missing recorded reply.")
        const id = turn.id
        async function* chunks(): AsyncGenerator<UIMessageChunk> {
          yield { type: "start", messageId: id }
          yield { type: "text-start", id }
          for await (const delta of replay(turn, timing, abortSignal))
            yield { type: "text-delta", id, delta }
          yield { type: "text-end", id }
          yield { type: "finish" }
        }
        const stream = chunks()
        return new ReadableStream({
          async pull(controller) {
            const result = await stream.next()
            if (result.done) controller.close()
            else controller.enqueue(result.value)
          },
          async cancel() {
            await stream.return(undefined)
          },
        })
      },
    })
  )
}
export function createTanStackChat() {
  return transcript<TanStackMessage, ConnectConnectionAdapter>(
    ({ id, role, text }) => ({
      id,
      role,
      parts: [{ type: "text", content: text }],
    }),
    (turns, timing) => ({
      async *connect(messages, _data, signal, context) {
        const turn = turns[messages.length]
        if (turn?.role !== "assistant")
          throw new Error("Missing recorded reply.")
        const ids = {
          threadId: context?.threadId ?? "demo",
          runId: context?.runId ?? turn.id,
        }
        const messageId = turn.id
        yield { type: EventType.RUN_STARTED, ...ids }
        yield {
          type: EventType.TEXT_MESSAGE_START,
          messageId,
          role: "assistant",
        }
        for await (const delta of replay(turn, timing, signal))
          yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta }
        yield { type: EventType.TEXT_MESSAGE_END, messageId }
        yield { type: EventType.RUN_FINISHED, ...ids, finishReason: "stop" }
      },
    })
  )
}
