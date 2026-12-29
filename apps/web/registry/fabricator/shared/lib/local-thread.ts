// A thread that runs in the app: the thread model's reducer plus the app's
// model call, with stop, retry, edit, the queue, approvals and history. No
// React here, so it's tested in Node and shared by web and native;
// `useLocalThread` subscribes to it.

import {
  applyChainEvent,
  type ChainRun,
  isChainRunLive,
} from "./chain-of-thought-model"
import type { MessageFeedback } from "./message-actions-model"
import {
  createThreadState,
  getThreadPath,
  isThreadBusy,
  reduceThread,
  type ThreadAction,
  type ThreadAssistantNode,
  type ThreadAuthor,
  type ThreadEditMode,
  type ThreadInput,
  type ThreadMessage,
  type ThreadMessageInit,
  type ThreadReplyMeta,
  type ThreadResponse,
  type ThreadState,
  type ThreadTree,
} from "./thread-model"

type LocalThreadRun = {
  /** The branch up to the person's message this reply answers. */
  messages: readonly ThreadMessage[]
  reply: ThreadAssistantNode
  /** Aborts when the person stops, edits, retries or sends a queued message now. */
  signal: AbortSignal
  /** Applies any chain adapter: `update((run, now) => applyAcpUpdate(run, event, now))`. */
  update: (change: (run: ChainRun, now: number) => ChainRun) => void
  /** Says what writes the reply: its model, how hard it thinks, what it cost. */
  setMeta: (meta: ThreadReplyMeta) => void
  /** Resolves when the person answers the approval or question on this step. */
  waitForResponse: (stepId: string) => Promise<ThreadResponse>
  /** The reply was stopped or failed and the person chose Continue. */
  continuing: boolean
}

type LocalThreadOptions = {
  /** The app's model call. A thrown error becomes the reply's error. */
  run: (context: LocalThreadRun) => Promise<void> | void
  /** A saved thread: its tree, or its messages oldest first. */
  initial?: { tree?: ThreadTree; messages?: readonly ThreadMessageInit[] }
  /** Older messages, for Load earlier. */
  loadEarlier?: () => Promise<{
    messages: readonly ThreadMessageInit[]
    hasEarlier: boolean
  }>
  /** Whether older messages exist before `initial`. */
  hasEarlier?: boolean
  /** The tree changed, to store it. */
  onChange?: (tree: ThreadTree) => void
  /** Queue messages sent while a reply runs. Default `true`. */
  queue?: boolean
  /** Who writes the replies; a function picks per message, as `@Scout` does in a group. */
  author?: ThreadAuthor | ((input: ThreadInput) => ThreadAuthor | undefined)
  /** Which messages offer Retry. All by default. */
  canRetry?: (message: ThreadMessage) => boolean
  /** Which of the person's messages offer Edit. All by default. */
  canEdit?: (message: ThreadMessage) => boolean
  /** `rewind` drops what follows an edit or a retry, for agents that can't branch. */
  editMode?: ThreadEditMode
  /**
   * Hands a queued message to the reply that runs. With it, the queue offers
   * Steer; the reply shows what was added.
   */
  onSteer?: (input: ThreadInput, replyId: string) => void
  /** Feedback on a reply, to send on. */
  onFeedback?: (messageId: string, value: MessageFeedback) => void
  /** The clock, for tests. */
  now?: () => number
  /** New ids, for tests. */
  createId?: (prefix: "message" | "reply") => string
}

let lastId = 0
function defaultId(prefix: string) {
  lastId += 1
  return `${prefix}-${Date.now().toString(36)}-${lastId}`
}

function isAbort(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: unknown }).name === "AbortError"
  )
}

function abortError() {
  const error = new Error("Stopped")
  error.name = "AbortError"
  return error
}

