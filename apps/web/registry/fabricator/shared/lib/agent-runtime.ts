// Server only. Runs coding agents on this machine for `useAgentChat`: each
// chat gets a harness session in the workspace, each turn streams as an
// agent UI message, and chats are saved as JSON. It holds no credentials;
// each agent uses the login its own CLI already has (see agent-presets).
//
//   const runtime = createAgentRuntime({
//     workspace: process.cwd(),
//     basePath: "/api/agent",
//   })
//   export const GET = (request: Request) => runtime.handle(request)
//   export const POST = GET
//
// Or on its own: `bun lib/agent-runtime-serve.ts`, or `startAgentRuntime()`
// from an Electron main process. It listens on loopback only.
//
// Routes:
//   GET  /agents              the agents, and whether each CLI is installed
//   GET  /chats               saved chats, newest first
//   POST /chat                a turn: a new message, or an approval answer
//   GET  /chat/:id            a saved chat
//   GET  /chat/:id/stream     the running turn, from its start (resume)
//   POST /chat/:id/stop       stops the running turn
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { createServer, type IncomingMessage } from "node:http"
import { homedir } from "node:os"
import path from "node:path"
import { HarnessAgent } from "@ai-sdk/harness/agent"
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessageChunk,
  type UIMessageStreamWriter,
} from "ai"
import { createLocalSandbox } from "ai-sdk-sandbox-local"

import { AGENT_PRESETS, type AgentPreset, findCommand } from "./agent-presets"
import { type AgentUIMessage, toAgentUIMessageStream } from "./agent-stream"

/** How far an agent may go without asking. */
type AgentMode = "ask" | "edit" | "full"

const MODES: Record<
  AgentMode,
  {
    name: string
    description: string
    permission: "allow-reads" | "allow-edits" | "allow-all"
  }
> = {
  ask: {
    name: "Ask first",
    description: "Asks before every change",
    permission: "allow-reads",
  },
  edit: {
    name: "Auto-edit",
    description: "Edits files, asks for commands",
    permission: "allow-edits",
  },
  full: {
    name: "Full access",
    description: "Runs anything without asking",
    permission: "allow-all",
  },
}

type AgentRuntimeOptions = {
  /** The folder the agents work in. */
  workspace: string
  /** Which agents to offer. Every preset by default. */
  agents?: readonly AgentPreset[]
  /** Where chats are saved. `~/.fabricator/agent-runtime` by default. */
  dataDirectory?: string
  /**
   * Browser origins allowed to call the runtime. Any loopback origin by
   * default; requests from other origins are refused before they run.
   */
  origins?: readonly string[]
  /** The mode a chat starts in. `ask` by default. */
  defaultMode?: AgentMode
  /** Where the routes start when the runtime shares a server: `/api/agent`. */
  basePath?: string
  /**
   * Host names the runtime answers to. Loopback only by default, which keeps
   * other sites out through DNS rebinding.
   */
  hosts?: readonly string[]
}

type SavedChat = {
  id: string
  agent: string
  mode: AgentMode
  title?: string
  updatedAt: number
  messages: AgentUIMessage[]
}

/** A turn in flight: its chunks so far, for a client that reconnects. */
type Turn = {
  controller: AbortController
  chunks: UIMessageChunk[]
  listeners: Set<() => void>
  done: boolean
}

type ChatSession = {
  agent: string
  mode: AgentMode
  harness: HarnessAgent
  session: Awaited<ReturnType<HarnessAgent["createSession"]>>
  sandbox: { destroy: () => PromiseLike<void> }
}

type ChatRequestBody = {
  id?: unknown
  messages?: unknown
  agent?: unknown
  mode?: unknown
}

const CHAT_ID = /^[\w-]{1,128}$/
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"])

/** What the harness asks a sandbox for to reach a port inside it. */
type PortOptions = { port: number; protocol?: "http" | "https" | "ws" }

function isLoopbackOrigin(origin: string) {
  try {
    return LOOPBACK_HOSTS.has(new URL(origin).hostname)
  } catch {
    return false
  }
}

