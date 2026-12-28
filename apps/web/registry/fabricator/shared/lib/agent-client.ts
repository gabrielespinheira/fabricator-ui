// The client half of the agent runtime: the transport `useChat` sends turns
// through, and a transport that replays a recorded turn for previews and
// tests. `useAgentChat` puts them together with the Thread.
import {
  type ChatTransport,
  DefaultChatTransport,
  type UIMessage,
  type UIMessageChunk,
} from "ai"

import type { AgentDataParts, AgentMetadata } from "./agent-ui-message"

type AgentUIMessage = UIMessage<AgentMetadata, AgentDataParts>

/** Where `startAgentRuntime` listens unless told otherwise. */
const AGENT_RUNTIME_URL = "http://127.0.0.1:4111"

/** What the runtime offers, from `GET /agents`. */
type AgentRuntimeInfo = {
  agents: {
    id: string
    name: string
    command: string
    signIn: string
    installed: boolean
  }[]
  modes: { id: string; name: string; description: string }[]
  defaultMode: string
}

type AgentTransportOptions = {
  /** The runtime's address: `http://127.0.0.1:4111`. */
  url: string
  /** Read on each turn: the agent and mode the chat runs. */
  getSettings?: () => { agent?: string; mode?: string }
  /**
   * The `fetch` to send with: `expo/fetch` on a React Native app that keeps
   * React Native's own, which can't stream.
   */
  fetch?: typeof globalThis.fetch
}

const trimUrl = (url: string) => url.replace(/\/+$/, "")

function readChatId(body: unknown) {
  if (typeof body !== "string") return
  try {
    const { id } = JSON.parse(body) as { id?: unknown }
    return typeof id === "string" ? id : undefined
  } catch {
    return undefined
  }
}

/** Sends turns to the runtime; reconnects to a running one on resume. */
function createAgentTransport({
  url,
  getSettings,
  fetch,
}: AgentTransportOptions): ChatTransport<AgentUIMessage> {
  const base = trimUrl(url)
  const send = fetch ?? globalThis.fetch
  // Stopping a reply aborts its request; the runtime stops the turn too.
  const sendAndStop: typeof globalThis.fetch = (input, init) => {
    const chatId = readChatId(init?.body)
    if (chatId && init?.signal) {
      init.signal.addEventListener(
        "abort",
        () => void stopAgentTurn(base, chatId, send),
        { once: true }
      )
    }
    return send(input, init)
  }
  return new DefaultChatTransport<AgentUIMessage>({
    api: `${base}/chat`,
    fetch: sendAndStop,
    prepareSendMessagesRequest: ({ id, messages, body }) => ({
      body: { ...body, ...getSettings?.(), id, messages },
    }),
    prepareReconnectToStreamRequest: ({ id }) => ({
      api: `${base}/chat/${encodeURIComponent(id)}/stream`,
    }),
  })
}

/** Stops the chat's running turn on the runtime, not only its connection. */
async function stopAgentTurn(
  url: string,
  chatId: string,
  fetch: typeof globalThis.fetch = globalThis.fetch
) {
  await fetch(`${trimUrl(url)}/chat/${encodeURIComponent(chatId)}/stop`, {
    method: "POST",
  }).catch(() => undefined)
}

/** The agents and modes the runtime offers, or nothing when it's not running. */
async function readAgentRuntime(
  url: string,
  fetch: typeof globalThis.fetch = globalThis.fetch
): Promise<AgentRuntimeInfo | undefined> {
  try {
    const response = await fetch(`${trimUrl(url)}/agents`)
    return response.ok
      ? ((await response.json()) as AgentRuntimeInfo)
      : undefined
  } catch {
    return undefined
  }
}

/** A recorded request: its chunks and when each arrived, in milliseconds. */
type AgentReplayRequest = {
  chunks: readonly { t: number; chunk?: UIMessageChunk }[]
  /**
   * Plays only after the person allows (`true`) or denies (`false`) a
   * request, so a turn that asks can carry both endings.
   */
  approved?: boolean
}

type AgentReplayOptions = {
  /** Plays faster (2) or slower (0.5) than recorded. */
  speed?: number
  /** The longest wait between two chunks, so a slow agent stays watchable. */
  maxGap?: number
}

/** How the person answered the approval the last reply asked for, if any. */
function readApprovalAnswer(messages: readonly AgentUIMessage[]) {
  const last = messages.at(-1)
  if (last?.role !== "assistant") return undefined
  for (const part of last.parts) {
    const { state, approval } = part as {
      state?: string
      approval?: { approved?: boolean }
    }
    if (state === "approval-responded") return approval?.approved
  }
  return undefined
}

/**
 * A transport that plays recorded requests in order, one per `sendMessages`,
 * then starts over. An answered approval is a request too, so a turn that
 * asks plays on once the person answers, with the ending recorded for their
 * answer. Stop ends the replay as a stopped turn does.
 */
function createReplayTransport(
  requests: readonly AgentReplayRequest[],
  { speed = 1, maxGap = 600 }: AgentReplayOptions = {}
): ChatTransport<AgentUIMessage> {
  let next = 0
  // The first request from `next` on, wrapping, that fits the answer.
  const pick = (answer: boolean | undefined) => {
    for (let offset = 0; offset < requests.length; offset += 1) {
      const index = (next + offset) % requests.length
      const request = requests[index]
      if (request?.approved === undefined || request.approved === answer) {
        next = index + 1
        return request
      }
    }
    return undefined
  }
  return {
    sendMessages: async ({ abortSignal, messages }) => {
      const request = pick(readApprovalAnswer(messages))
      let timer: ReturnType<typeof setTimeout> | undefined
      return new ReadableStream<UIMessageChunk>({
        start(controller) {
          let index = 0
          const finish = () => {
            if (timer) clearTimeout(timer)
            abortSignal?.removeEventListener("abort", onAbort)
          }
          const onAbort = () => {
            finish()
            controller.enqueue({ type: "abort" })
            controller.close()
          }
          abortSignal?.addEventListener("abort", onAbort, { once: true })
          const play = () => {
            const entry = request?.chunks[index]
            if (!entry) {
              finish()
              controller.close()
              return
            }
            index += 1
            if (entry.chunk) controller.enqueue(entry.chunk)
            const following = request.chunks[index]
            const gap = following
              ? Math.min(maxGap, Math.max(0, following.t - entry.t) / speed)
              : 0
            timer = setTimeout(play, gap)
          }
          play()
        },
        cancel() {
          if (timer) clearTimeout(timer)
        },
      })
    },
    reconnectToStream: async () => null,
  }
}

export {
  AGENT_RUNTIME_URL,
  createAgentTransport,
  createReplayTransport,
  readAgentRuntime,
  stopAgentTurn,
  type AgentReplayOptions,
  type AgentReplayRequest,
  type AgentRuntimeInfo,
  type AgentTransportOptions,
  type AgentUIMessage,
}
