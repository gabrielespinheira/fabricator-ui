// A conversation as data: a tree of messages, so edits and retries keep their
// old versions as branches, the path the person is looking at, the queue of
// messages typed while a reply runs, and the rules that move it along. Each
// reply holds its turn's work as a ChainRun, which any chain adapter fills.
// Pure, with no React: the controllers run it, and React web and React
// Native read the same thread.

import type { BotFaceColor, BotFaceEyes, BotFaceShape } from "./bot-face-model"
import {
  applyChainEvent,
  type ChainAnswer,
  type ChainPlanStep,
  type ChainRun,
  type ChainStep,
  type ChainToolStep,
  type ChainUsage,
  createChainRun,
  findStep,
  flattenSteps,
  getChainAnswerOutput,
  getLatestPlan,
  getToolRequestTarget,
  isChainRequest,
  isChainRunLive,
  splitChainTurn,
} from "./chain-of-thought-model"
import type { CitationSource } from "./citation-model"
import type { MessageFeedback } from "./message-actions-model"
import { getTodoFocus, getTodoProgress } from "./todo-list-model"

type ThreadAttachment = {
  id?: string
  name: string
  /** Bytes. */
  size?: number
  mediaType?: string
  url?: string
  /** What was picked, for the app to upload. A stored thread loses it. */
  file?: Blob
}

/** What the person sends: the composer's text, files and anything else. */
type ThreadInput = {
  text: string
  attachments?: readonly ThreadAttachment[]
  /**
   * The app's own fields: the model chosen, a page's context. Thread adds
   * `mentions`, the ones picked into the text.
   */
  data?: Readonly<Record<string, unknown>>
}

/** Who wrote a reply, for group chats and Bot Face. */
type ThreadAuthor = {
  id: string
  name: string
  avatar?: string
  /** A Bot Face colour. */
  color?: string
  /** A Bot Face as its picture, instead of `avatar`. It holds still. */
  face?: { shape?: BotFaceShape; color?: BotFaceColor; eyes?: BotFaceEyes }
}

/** What wrote a reply. */
type ThreadReplyMeta = {
  /** Shown beside the reply's actions: "Claude Opus 5.6". */
  model?: string
  provider?: string
  /** How hard it thought: "high". */
  effort?: string
  costUsd?: number
}

/** What a reply changed, counted by the app. */
type ThreadReplyChanges = { files: number; added: number; removed: number }

type ThreadError = { message: string; code?: string }

type ThreadNodeBase = {
  id: string
  /** The message this one answers or follows; `null` at the start. */
  parentId: string | null
  createdAt?: number
}

type ThreadUserNode = ThreadNodeBase & {
  role: "user"
  text: string
  attachments?: readonly ThreadAttachment[]
  data?: Readonly<Record<string, unknown>>
  /** `sending` until the reply starts; `failed` when it never got there. */
  status: "sending" | "sent" | "failed"
  error?: ThreadError
}

type ThreadAssistantNode = ThreadNodeBase & {
  role: "assistant"
  run: ChainRun
  author?: ThreadAuthor
  feedback?: MessageFeedback
  meta?: ThreadReplyMeta
  /**
   * What it changed, when the steps here aren't all of them: a long turn
   * loaded a page at a time. Counted from the steps' diffs without it.
   */
  changes?: ThreadReplyChanges
}

/** A line between turns: "Scout joined", "Compacted the conversation". */
type ThreadSystemNode = ThreadNodeBase & {
  role: "system"
  text: string
  /** Which of Thread's `notices` draws it. Its text shows without one. */
  kind?: string
  /** What that notice reads. */
  data?: unknown
}

type ThreadNode = ThreadUserNode | ThreadAssistantNode | ThreadSystemNode

/** A message as an app stores it, before it has a place in the tree. */
type ThreadMessageInit =
  | Omit<ThreadUserNode, "parentId">
  | Omit<ThreadAssistantNode, "parentId">
  | Omit<ThreadSystemNode, "parentId">

type ThreadTree = {
  nodes: Readonly<Record<string, ThreadNode>>
  /** Each message's versions and replies in the order they came; `""` is the start. */
  children: Readonly<Record<string, readonly string[]>>
  /** The newest message on the branch shown. */
  headId: string | null
  /** Per message, the child the person last viewed, so the pager returns there. */
  lastViewed: Readonly<Record<string, string>>
}

type ThreadQueuedMessage = { id: string; input: ThreadInput }

type ThreadHistory = {
  hasEarlier: boolean
  loading: boolean
  error?: ThreadError
}

type ThreadConnection = "online" | "reconnecting" | "offline"

type ThreadState = {
  tree: ThreadTree
  queue: readonly ThreadQueuedMessage[]
  /** Text handed back to the composer: queued messages after an edit or retry. */
  draft?: string
  /** The same draft with its files and data. */
  draftInput?: ThreadInput
  history?: ThreadHistory
  connection: ThreadConnection
  /** When a thread-wide rate limit lifts. */
  retryAt?: number
}

/** A message on the branch shown, with its place among its versions. */
type ThreadMessage = ThreadNode & {
  branch: { index: number; count: number }
}