function createLocalThread(initialOptions: LocalThreadOptions) {
  let options = initialOptions
  let state: ThreadState = createThreadState(options.initial)
  if (options.hasEarlier) {
    state = { ...state, history: { hasEarlier: true, loading: false } }
  }
  const listeners = new Set<() => void>()
  const runs = new Map<string, AbortController>()
  const waiters = new Map<string, (response: ThreadResponse) => void>()

  const now = () => (options.now ?? Date.now)()
  const createId = (prefix: "message" | "reply") =>
    (options.createId ?? defaultId)(prefix)

  function dispatch(action: ThreadAction) {
    const next = reduceThread(state, action, now())
    if (next === state) return
    const treeChanged = next.tree !== state.tree
    state = next
    if (treeChanged) options.onChange?.(state.tree)
    for (const listener of listeners) listener()
  }

  function authorFor(input?: ThreadInput) {
    const { author } = options
    if (typeof author !== "function") return author
    return input ? author(input) : undefined
  }

  function abortAll() {
    for (const controller of runs.values()) controller.abort()
    runs.clear()
  }

  function drainQueue() {
    const [queued] = state.queue
    if (!queued || isThreadBusy(state)) return
    const replyId = createId("reply")
    dispatch({
      type: "queue-send-now",
      id: queued.id,
      replyId,
      author: authorFor(queued.input),
    })
    void startRun(replyId)
  }

  function startRun(replyId: string, continuing = false) {
    const reply = state.tree.nodes[replyId]
    if (reply?.role !== "assistant") return
    const controller = new AbortController()
    runs.set(replyId, controller)
    const path = getThreadPath(state.tree)
    const messages = path.slice(
      0,
      path.findIndex((message) => message.id === replyId)
    )
    if (!continuing) {
      dispatch({
        type: "run-update",
        replyId,
        update: (run, at) => applyChainEvent(run, { type: "run-start" }, at),
      })
    }
    const context: LocalThreadRun = {
      messages,
      reply,
      signal: controller.signal,
      continuing,
      update(change) {
        if (controller.signal.aborted) return
        dispatch({ type: "run-update", replyId, update: change })
      },
      setMeta(meta) {
        if (controller.signal.aborted) return
        dispatch({ type: "meta", replyId, meta })
      },
      waitForResponse(stepId) {
        return new Promise((resolve, reject) => {
          if (controller.signal.aborted) return reject(abortError())
          waiters.set(`${replyId}:${stepId}`, resolve)
          controller.signal.addEventListener("abort", () =>
            reject(abortError())
          )
        })
      },
    }
    return Promise.resolve()
      .then(() => options.run(context))
      .then(
        () => {
          if (controller.signal.aborted) return
          const current = state.tree.nodes[replyId]
          if (
            current?.role === "assistant" &&
            isChainRunLive(current.run.status)
          ) {
            dispatch({ type: "run-end", replyId })
          }
        },
        (error: unknown) => {
          if (controller.signal.aborted || isAbort(error)) return
          dispatch({
            type: "run-error",
            replyId,
            error: {
              message:
                error instanceof Error ? error.message : "Something went wrong",
            },
          })
        }
      )
      .finally(() => {
        if (runs.get(replyId) === controller) runs.delete(replyId)
        // A reply that finished sends the next queued message; a stopped one
        // leaves the queue for the person.
        if (!controller.signal.aborted) drainQueue()
      })
  }

  const actions = {
    send(input: ThreadInput) {
      const busy = isThreadBusy(state)
      const replyId = createId("reply")
      dispatch({
        type: "send",
        input,
        userId: createId("message"),
        replyId,
        author: authorFor(input),
        queue: options.queue !== false,
      })
      if (!busy) void startRun(replyId)
    },
    stop() {
      abortAll()
      dispatch({ type: "stop" })
    },
    retry(messageId: string) {
      abortAll()
      const replyId = createId("reply")
      // A reply tried again keeps its author; a message sent again asks.
      const node = state.tree.nodes[messageId]
      const author =
        node?.role === "assistant"
          ? (node.author ?? authorFor())
          : node?.role === "user"
            ? authorFor(node)
            : authorFor()
      const mode = options.editMode
      dispatch({ type: "retry", messageId, replyId, author, mode })
      void startRun(replyId)
    },
    edit(messageId: string, input: ThreadInput) {
      abortAll()
      const replyId = createId("reply")
      dispatch({
        type: "edit",
        messageId,
        input,
        userId: createId("message"),
        replyId,
        author: authorFor(input),
        mode: options.editMode,
      })
      void startRun(replyId)
    },
    selectBranch(messageId: string, index: number) {
      dispatch({ type: "select-branch", messageId, index })
    },
    continue(messageId: string) {
      dispatch({ type: "continue", replyId: messageId })
      void startRun(messageId, true)
    },
    respond(messageId: string, stepId: string, response: ThreadResponse) {
      dispatch({ type: "respond", replyId: messageId, stepId, response })
      const key = `${messageId}:${stepId}`
      waiters.get(key)?.(response)
      waiters.delete(key)
    },
    removeQueued(id: string) {
      dispatch({ type: "queue-remove", id })
    },
    sendQueuedNow(id: string) {
      abortAll()
      const replyId = createId("reply")
      const queued = state.queue.find((entry) => entry.id === id)
      dispatch({
        type: "queue-send-now",
        id,
        replyId,
        author: authorFor(queued?.input),
      })
      void startRun(replyId)
    },
    steerQueued(id: string) {
      const queued = state.queue.find((entry) => entry.id === id)
      const replyId = state.tree.headId
      if (!queued || !replyId || !isThreadBusy(state)) return
      dispatch({ type: "queue-steer", id })
      options.onSteer?.(queued.input, replyId)
    },
    recallQueued() {
      dispatch({ type: "queue-recall" })
    },
    takeDraft() {
      dispatch({ type: "draft-taken" })
    },
    feedback(messageId: string, value: MessageFeedback) {
      dispatch({ type: "feedback", replyId: messageId, value })
      options.onFeedback?.(messageId, value)
    },
    async loadEarlier() {
      const load = options.loadEarlier
      if (!load || state.history?.loading) return
      dispatch({
        type: "history",
        history: { loading: true, error: undefined },
      })
      try {
        const { messages, hasEarlier } = await load()
        dispatch({ type: "load-earlier", messages, hasEarlier })
      } catch (error) {
        dispatch({
          type: "history",
          history: {
            loading: false,
            error: {
              message:
                error instanceof Error
                  ? error.message
                  : "Couldn't load earlier messages",
            },
          },
        })
      }
    },
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setOptions(next: LocalThreadOptions) {
      options = next
    },
    /** Stops every run, when the thread goes away. */
    dispose: abortAll,
    /** Applies an action directly, for app-driven changes ("Scout joined"). */
    dispatch,
    actions,
  }
}

type LocalThread = ReturnType<typeof createLocalThread>

export {
  createLocalThread,
  type LocalThread,
  type LocalThreadOptions,
  type LocalThreadRun,
}
