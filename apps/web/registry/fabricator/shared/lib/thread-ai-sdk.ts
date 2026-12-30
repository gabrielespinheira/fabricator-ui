// The AI SDK's useChat as a ThreadController. The SDK keeps one list of
// messages, so this keeps what a thread adds: the versions retry and edit
// leave behind, a queue for messages typed while a reply runs, the draft
// handed back, feedback and each step's times. No React here, so it's
// tested in Node against a fake chat; `useAiSdkThread` subscribes to it.

import {
  type AiSdkChatStatus,
  type AiSdkMessage,
  type AiSdkPart,
  fromAiSdkMessage,
  type FromAiSdkOptions,
} from "./chain-of-thought-ai-sdk"
import {
  type ChainRun,
  findStep,
  getChainAnswerOutput,
  withChainTiming,
} from "./chain-of-thought-model"
import type { MessageFeedback } from "./message-actions-model"
import {
  getDraftInput,
  joinThreadInputs,
  type ThreadAttachment,
  type ThreadController,
  type ThreadEditMode,
  type ThreadInput,
  type ThreadMessage,
  type ThreadQueuedMessage,
  type ThreadReplyMeta,
  type ThreadStatus,
} from "./thread-model"

/** The parts of `useChat`'s result the thread reads, structurally. */
type AiSdkChat = {
  messages: readonly AiSdkMessage[]
  status: AiSdkChatStatus
  error?: { message: string } | null
  sendMessage: (message: {
    text: string
    files?: readonly AiSdkFile[]
    metadata?: unknown
  }) => unknown
  regenerate: (options?: { messageId?: string }) => unknown
  stop: () => unknown
  setMessages: (messages: AiSdkMessage[]) => unknown
  addToolApprovalResponse?: (response: {
    id: string
    approved: boolean
    reason?: string
  }) => unknown
  addToolOutput?: (output: {
    tool: string
    toolCallId: string
    output: unknown
  }) => unknown
  resumeStream?: () => unknown
  clearError?: () => unknown
}

type AiSdkFile = {
  type: "file"
  mediaType: string
  filename?: string
  url: string
}

/** A whole conversation as it once was: the list the SDK held. */
type AiSdkVersion = readonly AiSdkMessage[]

type AiSdkThreadOptions = Pick<FromAiSdkOptions, "kinds"> & {
  /** Saved versions, to keep them past a reload with `onVersionsChange`. */
  versions?: readonly AiSdkVersion[]
  onVersionsChange?: (versions: readonly AiSdkVersion[]) => void
  /** Queue messages typed while a reply runs. Default `true`. */
  queue?: boolean
  /** Which messages offer Retry. All by default. */
  canRetry?: (message: ThreadMessage) => boolean
  /** Which of the person's messages offer Edit. All by default. */
  canEdit?: (message: ThreadMessage) => boolean
  /** `rewind` keeps no versions of what an edit or a retry replaces. */
  editMode?: ThreadEditMode
  onFeedback?: (messageId: string, value: MessageFeedback) => void
  loadEarlier?: () => void
  /** The message's text as the SDK should get it, with your mentions or context. */
  toMessage?: (input: ThreadInput) => Parameters<AiSdkChat["sendMessage"]>[0]
  now?: () => number
  createId?: () => string
}

// ── Versions ────────────────────────────────────────────────────────────────

const ids = (messages: readonly AiSdkMessage[]) =>
  messages.map((message) => message.id)

function startsWith(list: readonly string[], prefix: readonly string[]) {
  return (
    prefix.length <= list.length &&
    prefix.every((id, index) => list[index] === id)
  )
}

/**
 * Keeps a version. One that only extends another replaces it, so a reply
 * saved mid-stream and again once done is one version, and the newest saved
 * goes last.
 */
function saveAiSdkVersion(
  versions: readonly AiSdkVersion[],
  messages: AiSdkVersion
): readonly AiSdkVersion[] {
  if (messages.length === 0) return versions
  const path = ids(messages)
  const kept = versions.filter((version) => !startsWith(path, ids(version)))
  const isCovered = kept.some((version) => startsWith(ids(version), path))
  return isCovered
    ? kept.map((version) =>
        startsWith(ids(version), path)
          ? [...messages, ...version.slice(messages.length)]
          : version
      )
    : [...kept, messages]
}