/** Chat Input's vocabulary, plus waiting for the person. */
type ThreadStatus = "ready" | "submitted" | "streaming" | "awaiting" | "error"

type ThreadResponse =
  | {
      type: "approval"
      approved: boolean
      always?: boolean
      /** With `always`, where: the id of the scope picked. */
      scope?: string
      /** Why, for the model: "Read only for now." */
      reason?: string
    }
  | { type: "answer"; value: unknown }
  /** Several questions, or one that takes several answers, in their order. */
  | {
      type: "answers"
      answers: readonly ChainAnswer[]
      /** The person moved on without answering. */
      skipped?: boolean
    }

/** What Edit does: `branch` keeps the old version, `rewind` drops it and all after it. */
type ThreadEditMode = "branch" | "rewind"

type ThreadAction =
  | {
      type: "send"
      input: ThreadInput
      userId: string
      replyId: string
      author?: ThreadAuthor
      /** Queue it while a reply runs; without it, a send while busy is ignored. */
      queue?: boolean
    }
  | { type: "queue-remove"; id: string }
  | { type: "queue-recall" }
  | {
      type: "queue-send-now"
      id: string
      replyId: string
      author?: ThreadAuthor
    }
  /** A queued message joins the reply that runs, as a line of its work. */
  | { type: "queue-steer"; id: string }
  | { type: "draft-taken" }
  | {
      type: "run-update"
      replyId: string
      update: (run: ChainRun, now: number) => ChainRun
    }
  | {
      type: "run-end"
      replyId: string
      status?: "success" | "cancelled"
      stopReason?: string
      usage?: ChainUsage
    }
  | { type: "run-error"; replyId: string; error: ThreadError }
  | { type: "stop" }
  | { type: "continue"; replyId: string }
  | {
      type: "retry"
      messageId: string
      replyId: string
      author?: ThreadAuthor
      mode?: ThreadEditMode
    }
  | {
      type: "edit"
      messageId: string
      input: ThreadInput
      userId: string
      replyId: string
      author?: ThreadAuthor
      mode?: ThreadEditMode
    }
  | { type: "select-branch"; messageId: string; index: number }
  | {
      type: "respond"
      replyId: string
      stepId: string
      response: ThreadResponse
    }
  | { type: "send-failed"; messageId: string; error: ThreadError }
  | {
      type: "load-earlier"
      messages: readonly ThreadMessageInit[]
      hasEarlier: boolean
    }
  | { type: "history"; history: Partial<ThreadHistory> }
  | { type: "connection"; connection: ThreadConnection; retryAt?: number }
  | { type: "feedback"; replyId: string; value: MessageFeedback }
  | { type: "meta"; replyId: string; meta: ThreadReplyMeta }
  | {
      type: "system"
      id: string
      text: string
      kind?: string
      data?: unknown
    }

/**
 * What Thread renders and calls. `send` is the only required action: a
 * feature without its action isn't drawn (no Edit without `edit`, no pager
 * without `selectBranch`, no queue without `queue`).
 */
type ThreadController = {
  /** The branch shown, oldest first. */
  messages: readonly ThreadMessage[]
  status: ThreadStatus
  /** Queued messages; with it, sending while a reply runs queues. */
  queue?: readonly ThreadQueuedMessage[]
  /** Text handed back to the composer after an edit or retry. */
  draft?: string
  /** The same draft with its files and data. */
  draftInput?: ThreadInput
  history?: ThreadHistory
  connection?: ThreadConnection
  /** When a thread-wide rate limit lifts. */
  retryAt?: number
  /**
   * Sends a message. A promise settles once it was accepted, not answered:
   * with Chat Input's `clearOn="accept"` the draft waits for it, and stays
   * if it rejects.
   */
  send: (input: ThreadInput) => void | Promise<unknown>
  stop?: () => void
  retry?: (messageId: string) => void
  /** Which messages `retry` is offered on. All by default. */
  canRetry?: (message: ThreadMessage) => boolean
  /** Which of the person's messages `edit` is offered on. All by default. */
  canEdit?: (message: ThreadMessage) => boolean
  /**
   * What `edit` does to the messages after it. With `rewind` it asks first,
   * and there are no versions to page through.
   */
  editMode?: ThreadEditMode
  edit?: (messageId: string, input: ThreadInput) => void
  selectBranch?: (messageId: string, index: number) => void
  continue?: (messageId: string) => void
  respond?: (
    messageId: string,
    stepId: string,
    response: ThreadResponse
  ) => void
  loadEarlier?: () => void
  resume?: () => void
  removeQueued?: (id: string) => void
  sendQueuedNow?: (id: string) => void
  /** Adds a queued message to the reply that runs, without stopping it. */
  steerQueued?: (id: string) => void
  /** Takes the last queued message back into the composer (↑ in an empty field). */
  recallQueued?: () => void
  /** The composer took the draft. */
  takeDraft?: () => void
  feedback?: (messageId: string, value: MessageFeedback) => void
}

const ROOT = ""

function childrenOf(tree: ThreadTree, id: string | null) {
  return tree.children[id ?? ROOT] ?? []
}