function json(body: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers)
  if (!headers.has("content-type")) {
    headers.set("content-type", "application/json")
  }
  return new Response(JSON.stringify(body), { ...init, headers })
}

/** The text of a user message, which is the prompt a harness turn takes. */
function getPromptText(message: AgentUIMessage | undefined) {
  return (message?.parts ?? [])
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join("\n\n")
}

/** Waits for a stopped turn to end, for at most `ms`. */
function settles(turn: Turn, ms = 5000) {
  return new Promise<boolean>((resolve) => {
    if (turn.done) return resolve(true)
    const timer = setTimeout(() => {
      turn.listeners.delete(check)
      resolve(false)
    }, ms)
    const check = () => {
      if (!turn.done) return
      clearTimeout(timer)
      turn.listeners.delete(check)
      resolve(true)
    }
    turn.listeners.add(check)
  })
}

/** A stream that replays a turn's chunks so far, then follows it. */
function followTurn(turn: Turn) {
  let index = 0
  let listener: (() => void) | undefined
  return new ReadableStream<UIMessageChunk>({
    start(controller) {
      const flush = () => {
        for (const chunk of turn.chunks.slice(index)) controller.enqueue(chunk)
        index = turn.chunks.length
        if (turn.done) {
          if (listener) turn.listeners.delete(listener)
          controller.close()
        }
      }
      listener = flush
      turn.listeners.add(flush)
      flush()
    },
    cancel() {
      if (listener) turn.listeners.delete(listener)
    },
  })
}

/** One error a client can show: a notice and the error itself. */
function writeError(
  writer: UIMessageStreamWriter,
  message: string,
  notice?: { code: string; command?: string }
) {
  if (notice) {
    writer.write({
      type: "data-agent-notice",
      data: { severity: "error", message, ...notice },
    })
  }
  writer.write({ type: "error", errorText: message })
}

function errorStream(
  message: string,
  notice?: { code: string; command?: string }
) {
  return createUIMessageStream({
    execute: ({ writer }) => writeError(writer, message, notice),
  })
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error)

/** Resolves when `signal` aborts: what a stopped start races against. */
function whenAborted(signal: AbortSignal) {
  return new Promise<undefined>((resolve) => {
    if (signal.aborted) resolve(undefined)
    signal.addEventListener("abort", () => resolve(undefined), { once: true })
  })
}

/** How long a session may take to open before the chat says it's starting. */
const SLOW_START_MS = 2000