/** The versions of the message at `index`: the ids seen there after the same start. */
function getAiSdkSiblings(
  versions: readonly AiSdkVersion[],
  messages: AiSdkVersion,
  index: number
) {
  const prefix = ids(messages.slice(0, index))
  const siblings: string[] = []
  for (const version of [...versions, messages]) {
    const id = version[index]?.id
    if (id === undefined || siblings.includes(id)) continue
    if (startsWith(ids(version), prefix)) siblings.push(id)
  }
  return siblings
}

/**
 * The list to show for another version of the message at `index`: the
 * newest saved one that holds it, so a branch returns where it was left.
 */
function pickAiSdkVersion(
  versions: readonly AiSdkVersion[],
  messages: AiSdkVersion,
  index: number,
  siblingId: string
): AiSdkVersion | undefined {
  const prefix = ids(messages.slice(0, index))
  return [...versions, messages]
    .reverse()
    .find(
      (version) =>
        version[index]?.id === siblingId && startsWith(ids(version), prefix)
    )
}

// ── Messages ────────────────────────────────────────────────────────────────

function getText(message: AiSdkMessage) {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("")
}

function getAttachments(message: AiSdkMessage): ThreadAttachment[] {
  return message.parts
    .filter((part) => part.type === "file")
    .map((part, index) => ({
      id: `${message.id}-file-${index}`,
      name:
        (typeof part.filename === "string" && part.filename) ||
        (typeof part.mediaType === "string" ? part.mediaType : "File"),
      ...(typeof part.mediaType === "string"
        ? { mediaType: part.mediaType }
        : {}),
      ...(typeof part.url === "string" ? { url: part.url } : {}),
    }))
}

/** What wrote a reply, from metadata that names it. */
function getMeta(message: AiSdkMessage): ThreadReplyMeta | undefined {
  const metadata = message.metadata as Record<string, unknown> | undefined
  if (typeof metadata !== "object" || metadata === null) return undefined
  const { model, provider, effort, costUsd } = metadata
  const meta = {
    ...(typeof model === "string" ? { model } : {}),
    ...(typeof provider === "string" ? { provider } : {}),
    ...(typeof effort === "string" ? { effort } : {}),
    ...(typeof costUsd === "number" ? { costUsd } : {}),
  }
  return Object.keys(meta).length > 0 ? meta : undefined
}

/** A picked file as a data URL, which reaches a server; a blob URL doesn't. */
function readFile(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () =>
      reject(reader.error ?? new Error("The file can't be read."))
    reader.readAsDataURL(file)
  })
}

const needsReading = ({ file, url }: ThreadAttachment) =>
  file !== undefined && (url === undefined || url.startsWith("blob:"))

function getToolName(part: AiSdkPart) {
  if (part.type === "dynamic-tool") {
    return typeof part.toolName === "string" ? part.toolName : "tool"
  }
  return part.type.slice("tool-".length)
}

function findToolPart(message: AiSdkMessage | undefined, toolCallId: string) {
  return message?.parts.find(
    (part) =>
      (part.type.startsWith("tool-") || part.type === "dynamic-tool") &&
      part.toolCallId === toolCallId
  )
}

/** The id `addToolApprovalResponse` takes: the approval's, or the call's. */
function getApprovalId(part: AiSdkPart, fallback: string) {
  const approval = part.approval as { id?: unknown } | undefined
  return typeof approval?.id === "string" ? approval.id : fallback
}

function isBusy(status: AiSdkChatStatus) {
  return status === "submitted" || status === "streaming"
}

// ── Store ───────────────────────────────────────────────────────────────────

type AiSdkThreadState = {
  versions: readonly AiSdkVersion[]
  queue: readonly ThreadQueuedMessage[]
  draft?: string
  draftInput?: ThreadInput
  feedback: Readonly<Record<string, MessageFeedback>>
}