function addNode(tree: ThreadTree, node: ThreadNode): ThreadTree {
  const key = node.parentId ?? ROOT
  return {
    ...tree,
    nodes: { ...tree.nodes, [node.id]: node },
    children: {
      ...tree.children,
      [key]: [...childrenOf(tree, node.parentId), node.id],
    },
    lastViewed: { ...tree.lastViewed, [key]: node.id },
    headId: node.id,
  }
}

function removeNode(tree: ThreadTree, id: string): ThreadTree {
  const node = tree.nodes[id]
  if (!node) return tree
  const key = node.parentId ?? ROOT
  const nodes = { ...tree.nodes }
  delete nodes[id]
  const lastViewed = { ...tree.lastViewed }
  if (lastViewed[key] === id) delete lastViewed[key]
  return {
    ...tree,
    nodes,
    children: {
      ...tree.children,
      [key]: childrenOf(tree, node.parentId).filter((child) => child !== id),
    },
    lastViewed,
    headId: tree.headId === id ? node.parentId : tree.headId,
  }
}

/** Drops a message and everything after it, on every branch. */
function removeBranch(tree: ThreadTree, id: string): ThreadTree {
  const node = tree.nodes[id]
  if (!node) return tree
  const gone = new Set<string>()
  const pending = [id]
  for (let next = pending.pop(); next; next = pending.pop()) {
    gone.add(next)
    pending.push(...childrenOf(tree, next))
  }
  const keep = <Value>(record: Readonly<Record<string, Value>>) =>
    Object.fromEntries(Object.entries(record).filter(([key]) => !gone.has(key)))
  const key = node.parentId ?? ROOT
  const lastViewed = keep(tree.lastViewed)
  if (lastViewed[key] === id) delete lastViewed[key]
  return {
    nodes: keep(tree.nodes),
    children: {
      ...keep(tree.children),
      [key]: childrenOf(tree, node.parentId).filter((child) => child !== id),
    },
    lastViewed,
    headId: tree.headId && gone.has(tree.headId) ? node.parentId : tree.headId,
  }
}

function updateNode<Node extends ThreadNode>(
  tree: ThreadTree,
  id: string,
  update: (node: Node) => Node
): ThreadTree {
  const node = tree.nodes[id] as Node | undefined
  if (!node) return tree
  return { ...tree, nodes: { ...tree.nodes, [id]: update(node) } }
}

/**
 * A linear tree from stored messages, oldest first. Filled in place: adding
 * them one by one would copy the tree for each.
 */
function createThreadTree(
  messages: readonly ThreadMessageInit[] = []
): ThreadTree {
  const nodes: Record<string, ThreadNode> = {}
  const children: Record<string, string[]> = {}
  const lastViewed: Record<string, string> = {}
  let headId: string | null = null
  for (const message of messages) {
    const key = headId ?? ROOT
    nodes[message.id] = { ...message, parentId: headId }
    ;(children[key] ??= []).push(message.id)
    lastViewed[key] = message.id
    headId = message.id
  }
  return { nodes, children, lastViewed, headId }
}

function createThreadState({
  tree,
  messages,
}: {
  tree?: ThreadTree
  messages?: readonly ThreadMessageInit[]
} = {}): ThreadState {
  return {
    tree: tree ?? createThreadTree(messages),
    queue: [],
    connection: "online",
  }
}

/** The newest message down a branch, following what the person last viewed. */
function getLeaf(tree: ThreadTree, id: string) {
  let current = id
  for (;;) {
    const children = childrenOf(tree, current)
    const next = tree.lastViewed[current] ?? children.at(-1)
    if (!next || !tree.nodes[next]) return current
    current = next
  }
}

/** The branch shown, from the start to the head, each with its versions. */
// Each node's message from the last path, so a delta in the newest reply
// leaves every earlier message the same object and their rows skip work.
const pathMessages = new WeakMap<ThreadNode, ThreadMessage>()

function getThreadPath(tree: ThreadTree): ThreadMessage[] {
  const path: ThreadMessage[] = []
  let id = tree.headId
  while (id) {
    const node = tree.nodes[id]
    if (!node) break
    const versions = childrenOf(tree, node.parentId).filter(
      (sibling) => tree.nodes[sibling]?.role === node.role
    )
    const index = Math.max(0, versions.indexOf(node.id))
    const count = versions.length
    const cached = pathMessages.get(node)
    const message =
      cached && cached.branch.index === index && cached.branch.count === count
        ? cached
        : { ...node, branch: { index, count } }
    pathMessages.set(node, message)
    path.push(message)
    id = node.parentId
  }
  return path.reverse()
}

function getHead(state: ThreadState) {
  return state.tree.headId ? state.tree.nodes[state.tree.headId] : undefined
}

function getRunningReply(state: ThreadState) {
  const head = getHead(state)
  return head?.role === "assistant" && isChainRunLive(head.run.status)
    ? head
    : undefined
}

/** A reply is running, so a send queues. */
function isThreadBusy(state: ThreadState) {
  return getRunningReply(state) !== undefined
}