function createAgentRuntime({
  workspace,
  agents = AGENT_PRESETS,
  dataDirectory = path.join(homedir(), ".fabricator", "agent-runtime"),
  origins,
  defaultMode = "ask",
  basePath = "",
  hosts,
}: AgentRuntimeOptions) {
  const base = basePath.replace(/\/+$/, "")
  const chats = new Map<string, ChatSession>()
  // Each chat's latest turn, kept from before its session opens, so stop and
  // resume work while the agent starts.
  const turns = new Map<string, Turn>()
  const chatsDirectory = path.join(dataDirectory, "chats")
  const findAgent = (id: unknown) =>
    agents.find((agent) => agent.id === id) ?? agents[0]

  const isAllowedOrigin = (origin: string) =>
    origins ? origins.includes(origin) : isLoopbackOrigin(origin)

  const isAllowedHost = (host: string) =>
    LOOPBACK_HOSTS.has(host) || (hosts?.includes(host) ?? false)

  const corsHeaders = (origin: string | null): Record<string, string> =>
    origin && isAllowedOrigin(origin)
      ? {
          "access-control-allow-origin": origin,
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "content-type",
          vary: "origin",
        }
      : {}

  async function save(chat: SavedChat) {
    await mkdir(chatsDirectory, { recursive: true })
    await writeFile(
      path.join(chatsDirectory, `${chat.id}.json`),
      JSON.stringify(chat)
    )
  }

  async function load(id: string): Promise<SavedChat | undefined> {
    try {
      return JSON.parse(
        await readFile(path.join(chatsDirectory, `${id}.json`), "utf8")
      ) as SavedChat
    } catch {
      return undefined
    }
  }

  async function listChats() {
    const names = await readdir(chatsDirectory).catch(() => [] as string[])
    const saved = await Promise.all(
      names
        .filter((name) => name.endsWith(".json"))
        .map((name) => load(name.slice(0, -".json".length)))
    )
    return saved
      .flatMap((chat) =>
        chat
          ? [
              {
                id: chat.id,
                agent: chat.agent,
                title: chat.title,
                updatedAt: chat.updatedAt,
              },
            ]
          : []
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)
  }

  async function closeSession(id: string) {
    const chat = chats.get(id)
    if (!chat) return
    chats.delete(id)
    const session = chat.session as {
      destroy?: () => PromiseLike<unknown>
      stop?: () => PromiseLike<unknown>
    }
    await Promise.resolve(session.destroy?.() ?? session.stop?.()).catch(
      () => undefined
    )
    await Promise.resolve(chat.sandbox.destroy()).catch(() => undefined)
  }

  /** The chat's live session, started for the agent and mode it asks for. */
  async function openSession(id: string, preset: AgentPreset, mode: AgentMode) {
    const current = chats.get(id)
    if (current && current.agent === preset.id && current.mode === mode) {
      return current
    }
    // A different agent or mode starts over: sessions belong to one agent.
    await closeSession(id)
    const harness = new HarnessAgent({
      harness: preset.createHarness(),
      permissionMode: MODES[mode].permission,
      // The workspace itself, not a folder per session inside it.
      sandboxConfig: { workDir: "." },
    })
    const sandbox = await createLocalSandbox({ cwd: workspace }).createSession(
      {}
    )
    // ai-sdk-sandbox-local 0.1 types its session against harness 1 (so it
    // reads as `any` here) and predates `getPortEndpoint`, which the harness
    // now calls; it resolves to the same loopback URL.
    const network = sandbox as {
      getPortEndpoint?: (options: PortOptions) => Promise<{ url: string }>
      getPortUrl: (options: PortOptions) => Promise<string>
    }
    network.getPortEndpoint ??= async (options) => ({
      url: await network.getPortUrl(options),
    })
    const session = await harness.createSession({ sandboxSession: sandbox })
    const chat: ChatSession = {
      agent: preset.id,
      mode,
      harness,
      session,
      sandbox,
    }
    chats.set(id, chat)
    return chat
  }

  async function startTurn(body: ChatRequestBody) {
    const id = typeof body.id === "string" ? body.id : undefined
    const messages = Array.isArray(body.messages)
      ? (body.messages as AgentUIMessage[])
      : undefined
    if (!id || !CHAT_ID.test(id) || !messages?.length) {
      return json(
        { error: "Send a chat id and its messages." },
        { status: 400 }
      )
    }
    const preset = findAgent(body.agent)
    if (!preset)
      return json({ error: "No agents are set up." }, { status: 400 })
    const mode: AgentMode =
      typeof body.mode === "string" && body.mode in MODES
        ? (body.mode as AgentMode)
        : defaultMode
    const running = turns.get(id)
    if (running && !running.done) {
      // A stopped turn is about to end; a running one has to be stopped first.
      if (!running.controller.signal.aborted || !(await settles(running))) {
        return json({ error: "A turn is already running." }, { status: 409 })
      }
    }
    if (!findCommand(preset.command)) {
      return createUIMessageStreamResponse({
        stream: errorStream(`${preset.name} isn't installed on this machine.`, {
          code: "not-installed",
        }),
      })
    }

    // Saved before the reply, so a client that loads the chat mid-turn has
    // the message being answered, then resumes the reply from its stream.
    const title =
      (await load(id))?.title ?? getPromptText(messages[0]).slice(0, 80)
    await save({
      id,
      agent: preset.id,
      mode,
      title,
      updatedAt: Date.now(),
      messages,
    })

    const last = messages.at(-1)!
    const controller = new AbortController()
    const turn: Turn = {
      controller,
      chunks: [],
      listeners: new Set(),
      done: false,
    }
    turns.set(id, turn)
    const notify = () => {
      for (const listener of turn.listeners) listener()
    }

    // The response starts now and the turn runs inside it: the first time,
    // a session takes minutes to open while the harness installs the agent,
    // longer than a client waits for an answer.
    const stream = createUIMessageStream({
      execute: async ({ writer }) => {
        const opening = openSession(id, preset, mode)
        // A stop doesn't wait for the start; the session stays for the next turn.
        opening.catch(() => undefined)
        const slow = setTimeout(() => {
          writer.write({
            type: "data-agent-notice",
            data: {
              severity: "info",
              code: "starting",
              message: `Starting ${preset.name}. Its first start installs it, which can take a few minutes.`,
            },
          })
        }, SLOW_START_MS)
        let chat: ChatSession | undefined
        try {
          chat = await Promise.race([opening, whenAborted(controller.signal)])
        } catch (error) {
          writeError(
            writer,
            `${preset.name} couldn't start: ${messageOf(error)}`
          )
          return
        } finally {
          clearTimeout(slow)
        }
        if (!chat) {
          writer.write({ type: "abort" })
          return
        }
        const result = await chat.harness.stream({
          session: chat.session,
          abortSignal: controller.signal,
          // A new message is the turn's prompt: the agent keeps its own
          // history. An answered approval continues the turn that asked.
          ...(last.role === "user"
            ? { prompt: getPromptText(last) }
            : { messages: await convertToModelMessages(messages) }),
        } as Parameters<HarnessAgent["stream"]>[0])
        writer.merge(
          toAgentUIMessageStream(result, {
            agent: preset.id,
            agentName: preset.name,
            mode,
            signIn: preset.signIn,
            originalMessages: messages,
            onFinish: async ({ messages: finished }) => {
              await save({
                id,
                agent: preset.id,
                mode,
                title,
                updatedAt: Date.now(),
                messages: finished,
              })
            },
          })
        )
      },
      onError: messageOf,
    })
    const [forClient, forResume] = stream.tee()
    void (async () => {
      const reader = forResume.getReader()
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          turn.chunks.push(value)
          notify()
        }
      } finally {
        turn.done = true
        notify()
      }
    })()
    return createUIMessageStreamResponse({ stream: forClient })
  }

  async function route(request: Request): Promise<Response> {
    const url = new URL(request.url)
    if (base && url.pathname !== base && !url.pathname.startsWith(`${base}/`)) {
      return json({ error: "Not found." }, { status: 404 })
    }
    const pathname = url.pathname.slice(base.length) || "/"
    const parts = pathname.split("/").filter(Boolean)

    if (request.method === "GET" && pathname === "/agents") {
      return json({
        agents: agents.map((agent) => ({
          id: agent.id,
          name: agent.name,
          command: agent.command,
          signIn: agent.signIn,
          installed: findCommand(agent.command) !== undefined,
        })),
        modes: Object.entries(MODES).map(([id, mode]) => ({
          id,
          name: mode.name,
          description: mode.description,
        })),
        defaultMode,
      })
    }
    if (request.method === "GET" && pathname === "/chats") {
      return json({ chats: await listChats() })
    }
    if (request.method === "POST" && pathname === "/chat") {
      return startTurn((await request.json()) as ChatRequestBody)
    }
    if (parts[0] === "chat" && parts[1] && CHAT_ID.test(parts[1])) {
      const id = parts[1]
      if (request.method === "GET" && parts.length === 2) {
        const saved = await load(id)
        return saved
          ? json(saved)
          : json({ error: "No such chat." }, { status: 404 })
      }
      if (request.method === "GET" && parts[2] === "stream") {
        const turn = turns.get(id)
        if (!turn || turn.done) return new Response(null, { status: 204 })
        return createUIMessageStreamResponse({ stream: followTurn(turn) })
      }
      if (request.method === "POST" && parts[2] === "stop") {
        turns.get(id)?.controller.abort()
        return new Response(null, { status: 204 })
      }
    }
    return json({ error: "Not found." }, { status: 404 })
  }

  return {
    /** Answers one request: a fetch handler for Bun, Next.js or Electron. */
    async handle(request: Request): Promise<Response> {
      // A page on another site that resolves its name to this machine
      // (DNS rebinding) reaches the runtime under that name: refuse it.
      if (!isAllowedHost(new URL(request.url).hostname)) {
        return json({ error: "Host not allowed." }, { status: 403 })
      }
      const origin = request.headers.get("origin")
      // Refuse other sites before anything runs: CORS alone would only hide
      // the answer, not stop the agent.
      if (origin && !isAllowedOrigin(origin)) {
        return json({ error: "Origin not allowed." }, { status: 403 })
      }
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsHeaders(origin) })
      }
      const response = await route(request).catch((error: unknown) =>
        json(
          { error: error instanceof Error ? error.message : String(error) },
          { status: 500 }
        )
      )
      for (const [key, value] of Object.entries(corsHeaders(origin))) {
        response.headers.set(key, value)
      }
      return response
    },
    /** Stops every running turn and agent process. */
    async close() {
      for (const turn of turns.values()) turn.controller.abort()
      await Promise.all([...chats.keys()].map((id) => closeSession(id)))
    },
    /** Forgets a chat: its session and its saved file. */
    async deleteChat(id: string) {
      if (!CHAT_ID.test(id)) return
      turns.get(id)?.controller.abort()
      turns.delete(id)
      await closeSession(id)
      await rm(path.join(chatsDirectory, `${id}.json`), { force: true })
    },
  }
}