type AiSdkThread = {
  getState: () => AiSdkThreadState
  subscribe: (listener: () => void) => () => void
  setOptions: (options: AiSdkThreadOptions) => void
  /** The thread for this render of the chat. */
  getController: (chat: AiSdkChat) => ThreadController
  /** Call when the chat's status changes: a settled reply sends the next queued message. */
  sync: (chat: AiSdkChat) => void
}

let fallbackId = 0

function createAiSdkThread(initial: AiSdkThreadOptions = {}): AiSdkThread {
  let options = initial
  let state: AiSdkThreadState = {
    versions: initial.versions ?? [],
    queue: [],
    feedback: {},
  }
  const listeners = new Set<() => void>()
  // Each reply's last run, so steps keep the times they were first seen.
  const runs = new Map<string, ChainRun>()
  let lastStatus: AiSdkChatStatus | undefined
  let pendingAfterStop: ThreadInput | undefined
  // Tools the person allowed for the rest of this chat.
  const alwaysAllowed = new Set<string>()

  const now = () => options.now?.() ?? Date.now()
  const createId = () =>
    options.createId?.() ?? `queued-${Date.now().toString(36)}-${fallbackId++}`

  const setState = (next: Partial<AiSdkThreadState>) => {
    const versionsChanged =
      next.versions !== undefined && next.versions !== state.versions
    state = { ...state, ...next }
    if (versionsChanged) options.onVersionsChange?.(state.versions)
    for (const listener of listeners) listener()
  }

  const toMessage = (input: ThreadInput) =>
    options.toMessage?.(input) ?? {
      text: input.text,
      ...(input.attachments?.some((attachment) => attachment.url)
        ? {
            files: input.attachments
              .filter((attachment) => attachment.url)
              .map((attachment) => ({
                type: "file" as const,
                mediaType: attachment.mediaType ?? "application/octet-stream",
                filename: attachment.name,
                url: attachment.url!,
              })),
          }
        : {}),
    }

  /** Sends a message, once the files picked for it are read. */
  const sendInput = (chat: AiSdkChat, input: ThreadInput) => {
    const { attachments } = input
    if (options.toMessage || !attachments?.some(needsReading)) {
      return void chat.sendMessage(toMessage(input))
    }
    return Promise.all(
      attachments.map(async (attachment) =>
        needsReading(attachment)
          ? { ...attachment, url: await readFile(attachment.file!) }
          : attachment
      )
    ).then((read) => {
      void chat.sendMessage(toMessage({ ...input, attachments: read }))
    })
  }

  /** Keeps what an edit or a retry replaces, unless the thread rewinds. */
  const saveVersion = (chat: AiSdkChat) => {
    if (options.editMode === "rewind") return
    setState({ versions: saveAiSdkVersion(state.versions, chat.messages) })
  }

  /** Stops the reply and hands queued messages back to the composer. */
  const interrupt = (chat: AiSdkChat) => {
    if (isBusy(chat.status)) void chat.stop()
    if (state.queue.length === 0) return
    const draft = getDraftInput(state)
    const queued = state.queue.map((entry) => entry.input)
    const input = joinThreadInputs(draft ? [draft, ...queued] : queued)
    setState({ queue: [], draft: input.text, draftInput: input })
  }

  const getMessages = (chat: AiSdkChat): ThreadMessage[] => {
    const { messages, status, error } = chat
    const seen = new Set<string>()
    const result = messages.map((message, index): ThreadMessage => {
      const siblings = getAiSdkSiblings(state.versions, messages, index)
      const branch = {
        index: Math.max(0, siblings.indexOf(message.id)),
        count: Math.max(1, siblings.length),
      }
      const parentId = index > 0 ? messages[index - 1]!.id : null
      const isLast = index === messages.length - 1
      if (message.role === "assistant") {
        seen.add(message.id)
        const next = fromAiSdkMessage(message, {
          kinds: options.kinds,
          status: isLast ? status : undefined,
          error: isLast ? error : null,
        })
        const run = withChainTiming(runs.get(message.id), next, now())
        runs.set(message.id, run)
        const feedback = state.feedback[message.id]
        const meta = getMeta(message)
        return {
          id: message.id,
          parentId,
          role: "assistant",
          run,
          ...(feedback ? { feedback } : {}),
          ...(meta ? { meta } : {}),
          branch,
        }
      }
      if (message.role === "user") {
        const attachments = getAttachments(message)
        // The last message waits for its reply, or failed to get one.
        const failed = isLast && status === "error"
        return {
          id: message.id,
          parentId,
          role: "user",
          text: getText(message),
          ...(attachments.length ? { attachments } : {}),
          status: failed
            ? "failed"
            : isLast && status === "submitted"
              ? "sending"
              : "sent",
          ...(failed && error ? { error: { message: error.message } } : {}),
          branch,
        }
      }
      return {
        id: message.id,
        parentId,
        role: "system",
        text: getText(message),
        branch,
      }
    })
    for (const id of runs.keys()) {
      if (
        !seen.has(id) &&
        !state.versions.some((v) => v.some((m) => m.id === id))
      ) {
        runs.delete(id)
      }
    }
    return result
  }

  const getStatus = (
    chat: AiSdkChat,
    messages: readonly ThreadMessage[]
  ): ThreadStatus => {
    if (chat.status === "error") return "error"
    const last = messages.at(-1)
    if (chat.status === "submitted") {
      // The reply has started once it holds a step.
      return last?.role === "assistant" && last.run.steps.length > 0
        ? "streaming"
        : "submitted"
    }
    if (chat.status === "streaming") return "streaming"
    return last?.role === "assistant" && last.run.status === "awaiting"
      ? "awaiting"
      : "ready"
  }

  const getController = (chat: AiSdkChat): ThreadController => {
    const messages = getMessages(chat)
    const status = getStatus(chat, messages)
    const indexOf = (id: string) =>
      chat.messages.findIndex((message) => message.id === id)
    const useQueue = options.queue !== false

    const controller: ThreadController = {
      messages,
      status,
      ...(state.draft !== undefined
        ? { draft: state.draft, draftInput: state.draftInput }
        : {}),
      ...(options.canRetry ? { canRetry: options.canRetry } : {}),
      ...(options.canEdit ? { canEdit: options.canEdit } : {}),
      ...(options.editMode ? { editMode: options.editMode } : {}),
      ...(useQueue ? { queue: state.queue } : {}),
      send: (input) => {
        if (!input.text.trim() && !input.attachments?.length) return
        if (isBusy(chat.status) || status === "awaiting") {
          if (!useQueue) return
          setState({ queue: [...state.queue, { id: createId(), input }] })
          return
        }
        if (chat.status === "error") void chat.clearError?.()
        return sendInput(chat, input)
      },
      stop: () => {
        if (isBusy(chat.status)) void chat.stop()
      },
      retry: (messageId) => {
        const index = indexOf(messageId)
        if (index < 0) return
        interrupt(chat)
        saveVersion(chat)
        void chat.clearError?.()
        const message = chat.messages[index]!
        if (message.role === "user") {
          // A message that never got a reply sends again.
          void chat.regenerate()
          return
        }
        void chat.regenerate({ messageId })
      },
      edit: (messageId, input) => {
        const index = indexOf(messageId)
        if (index < 0) return
        interrupt(chat)
        saveVersion(chat)
        void chat.clearError?.()
        // The edit is a new message after the same start, so the old one
        // stays as a version.
        void chat.setMessages(chat.messages.slice(0, index))
        void sendInput(chat, input)
      },
      selectBranch: (messageId, index) => {
        const at = indexOf(messageId)
        if (at < 0) return
        const siblings = getAiSdkSiblings(state.versions, chat.messages, at)
        const target = siblings[index]
        if (target === undefined || target === messageId) return
        interrupt(chat)
        const versions = saveAiSdkVersion(state.versions, chat.messages)
        const picked = pickAiSdkVersion(versions, chat.messages, at, target)
        if (!picked) return
        setState({ versions })
        void chat.setMessages([...picked])
      },
      respond: (messageId, stepId, response) => {
        const message = chat.messages.find((entry) => entry.id === messageId)
        const part = findToolPart(message, stepId)
        if (!part) return
        if (response.type === "approval") {
          if (response.approved && response.always) {
            alwaysAllowed.add(getToolName(part))
          }
          void chat.addToolApprovalResponse?.({
            id: getApprovalId(part, stepId),
            approved: response.approved,
            ...(response.reason ? { reason: response.reason } : {}),
          })
          return
        }
        void chat.addToolOutput?.({
          tool: getToolName(part),
          toolCallId: stepId,
          output:
            response.type === "answers"
              ? getChainAnswerOutput(
                  findStep(runs.get(messageId)?.steps ?? [], stepId),
                  response.answers,
                  response.skipped
                )
              : response.value,
        })
      },
      ...(chat.resumeStream
        ? { resume: () => void chat.resumeStream?.() }
        : {}),
      ...(options.loadEarlier ? { loadEarlier: options.loadEarlier } : {}),
      takeDraft: () => {
        if (state.draft !== undefined) {
          setState({ draft: undefined, draftInput: undefined })
        }
      },
      feedback: (messageId, value) => {
        setState({ feedback: { ...state.feedback, [messageId]: value } })
        options.onFeedback?.(messageId, value)
      },
      ...(useQueue
        ? {
            removeQueued: (id: string) =>
              setState({
                queue: state.queue.filter((queued) => queued.id !== id),
              }),
            sendQueuedNow: (id: string) => {
              const queued = state.queue.find((entry) => entry.id === id)
              if (!queued) return
              setState({
                queue: state.queue.filter((entry) => entry.id !== id),
              })
              if (!isBusy(chat.status)) {
                void sendInput(chat, queued.input)
                return
              }
              // Sent once the stopped reply settles, ahead of the queue.
              pendingAfterStop = queued.input
              void chat.stop()
            },
            recallQueued: () => {
              const last = state.queue.at(-1)
              if (!last) return
              setState({
                queue: state.queue.slice(0, -1),
                draft: last.input.text,
                draftInput: last.input,
              })
            },
          }
        : {}),
    }
    // Nothing is kept, so there is nothing to page through.
    if (options.editMode === "rewind") delete controller.selectBranch
    return controller
  }

  const sync = (chat: AiSdkChat) => {
    const was = lastStatus
    lastStatus = chat.status
    if (chat.status !== "ready" || was === undefined || !isBusy(was)) return
    if (pendingAfterStop) {
      const input = pendingAfterStop
      pendingAfterStop = undefined
      void sendInput(chat, input)
      return
    }
    // A reply that waits for the person holds the queue, unless every call
    // it asks about was allowed for the rest of the chat.
    const last = chat.messages.at(-1)
    if (last?.role === "assistant" && alwaysAllowed.size > 0) {
      const asking = last.parts.filter(
        (part) =>
          part.state === "approval-requested" &&
          (part.type === "dynamic-tool" || part.type.startsWith("tool-"))
      )
      if (
        asking.length > 0 &&
        asking.every((part) => alwaysAllowed.has(getToolName(part)))
      ) {
        for (const part of asking) {
          void chat.addToolApprovalResponse?.({
            id: getApprovalId(part, String(part.toolCallId)),
            approved: true,
          })
        }
        return
      }
    }
    if (last?.role === "assistant") {
      const run = fromAiSdkMessage(last, {
        kinds: options.kinds,
        status: "ready",
      })
      if (run.status === "awaiting") return
    }
    const [next, ...rest] = state.queue
    if (!next) return
    setState({ queue: rest })
    void sendInput(chat, next.input)
  }

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    setOptions: (next) => {
      options = next
      if (next.versions && next.versions !== state.versions) {
        state = { ...state, versions: next.versions }
      }
    },
    getController,
    sync,
  }
}

export {
  createAiSdkThread,
  getAiSdkSiblings,
  pickAiSdkVersion,
  saveAiSdkVersion,
  type AiSdkChat,
  type AiSdkFile,
  type AiSdkThread,
  type AiSdkThreadOptions,
  type AiSdkThreadState,
  type AiSdkVersion,
}