function stopRun(run: ChainRun, now: number) {
  return isChainRunLive(run.status)
    ? applyChainEvent(run, { type: "run-end", status: "cancelled" }, now)
    : run
}

function stopRunning(state: ThreadState, now: number): ThreadState {
  const running = getRunningReply(state)
  if (!running) return state
  return {
    ...state,
    tree: updateNode<ThreadAssistantNode>(state.tree, running.id, (node) => ({
      ...node,
      run: stopRun(node.run, now),
    })),
  }
}

const asList = (value: unknown): readonly unknown[] =>
  Array.isArray(value) ? value : []

/** Several messages as one draft: their words in order, and every file. */
function joinThreadInputs(inputs: readonly ThreadInput[]): ThreadInput {
  const attachments = inputs.flatMap((input) => input.attachments ?? [])
  const mentions = inputs.flatMap((input) => asList(input.data?.mentions))
  const data = Object.assign(
    {},
    ...inputs.map((input) => input.data),
    mentions.length > 0 ? { mentions } : undefined
  ) as Record<string, unknown>
  return {
    text: inputs
      .map((input) => input.text)
      .filter((text) => text.trim())
      .join("\n\n"),
    ...(attachments.length > 0 ? { attachments } : {}),
    ...(Object.keys(data).length > 0 ? { data } : {}),
  }
}

/** The draft waiting for the composer, whole. */
function getDraftInput({
  draft,
  draftInput,
}: Pick<ThreadState, "draft" | "draftInput">): ThreadInput | undefined {
  return draftInput ?? (draft === undefined ? undefined : { text: draft })
}

/** A draft in both its forms: the words alone, and the whole message. */
function toDraft(input: ThreadInput) {
  return { draft: input.text, draftInput: input }
}

/** Queued messages go back to the draft, so nothing typed is lost (decision 8). */
function returnQueue(state: ThreadState): ThreadState {
  if (state.queue.length === 0) return state
  const draft = getDraftInput(state)
  const queued = state.queue.map((entry) => entry.input)
  return {
    ...state,
    queue: [],
    ...toDraft(joinThreadInputs(draft ? [draft, ...queued] : queued)),
  }
}

function createReply(
  id: string,
  parentId: string,
  now: number,
  author?: ThreadAuthor
): ThreadAssistantNode {
  return {
    id,
    parentId,
    role: "assistant",
    run: createChainRun({ status: "pending", startedAt: now }),
    createdAt: now,
    ...(author ? { author } : {}),
  }
}

function sendMessage(
  state: ThreadState,
  {
    input,
    userId,
    replyId,
    author,
    parentId,
  }: {
    input: ThreadInput
    userId: string
    replyId: string
    author?: ThreadAuthor
    parentId: string | null
  },
  now: number
): ThreadState {
  const user: ThreadUserNode = {
    id: userId,
    parentId,
    role: "user",
    text: input.text,
    status: "sending",
    createdAt: now,
    ...(input.attachments ? { attachments: input.attachments } : {}),
    ...(input.data ? { data: input.data } : {}),
  }
  const tree = addNode(
    addNode(state.tree, user),
    createReply(replyId, userId, now, author)
  )
  return { ...state, tree }
}

// A reply that failed before writing anything: at most the error's notice.
function isEmptyFailure(node: ThreadAssistantNode) {
  return (
    node.run.status === "error" &&
    node.run.steps.every((step) => step.type === "notice")
  )
}

function updateRun(
  state: ThreadState,
  replyId: string,
  update: (run: ChainRun) => ChainRun
): ThreadState {
  const reply = state.tree.nodes[replyId]
  if (reply?.role !== "assistant") return state
  let tree = updateNode<ThreadAssistantNode>(state.tree, replyId, (node) => ({
    ...node,
    run: update(node.run),
  }))
  // The reply started, so the person's message arrived.
  const parent = reply.parentId ? tree.nodes[reply.parentId] : undefined
  if (parent?.role === "user" && parent.status === "sending") {
    tree = updateNode<ThreadUserNode>(tree, parent.id, (node) => ({
      ...node,
      status: "sent",
    }))
  }
  return { ...state, tree }
}

function respond(
  run: ChainRun,
  stepId: string,
  response: ThreadResponse,
  now: number
) {
  let next: ChainRun
  if (response.type === "approval") {
    next = applyChainEvent(
      run,
      {
        type: "step-update",
        id: stepId,
        patch: {
          approval: response.approved ? "approved" : "denied",
          ...(response.approved ? { status: "running" } : {}),
          // What to do instead, quoted on the call's line.
          ...(response.reason ? { approvalReason: response.reason } : {}),
        } as Partial<ChainStep>,
      },
      now
    )
    if (!response.approved) {
      next = applyChainEvent(
        next,
        { type: "step-end", id: stepId, status: "cancelled" },
        now
      )
    }
  } else {
    next = applyChainEvent(
      run,
      {
        type: "step-update",
        id: stepId,
        patch: {
          output:
            response.type === "answers"
              ? getChainAnswerOutput(
                  findStep(run.steps, stepId),
                  response.answers,
                  response.skipped
                )
              : response.value,
          awaiting: false,
        } as Partial<ChainStep>,
      },
      now
    )
    next = applyChainEvent(
      next,
      { type: "step-end", id: stepId, status: "success" },
      now
    )
  }
  // Once nothing waits for the person, the run works again.
  const stillWaiting = flattenSteps(next.steps).some(isChainRequest)
  return next.status === "awaiting" && !stillWaiting
    ? { ...next, status: "running" as const }
    : next
}