type AgentRuntime = ReturnType<typeof createAgentRuntime>

async function toRequest(message: IncomingMessage, origin: string) {
  const chunks: Uint8Array[] = []
  if (message.method !== "GET" && message.method !== "HEAD") {
    for await (const chunk of message) chunks.push(chunk as Uint8Array)
  }
  return new Request(new URL(message.url ?? "/", origin), {
    method: message.method,
    headers: message.headers as Record<string, string>,
    ...(chunks.length > 0 ? { body: Buffer.concat(chunks) } : {}),
  })
}

/**
 * Serves the runtime on loopback with node:http, which Bun, Node and
 * Electron's main process all run. Requests must name this machine (or one of
 * `hosts`) as the host, which keeps other sites out through DNS rebinding.
 */
async function startAgentRuntime({
  port = 4111,
  ...options
}: AgentRuntimeOptions & {
  /** `0` takes a free port; `url` says which. */
  port?: number
}) {
  const runtime = createAgentRuntime(options)
  let origin = `http://127.0.0.1:${port}`
  const server = createServer((incoming, outgoing) => {
    const host = (incoming.headers.host ?? "").replace(/:\d+$/, "")
    if (!LOOPBACK_HOSTS.has(host) && !options.hosts?.includes(host)) {
      outgoing.writeHead(403).end()
      return
    }
    void (async () => {
      const response = await runtime.handle(await toRequest(incoming, origin))
      outgoing.writeHead(
        response.status,
        Object.fromEntries(response.headers.entries())
      )
      if (!response.body) {
        outgoing.end()
        return
      }
      const reader = response.body.getReader()
      incoming.on("close", () => void reader.cancel().catch(() => undefined))
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        outgoing.write(value)
      }
      outgoing.end()
    })().catch(() => {
      if (!outgoing.headersSent) outgoing.writeHead(500)
      outgoing.end()
    })
  })
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject)
    server.listen(port, "127.0.0.1", resolve)
  })
  const address = server.address()
  if (address && typeof address === "object") {
    origin = `http://127.0.0.1:${address.port}`
  }
  const close = async () => {
    await runtime.close()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
  return { url: origin, runtime, close }
}

export {
  createAgentRuntime,
  startAgentRuntime,
  type AgentMode,
  type AgentRuntime,
  type AgentRuntimeOptions,
  type SavedChat,
}