function reduceThread(
  state: ThreadState,
  action: ThreadAction,
  now: number
): ThreadState {
  switch (action.type) {
    case "send": {
      if (isThreadBusy(state)) {
        if (!action.queue) return state
        return {
          ...state,
          queue: [...state.queue, { id: action.userId, input: action.input }],
        }
      }
      return sendMessage(state, { ...action, parentId: state.tree.headId }, now)
    }
    case "queue-remove":
      return {
        ...state,
        queue: state.queue.filter((queued) => queued.id !== action.id),
      }
    case "queue-recall": {
      const last = state.queue.at(-1)
      if (!last) return state
      return {
        ...state,
        queue: state.queue.slice(0, -1),
        ...toDraft(last.input),
      }
    }
    case "queue-steer": {
      const queued = state.queue.find((entry) => entry.id === action.id)
      const running = getRunningReply(state)
      if (!queued || !running) return state
      return updateRun(
        {
          ...state,
          queue: state.queue.filter((entry) => entry.id !== action.id),
        },
        running.id,
        (run) =>
          applyChainEvent(
            run,
            {
              type: "step-start",
              step: {
                id: `steer-${queued.id}`,
                type: "notice",
                severity: "info",
                code: "steer",
                message: `You added “${queued.input.text}”`,
                status: "success",
              },
            },
            now
          )
      )
    }
    case "queue-send-now": {
      const queued = state.queue.find((entry) => entry.id === action.id)
      if (!queued) return state
      const stopped = stopRunning(
        {
          ...state,
          queue: state.queue.filter((entry) => entry.id !== action.id),
        },
        now
      )
      return sendMessage(
        stopped,
        {
          input: queued.input,
          userId: queued.id,
          replyId: action.replyId,
          author: action.author,
          parentId: stopped.tree.headId,
        },
        now
      )
    }
    case "draft-taken": {
      if (state.draft === undefined) return state
      const { draft: _draft, draftInput: _input, ...rest } = state
      return rest
    }
    case "run-update":
      return updateRun(state, action.replyId, (run) => action.update(run, now))
    case "run-end":
      return updateRun(state, action.replyId, (run) =>
        applyChainEvent(
          run,
          {
            type: "run-end",
            status: action.status,
            stopReason: action.stopReason,
            usage: action.usage,
          },
          now
        )
      )
    case "run-error":
      return updateRun(state, action.replyId, (run) =>
        applyChainEvent(run, { type: "run-error", error: action.error }, now)
      )
    case "stop":
      return stopRunning(state, now)
    case "continue":
      return updateRun(state, action.replyId, (run) => {
        const { error: _error, endedAt, stopReason: _stop, ...rest } = run
        // The clock resumes from the time it worked, not the time it sat idle.
        const startedAt =
          run.startedAt !== undefined && endedAt !== undefined
            ? now - Math.max(0, endedAt - run.startedAt)
            : run.startedAt
        return {
          ...rest,
          status: "running",
          ...(startedAt !== undefined ? { startedAt } : {}),
        }
      })
    case "retry": {
      const target = state.tree.nodes[action.messageId]
      if (!target || target.role === "system") return state
      let next = returnQueue(stopRunning(state, now))
      if (target.role === "user") {
        // Resend a message that never arrived, under its own failed replies.
        let tree = updateNode<ThreadUserNode>(next.tree, target.id, (node) => {
          const { error: _error, ...rest } = node
          return { ...rest, status: "sending" }
        })
        tree = addNode(
          tree,
          createReply(action.replyId, target.id, now, action.author)
        )
        return { ...next, tree }
      }
      if (!target.parentId) return state
      const current = next.tree.nodes[target.id] as ThreadAssistantNode
      let tree =
        action.mode === "rewind"
          ? removeBranch(next.tree, target.id)
          : isEmptyFailure(current)
            ? removeNode(next.tree, target.id)
            : next.tree
      tree = addNode(
        tree,
        createReply(
          action.replyId,
          target.parentId,
          now,
          action.author ?? target.author
        )
      )
      next = { ...next, tree }
      return next
    }
    case "edit": {
      const target = state.tree.nodes[action.messageId]
      if (target?.role !== "user") return state
      const returned = returnQueue(stopRunning(state, now))
      const next =
        action.mode === "rewind"
          ? { ...returned, tree: removeBranch(returned.tree, target.id) }
          : returned
      return sendMessage(next, { ...action, parentId: target.parentId }, now)
    }
    case "select-branch": {
      const target = state.tree.nodes[action.messageId]
      if (!target) return state
      const versions = childrenOf(state.tree, target.parentId).filter(
        (sibling) => state.tree.nodes[sibling]?.role === target.role
      )
      const chosen = versions[action.index]
      if (!chosen) return state
      const lastViewed = {
        ...state.tree.lastViewed,
        [target.parentId ?? ROOT]: chosen,
      }
      const tree = { ...state.tree, lastViewed }
      return { ...state, tree: { ...tree, headId: getLeaf(tree, chosen) } }
    }
    case "respond":
      return updateRun(state, action.replyId, (run) =>
        respond(run, action.stepId, action.response, now)
      )
    case "send-failed": {
      const target = state.tree.nodes[action.messageId]
      if (target?.role !== "user") return state
      // Its reply never started: it goes, and the message waits to be resent.
      let tree = state.tree
      for (const child of childrenOf(tree, target.id)) {
        const node = tree.nodes[child]
        if (node?.role === "assistant" && node.run.steps.length === 0) {
          tree = removeNode(tree, child)
        }
      }
      tree = updateNode<ThreadUserNode>(tree, target.id, (node) => ({
        ...node,
        status: "failed",
        error: action.error,
      }))
      if (tree.headId && childrenOf(tree, target.id).length === 0) {
        tree = { ...tree, headId: target.id }
      }
      return { ...state, tree }
    }
    case "load-earlier": {
      if (action.messages.length === 0) {
        return {
          ...state,
          history: { hasEarlier: action.hasEarlier, loading: false },
        }
      }
      // The loaded messages become the start, and the old first one follows them.
      const loaded = createThreadTree(action.messages)
      const firstIds = childrenOf(state.tree, null)
      const lastLoaded = loaded.headId!
      const nodes: Record<string, ThreadNode> = { ...loaded.nodes }
      for (const [id, node] of Object.entries(state.tree.nodes)) {
        nodes[id] =
          node.parentId === null ? { ...node, parentId: lastLoaded } : node
      }
      const children: Record<string, readonly string[]> = {
        ...state.tree.children,
        ...loaded.children,
        [lastLoaded]: firstIds,
      }
      const lastViewed: Record<string, string> = {
        ...state.tree.lastViewed,
        ...loaded.lastViewed,
      }
      const firstViewed = state.tree.lastViewed[ROOT]
      if (firstViewed) lastViewed[lastLoaded] = firstViewed
      lastViewed[ROOT] = loaded.children[ROOT]![0]!
      return {
        ...state,
        tree: {
          nodes,
          children,
          lastViewed,
          headId: state.tree.headId ?? lastLoaded,
        },
        history: { hasEarlier: action.hasEarlier, loading: false },
      }
    }
    case "history":
      return {
        ...state,
        history: {
          hasEarlier: state.history?.hasEarlier ?? false,
          loading: state.history?.loading ?? false,
          ...state.history,
          ...action.history,
        },
      }
    case "connection": {
      const { retryAt: _retryAt, ...rest } = state
      return {
        ...rest,
        connection: action.connection,
        ...(action.retryAt !== undefined ? { retryAt: action.retryAt } : {}),
      }
    }
    case "feedback": {
      const target = state.tree.nodes[action.replyId]
      if (target?.role !== "assistant") return state
      return {
        ...state,
        tree: updateNode<ThreadAssistantNode>(state.tree, target.id, (node) => {
          const { feedback, ...rest } = node
          return feedback === action.value
            ? rest
            : { ...rest, feedback: action.value }
        }),
      }
    }
    case "meta":
      if (state.tree.nodes[action.replyId]?.role !== "assistant") return state
      return {
        ...state,
        tree: updateNode<ThreadAssistantNode>(
          state.tree,
          action.replyId,
          (node) => ({ ...node, meta: { ...node.meta, ...action.meta } })
        ),
      }
    case "system":
      return {
        ...state,
        tree: addNode(state.tree, {
          id: action.id,
          parentId: state.tree.headId,
          role: "system",
          text: action.text,
          ...(action.kind ? { kind: action.kind } : {}),
          ...(action.data !== undefined ? { data: action.data } : {}),
          createdAt: now,
        }),
      }
  }
}

function getThreadStatus(state: ThreadState): ThreadStatus {
  const head = getHead(state)
  if (!head) return "ready"
  if (head.role === "user") {
    if (head.status === "failed") return "error"
    return head.status === "sending" ? "submitted" : "ready"
  }
  if (head.role !== "assistant") return "ready"
  const { run } = head
  if (run.status === "error") return "error"
  if (!isChainRunLive(run.status)) return "ready"
  if (
    run.status === "awaiting" ||
    flattenSteps(run.steps).some(isChainRequest)
  ) {
    return "awaiting"
  }
  // Nothing has come back yet: the request is still on its way.
  return run.steps.length === 0 ? "submitted" : "streaming"
}

/** Bot Face's states, as Thread reads them from a reply. */
type ThreadPresenceState =
  | "idle"
  | "thinking"
  | "working"
  | "speaking"
  | "awaiting-permission"
  | "questioning"
  | "error"

const PRESENCE_WORDS: Record<ThreadPresenceState, string> = {
  idle: "is idle",
  thinking: "is thinking",
  working: "is working",
  speaking: "is writing",
  "awaiting-permission": "is waiting for you",
  questioning: "has a question",
  error: "ran into a problem",
}

function getReplyPresence(run: ChainRun): ThreadPresenceState {
  if (run.status === "error") return "error"
  if (!isChainRunLive(run.status)) return "idle"
  const steps = flattenSteps(run.steps)
  const request = steps.find(isChainRequest)
  if (request)
    return request.approval === "requested"
      ? "awaiting-permission"
      : "questioning"
  const live = steps.findLast(
    (step) => step.status === "running" || step.status === "pending"
  )
  if (!live || live.type === "reasoning") return "thinking"
  if (live.type === "message") return "speaking"
  return "working"
}

/**
 * Who is doing what in the turn being answered, for Bot Face and the line
 * above the composer in a group chat: "Scout is working · Builder is waiting
 * for you". Settled replies drop out.
 */
function getThreadPresence(messages: readonly ThreadMessage[]) {
  const path = messages
  const turnStart = path.findLastIndex((message) => message.role === "user")
  const agents = path.slice(turnStart + 1).flatMap((message) => {
    if (message.role !== "assistant") return []
    const presence = getReplyPresence(message.run)
    if (presence === "idle") return []
    const name = message.author?.name ?? "The assistant"
    return [
      {
        author: message.author,
        state: presence,
        words: `${name} ${PRESENCE_WORDS[presence]}`,
      },
    ]
  })
  return { agents, words: agents.map((agent) => agent.words).join(" · ") }
}

/** One part of the context, in Context Window's category shape. */
type ThreadUsageCategory = { id: string; label: string; tokens: number }

/**
 * The context meter's `used` and `limit` and Context Window's categories,
 * from the newest reply that reported usage.
 */
function getThreadUsage(messages: readonly ThreadMessage[]) {
  const usage = messages.findLast(
    (message): message is ThreadMessage & ThreadAssistantNode =>
      message.role === "assistant" && message.run.usage !== undefined
  )?.run.usage
  if (!usage) return undefined
  const input = usage.inputTokens ?? 0
  const cached = usage.cachedInputTokens ?? 0
  const output = usage.outputTokens ?? 0
  const reasoning = usage.reasoningTokens ?? 0
  const categories: ThreadUsageCategory[] = [
    { id: "input", label: "Input", tokens: Math.max(0, input - cached) },
    { id: "cached", label: "Cached input", tokens: cached },
    { id: "output", label: "Output", tokens: Math.max(0, output - reasoning) },
    { id: "reasoning", label: "Reasoning", tokens: reasoning },
  ].filter((category) => category.tokens > 0)
  return {
    used: usage.contextUsed ?? usage.totalTokens ?? input + output,
    limit: usage.contextWindow,
    categories,
  }
}

/** What the line over the composer says about the last reply. */
type ThreadActivity = {
  /** The reply is on its way, or waits for an answer. */
  isLive: boolean
  /** How the last reply ended; nothing while it runs, or without one. */
  outcome?: "done" | "failed" | "stopped"
  /** The task under way, or how the plan stands. */
  label?: string
  /** The plan with its tasks, for the list the line opens. */
  plan?: ChainPlanStep
  completed: number
  total: number
}

function getThreadActivity(messages: readonly ThreadMessage[]): ThreadActivity {
  const head = messages.at(-1)
  if (head?.role !== "assistant") {
    return { isLive: false, completed: 0, total: 0 }
  }
  const { run } = head
  const isLive = isChainRunLive(run.status)
  const outcome = isLive
    ? undefined
    : run.status === "error"
      ? "failed"
      : run.status === "cancelled"
        ? "stopped"
        : "done"
  const plan = getLatestPlan(run.steps)
  const entries = plan?.entries
  if (!entries?.length) return { isLive, outcome, completed: 0, total: 0 }
  const { completed, total, isDone } = getTodoProgress(entries)
  const next = entries.find(
    (entry) => entry.status === "in_progress" || entry.status === "pending"
  )
  return {
    isLive,
    outcome,
    plan,
    completed,
    total,
    label: isDone
      ? "Plan done"
      : (getTodoFocus(entries, !isLive)?.label ?? next?.content),
  }
}

/**
 * A reply's sources, each once and in the order they were found, so its
 * citation marks and the chain's chips share their numbers.
 */
function getReplySources(run: ChainRun): CitationSource[] {
  const seen = new Map<string, CitationSource>()
  for (const step of flattenSteps(run.steps)) {
    // A step that couldn't open its pages has nothing to cite.
    if (step.type !== "sources" || step.status === "error") continue
    for (const source of step.sources) {
      const key = source.url ?? source.id
      if (!seen.has(key)) seen.set(key, source)
    }
  }
  return [...seen.values()]
}

/** A message's text, for copying: the person's words, or the reply's answer. */
function getThreadMessageText(message: ThreadNode) {
  if (message.role !== "assistant") return message.text
  return splitChainTurn(message.run).answer
}

/** Whether Try again or Retry shows on a message. */
function canRetryMessage(
  { retry, canRetry }: Pick<ThreadController, "retry" | "canRetry">,
  message: ThreadMessage
) {
  return retry !== undefined && (canRetry?.(message) ?? true)
}

/** Whether Edit shows on a message. */
function canEditMessage(
  { edit, canEdit }: Pick<ThreadController, "edit" | "canEdit">,
  message: ThreadMessage
) {
  return edit !== undefined && (canEdit?.(message) ?? true)
}

const DAY = 86_400_000

const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0)

/** The day a message was written, for the label over its first message. */
function getThreadDay(createdAt: number, now: number, locale?: string) {
  const start = startOfDay(createdAt)
  // Rounded, since a day the clocks change isn't 24 hours.
  const ago = Math.round((startOfDay(now) - start) / DAY)
  const isThisYear =
    new Date(createdAt).getFullYear() === new Date(now).getFullYear()
  return {
    key: String(start),
    label:
      ago === 0
        ? "Today"
        : ago === 1
          ? "Yesterday"
          : new Intl.DateTimeFormat(locale, {
              weekday: "long",
              month: "long",
              day: "numeric",
              ...(isThisYear ? {} : { year: "numeric" }),
            }).format(createdAt),
  }
}

/**
 * Messages under the day they were written, in order. One without a time
 * stays with the day before it.
 */
function groupThreadDays(
  messages: readonly ThreadMessage[],
  now: number,
  locale?: string
) {
  const days: { key: string; label?: string; messages: ThreadMessage[] }[] = []
  for (const message of messages) {
    const day =
      message.createdAt === undefined
        ? undefined
        : getThreadDay(message.createdAt, now, locale)
    const last = days.at(-1)
    if (last && (!day || last.key === day.key)) last.messages.push(message)
    else
      days.push({ key: day?.key ?? "", label: day?.label, messages: [message] })
  }
  return days
}

const MAX_REQUEST_PARAMETERS = 4

/** An argument's name in words: `party_size` and `partySize` are "Party size". */
function getParameterLabel(name: string) {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

type ThreadRequestParameter = { name: string; label: string; value: string }

/** What a request would run or reach, in full: its command, its paths, its address or its search. */
function getThreadRequestCommand(step: ChainToolStep) {
  const input = step.input as Record<string, unknown> | undefined
  const command = input?.command ?? input?.cmd
  if (typeof command === "string") return command
  if (Array.isArray(command)) return command.join(" ")
  return getToolRequestTarget(step)
}

/**
 * Every argument of a request that its command doesn't say already. The first
 * few short ones are `shown`; the others are `more`, so nothing a person
 * allows goes unsaid.
 */
function getThreadRequestParameters(step: ChainToolStep): {
  shown: ThreadRequestParameter[]
  more: ThreadRequestParameter[]
} {
  const { input } = step
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { shown: [], more: [] }
  }
  const command = getThreadRequestCommand(step)
  const all = Object.entries(input).flatMap(([name, value]) => {
    if (value === undefined) return []
    const text = getParameterText(value)
    const isSaid = name === "command" || name === "cmd" || text === command
    return command && isSaid
      ? []
      : [{ name, label: getParameterLabel(name), value: text }]
  })
  const shown = command
    ? []
    : all.filter(isShortParameter).slice(0, MAX_REQUEST_PARAMETERS)
  return { shown, more: all.filter((entry) => !shown.includes(entry)) }
}

/** An argument as text: words as they are, a list of them with commas, anything else as JSON. */
function getParameterText(value: unknown): string {
  if (typeof value === "string" && value !== "") return value
  if (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((entry) => typeof entry === "string" && entry !== "")
  ) {
    return value.join(", ")
  }
  return JSON.stringify(value) ?? String(value)
}

const isShortParameter = ({ value }: ThreadRequestParameter) =>
  value !== '""' && value.length <= 200 && !value.includes("\n")

export {
  canEditMessage,
  canRetryMessage,
  createThreadState,
  createThreadTree,
  getDraftInput,
  getReplySources,
  getThreadActivity,
  getThreadDay,
  getThreadMessageText,
  getThreadPath,
  getThreadPresence,
  getThreadRequestCommand,
  getThreadRequestParameters,
  getThreadStatus,
  getThreadUsage,
  groupThreadDays,
  isThreadBusy,
  joinThreadInputs,
  reduceThread,
  type ThreadAction,
  type ThreadActivity,
  type ThreadAssistantNode,
  type ThreadAttachment,
  type ThreadAuthor,
  type ThreadConnection,
  type ThreadController,
  type ThreadEditMode,
  type ThreadError,
  type ThreadHistory,
  type ThreadInput,
  type ThreadMessage,
  type ThreadMessageInit,
  type ThreadNode,
  type ThreadPresenceState,
  type ThreadQueuedMessage,
  type ThreadReplyChanges,
  type ThreadReplyMeta,
  type ThreadRequestParameter,
  type ThreadResponse,
  type ThreadState,
  type ThreadStatus,
  type ThreadSystemNode,
  type ThreadTree,
  type ThreadUsageCategory,
  type ThreadUserNode,
}
