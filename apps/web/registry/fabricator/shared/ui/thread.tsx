"use client"

import * as React from "react"
import { cn } from "cn"

import {
  type ChainNarration,
  type ChainStep,
  type ChainToolStep,
  getToolStepTarget,
  splitChainTurn,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import {
  type ChatReference,
  getChainQuestion,
  getChatArtifacts,
  getChatReferenceId,
  joinChatReferences,
  matchChatComponent,
  splitChatReferences,
  toChatReferenceText,
} from "@/registry/bases/__base__/lib/chat-component-model"
import { getScrollBehavior } from "@/registry/bases/__base__/lib/motion-policy"
import {
  getReplySources,
  getThreadMessageText,
  getThreadPresence,
  type ThreadAuthor,
  type ThreadController,
  type ThreadMessage,
  type ThreadStatus,
} from "@/registry/bases/__base__/lib/thread-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ChainOfThought,
  ChainOfThoughtNotice,
  ChainOfThoughtSteps,
  type ChainRenderStep,
} from "@/registry/bases/__base__/ui/chain-of-thought"
import {
  type ChatComponentHostDisplay,
  type ChatComponentItem,
  ChatComponentOutlet,
  ChatComponents,
  type ChatComponentSendOptions,
  ChatComponentStep,
  useChatComponentNode,
  useChatComponentPinning,
} from "@/registry/bases/__base__/ui/chat-component"
import {
  ChatInput,
  ChatInputActions,
  type ChatInputApi,
  ChatInputButton,
  ChatInputFooter,
  type ChatInputPart,
  type ChatInputStatus,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
  ChatInputTray,
  ChatInputTrayItem,
  ChatInputTrays,
} from "@/registry/bases/__base__/ui/chat-input"
import {
  CitationGroup,
  CitationProvider,
} from "@/registry/bases/__base__/ui/citation"
import {
  Message,
  MessageAvatar,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageFooter,
  MessageHeader,
  MessageText,
} from "@/registry/bases/__base__/ui/message"
import {
  MessageAction,
  MessageActionCopy,
  MessageActionFeedback,
  MessageActionRetry,
  MessageActions,
  MessageBranch,
  MessageStopped,
} from "@/registry/bases/__base__/ui/message-actions"
import { MessageResponse } from "@/registry/bases/__base__/ui/message-response"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerHistory,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScrollerUnread,
} from "@/registry/bases/__base__/ui/message-scroller"
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoices,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@/registry/bases/__base__/ui/questionnaire"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/bases/__base__/ui/sheet"
import {
  ToolApproval,
  ToolApprovalCode,
} from "@/registry/bases/__base__/ui/tool-approval"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// ── Context ─────────────────────────────────────────────────────────────────

type ThreadChainOptions = {
  /** Whether narration sits on the chain's rail or in the reply. */
  narration?: ChainNarration
  /** While a run works, how many newest steps show. */
  liveEdge?: number
  renderStep?: ChainRenderStep
  /** Steps the app shows under the chain instead. */
  isPinned?: (step: ChainStep) => boolean
}

/**
 * The controller as a store: it changes with every delta, and a context
 * holding it would make React search every row for readers on each one.
 * The parts that need it subscribe instead.
 */
type ThreadControllerStore = {
  get: () => ThreadController
  subscribe: (listener: () => void) => () => void
}

type ThreadContextValue = {
  controller: ThreadControllerStore
  assistant?: ThreadAuthor
  chain?: ThreadChainOptions
  approvals: "composer" | "inline"
  size: "sm" | "default" | "lg"
  /** The composer's draft, for suggestions that fill it and queued messages taken back. */
  composerRef: React.RefObject<ChatInputApi | null>
  /** Where the composer sits while there are no messages; set by ThreadEmpty. */
  setEmptyPlacement: (placement: ThreadEmptyPlacement | null) => void
  components?: readonly ChatComponentItem[]
  /** Reference chips in the composer, by mention id, for the text they send. */
  references: React.RefObject<Map<string, Omit<ChatReference, "kind" | "id">>>
  /** The component open in the panel, and the one docked above the composer. */
  panel?: string
  pip?: string
  /** The thread is wide enough for the panel beside the transcript. */
  isWide: boolean
  closeComponent: (id: string) => void
}

const ThreadContext = React.createContext<ThreadContextValue | null>(null)

/**
 * What the default rows read: the controller's actions and the thread's
 * options, none of which change with a delta. With the memo on ThreadRow, a
 * delta renders the streaming reply alone, however long the thread.
 */
type ThreadRowContextValue = Pick<
  ThreadContextValue,
  "assistant" | "chain" | "approvals" | "size" | "components"
> & {
  actions: Pick<
    ThreadController,
    "edit" | "retry" | "selectBranch" | "continue" | "respond" | "feedback"
  >
}

const ThreadRowContext = React.createContext<ThreadRowContextValue | null>(null)

function useThreadContext(part: string) {
  const context = React.use(ThreadContext)
  if (!context) throw new Error(`<${part}> must be inside <Thread>.`)
  return context
}

/** The controller now, for a part that renders from its state. */
function useThreadController(part: string) {
  const { controller } = useThreadContext(part)
  return React.useSyncExternalStore(
    controller.subscribe,
    controller.get,
    controller.get
  )
}

/** Holds the latest controller and tells the parts reading it. */
function useControllerStore(controller: ThreadController) {
  const [store] = React.useState(() => {
    let current = controller
    const listeners = new Set<() => void>()
    return {
      get: () => current,
      set: (next: ThreadController) => {
        if (next === current) return
        current = next
        for (const listener of listeners) listener()
      },
      subscribe: (listener: () => void) => {
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      },
    }
  })
  // Before paint: the parts re-render in the same frame as the thread.
  React.useLayoutEffect(() => store.set(controller), [store, controller])
  return store
}

/** The controller's state and actions, plus who is doing what. */
function useThread() {
  const { assistant } = useThreadContext("useThread")
  const controller = useThreadController("useThread")
  const presence = React.useMemo(
    () => getThreadPresence(controller.messages),
    [controller.messages]
  )
  return { ...controller, assistant, presence }
}

function isLive(status: ThreadStatus) {
  return (
    status === "submitted" || status === "streaming" || status === "awaiting"
  )
}

// ── Root ────────────────────────────────────────────────────────────────────

type ThreadProps = React.ComponentProps<"div"> & {
  controller: ThreadController
  /** The default author of replies: a name, an avatar or a Bot Face colour. */
  assistant?: ThreadAuthor
  /** Props for every chain. */
  chain?: ThreadChainOptions
  /** Where a pending approval or question waits. Default `composer`. */
  approvals?: "composer" | "inline"
  /** Message's reading size: `sm` for side panels. */
  size?: "sm" | "default" | "lg"
  /**
   * The app's own UI for matching calls: `[poster.render(PosterCard)]`.
   * Each renders in every state of its call, with the thread's actions.
   */
  components?: readonly ChatComponentItem[]
  /**
   * Where the transcript opens: `last-anchor` (default) at the person's
   * last message, `end` at the bottom, `start` at the top.
   */
  scrollPosition?: "start" | "end" | "last-anchor"
}

/** The label a reference chip shows: "Launch film v1 at 0:04". */
function getReferenceLabel(reference: Omit<ChatReference, "kind" | "id">) {
  const [part] = splitChatReferences(toChatReferenceText(reference))
  return part?.type === "mention" ? part.label : reference.label
}

/** Width at which the panel sits beside the transcript; a Sheet below it. */
const PANEL_MIN_WIDTH = 960

/**
 * A whole AI chat: the transcript, each reply's chain and answer, and the
 * composer docked under it. Without children it renders every part; any
 * part can be composed by hand.
 */
function Thread({
  controller,
  assistant,
  chain,
  approvals = "composer",
  size = "default",
  components,
  scrollPosition = "last-anchor",
  className,
  children,
  style,
  ref,
  ...props
}: ThreadProps) {
  const composerRef = React.useRef<ChatInputApi | null>(null)
  const references = React.useRef(
    new Map<string, Omit<ChatReference, "kind" | "id">>()
  )
  // ThreadEmpty says where the composer goes once it mounts. Read from the
  // children until then, or a thread drawn on the server moves its composer.
  const [emptyPlacement, setEmptyPlacement] = React.useState(() =>
    children == null ? "center" : findEmptyPlacement(children)
  )
  const [panel, setPanel] = React.useState<string>()
  const [pip, setPip] = React.useState<string>()
  const panelReturn = React.useRef<HTMLElement | null>(null)
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const isWide = useIsWide(rootRef, components !== undefined)
  const setRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref]
  )

  const isPinned = useChatComponentPinning(chain?.isPinned, components)
  const chainOptions = React.useMemo(
    () => (components ? { ...chain, isPinned } : chain),
    [chain, components, isPinned]
  )
  const { send } = controller
  const artifacts = React.useMemo(
    () =>
      components
        ? getChatArtifacts(controller.messages, components)
        : undefined,
    [components, controller.messages]
  )
  const closeComponent = React.useCallback((id: string) => {
    setPip((current) => (current === id ? undefined : current))
    setPanel((current) => {
      if (current !== id) return current
      // Focus goes back to the button that opened the panel.
      const target = panelReturn.current
      panelReturn.current = null
      if (target?.isConnected) requestAnimationFrame(() => target.focus())
      return undefined
    })
  }, [])
  const host = React.useMemo(
    () => ({
      send: (text: string, options?: ChatComponentSendOptions) => {
        const links = options?.references?.map(toChatReferenceText) ?? []
        send({ text: [...links, text].filter(Boolean).join(" ") })
      },
      draft: (text: string, options?: ChatComponentSendOptions) => {
        const api = composerRef.current
        if (!api) return
        const chips = (options?.references ?? []).map((reference) => {
          references.current.set(getChatReferenceId(reference), reference)
          return {
            id: getChatReferenceId(reference),
            label: getReferenceLabel(reference),
          }
        })
        const current = api.getValue().trimEnd()
        const next = [current, ...chips.map((chip) => chip.label), text]
          .filter(Boolean)
          .join(" ")
        const value = text ? next : `${next} `
        api.setValue(value, value.length)
        for (const chip of chips) api.addMention({ ...chip, kind: "artifact" })
      },
      displays: [
        "panel",
        "pip",
      ] as const satisfies readonly ChatComponentHostDisplay[],
      displayOf: (id: string): ChatComponentHostDisplay | undefined =>
        id === panel ? "panel" : id === pip ? "pip" : undefined,
      open: (id: string, display: ChatComponentHostDisplay) => {
        if (display === "panel") {
          panelReturn.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null
          setPip((current) => (current === id ? undefined : current))
          setPanel(id)
        } else if (id !== panel) {
          setPip(id)
        }
      },
      close: closeComponent,
    }),
    [send, panel, pip, closeComponent]
  )

  const store = useControllerStore(controller)
  const value = React.useMemo<ThreadContextValue>(
    () => ({
      controller: store,
      assistant,
      chain: chainOptions,
      approvals,
      size,
      composerRef,
      setEmptyPlacement,
      components,
      references,
      panel,
      pip,
      isWide,
      closeComponent,
    }),
    [
      store,
      assistant,
      chainOptions,
      approvals,
      size,
      components,
      panel,
      pip,
      isWide,
      closeComponent,
    ]
  )
  const {
    edit,
    retry,
    selectBranch,
    continue: continueReply,
    respond,
    feedback,
  } = controller
  const rowValue = React.useMemo<ThreadRowContextValue>(
    () => ({
      assistant,
      chain: chainOptions,
      approvals,
      size,
      components,
      actions: {
        edit,
        retry,
        selectBranch,
        continue: continueReply,
        respond,
        feedback,
      },
    }),
    [
      assistant,
      chainOptions,
      approvals,
      size,
      components,
      edit,
      retry,
      selectBranch,
      continueReply,
      respond,
      feedback,
    ]
  )
  const isEmpty = controller.messages.length === 0
  const thread = (
    <MessageScrollerProvider autoScroll defaultScrollPosition={scrollPosition}>
      <div
        ref={setRef}
        data-slot="thread"
        data-size={size}
        data-empty={isEmpty ? (emptyPlacement ?? "bottom") : undefined}
        data-status={controller.status}
        data-panel={panel !== undefined && isWide ? "" : undefined}
        className={cn(
          "cn-thread group/thread relative flex size-full min-h-0 flex-col",
          className
        )}
        style={style}
        {...props}
      >
        {children ?? (
          <>
            <ThreadViewport>
              <ThreadEmpty />
              <ThreadMessages />
            </ThreadViewport>
            <ThreadComposer />
            {components ? <ThreadPanel /> : null}
          </>
        )}
      </div>
    </MessageScrollerProvider>
  )
  return (
    <ThreadContext value={value}>
      <ThreadRowContext value={rowValue}>
        {components ? (
          <ChatComponents
            components={components}
            artifacts={artifacts}
            {...host}
          >
            {thread}
          </ChatComponents>
        ) : (
          thread
        )}
      </ThreadRowContext>
    </ThreadContext>
  )
}

/** Whether the thread is wide enough for its panel, measured only when it can have one. */
function useIsWide(ref: React.RefObject<HTMLElement | null>, enabled: boolean) {
  const [isWide, setWide] = React.useState(true)
  React.useEffect(() => {
    const element = ref.current
    if (!enabled || !element || typeof ResizeObserver === "undefined") return
    // The border box: the open panel pads the thread, and must not count.
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const width =
        entry.borderBoxSize?.[0]?.inlineSize ??
        element.getBoundingClientRect().width
      setWide(width >= PANEL_MIN_WIDTH)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, enabled])
  return isWide
}

// ── Viewport ────────────────────────────────────────────────────────────────

function ThreadViewport({
  className,
  children,
  history = <ThreadHistory />,
  scrollButton = <ThreadScrollButton />,
  "aria-label": ariaLabel = "Conversation",
  ...props
}: React.ComponentProps<typeof MessageScrollerContent> & {
  /** Load earlier messages; `null` for none. */
  history?: React.ReactNode
  /** The jump to the end; `null` for none. */
  scrollButton?: React.ReactNode
}) {
  const controller = useThreadController("ThreadViewport")
  return (
    <MessageScroller className="cn-thread-viewport">
      <MessageScrollerViewport aria-label={ariaLabel}>
        {history}
        <MessageScrollerContent
          aria-busy={isLive(controller.status)}
          className={cn("cn-thread-content", className)}
          {...props}
        >
          {children}
        </MessageScrollerContent>
      </MessageScrollerViewport>
      {scrollButton}
    </MessageScroller>
  )
}

/** Load earlier messages, wired to the controller's `loadEarlier`. */
function ThreadHistory({
  className,
  ...props
}: Omit<React.ComponentProps<typeof MessageScrollerHistory>, "onLoad">) {
  const controller = useThreadController("ThreadHistory")
  const { history, loadEarlier } = controller
  if (!history || !loadEarlier) return null
  if (history.error && !history.loading) {
    return (
      <div
        data-slot="thread-history"
        data-state="error"
        className={cn("cn-thread-history", className)}
      >
        <span role="status">Couldn't load earlier messages</span>
        <Button variant="ghost" size="sm" onClick={() => loadEarlier()}>
          Retry
        </Button>
      </div>
    )
  }
  return (
    <MessageScrollerHistory
      hasMore={history.hasEarlier}
      loading={history.loading}
      onLoad={() => loadEarlier()}
      className={cn("cn-thread-history", className)}
      {...props}
    />
  )
}

/** The jump to the end, counting the replies that arrived while away. */
function ThreadScrollButton({
  className,
  ...props
}: React.ComponentProps<typeof MessageScrollerButton>) {
  const controller = useThreadController("ThreadScrollButton")
  const replyIds = React.useMemo(
    () =>
      controller.messages
        .filter((message) => message.role === "assistant")
        .map((message) => message.id),
    [controller.messages]
  )
  const unreadCount = useMessageScrollerUnread(replyIds)
  return (
    <MessageScrollerButton
      unreadCount={unreadCount}
      className={cn("cn-thread-scroll-button", className)}
      {...props}
    />
  )
}

// ── Empty ───────────────────────────────────────────────────────────────────

type ThreadEmptyPlacement = "center" | "bottom"

/** The placement a ThreadEmpty among these elements asks for, if there is one. */
function findEmptyPlacement(
  children: React.ReactNode
): ThreadEmptyPlacement | null {
  for (const child of React.Children.toArray(children)) {
    if (
      !React.isValidElement<{
        placement?: ThreadEmptyPlacement
        children?: React.ReactNode
      }>(child)
    ) {
      continue
    }
    const placement =
      child.type === ThreadEmpty
        ? (child.props.placement ?? "center")
        : findEmptyPlacement(child.props.children)
    if (placement) return placement
  }
  return null
}

function ThreadEmpty({
  className,
  children,
  placement = "center",
  ...props
}: React.ComponentProps<"div"> & {
  /** `center` puts the composer in the middle until the first message. */
  placement?: ThreadEmptyPlacement
}) {
  const { setEmptyPlacement } = useThreadContext("ThreadEmpty")
  const controller = useThreadController("ThreadEmpty")
  // The root lays out the composer, so it learns the placement from here.
  React.useLayoutEffect(() => {
    setEmptyPlacement(placement)
    return () => setEmptyPlacement(null)
  }, [placement, setEmptyPlacement])
  if (controller.messages.length > 0) return null
  return (
    <div
      data-slot="thread-empty"
      data-placement={placement}
      className={cn("cn-thread-empty", className)}
      {...props}
    >
      {children ?? <p className="cn-thread-empty-title">How can I help?</p>}
    </div>
  )
}

function ThreadSuggestions({
  suggestions,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /** Starter prompts; or compose `ThreadSuggestion`s as children. */
  suggestions?: readonly (string | { label: string; prompt?: string })[]
}) {
  return (
    <div
      data-slot="thread-suggestions"
      role="list"
      className={cn("cn-thread-suggestions", className)}
      {...props}
    >
      {children ??
        suggestions?.map((suggestion) => {
          const label =
            typeof suggestion === "string" ? suggestion : suggestion.label
          const prompt =
            typeof suggestion === "string"
              ? suggestion
              : (suggestion.prompt ?? label)
          return (
            <ThreadSuggestion key={label} prompt={prompt}>
              {label}
            </ThreadSuggestion>
          )
        })}
    </div>
  )
}

/** A starter prompt: sends it, or with `fill` puts it in the draft. */
function ThreadSuggestion({
  prompt,
  fill = false,
  className,
  children,
  onClick,
  ...props
}: React.ComponentProps<typeof Button> & {
  prompt: string
  fill?: boolean
}) {
  const { composerRef } = useThreadContext("ThreadSuggestion")
  const controller = useThreadController("ThreadSuggestion")
  return (
    <div role="listitem" className="cn-thread-suggestion-item">
      <Button
        data-slot="thread-suggestion"
        variant="outline"
        className={cn("cn-thread-suggestion", className)}
        onClick={(event) => {
          onClick?.(event)
          if (event.defaultPrevented) return
          if (fill && composerRef.current) {
            composerRef.current.setValue(prompt, prompt.length)
            return
          }
          controller.send({ text: prompt })
        }}
        {...props}
      >
        {children ?? prompt}
      </Button>
    </div>
  )
}

// ── Messages ────────────────────────────────────────────────────────────────

type ThreadMessageContextValue = {
  message: ThreadMessage
  /** The message before it on the branch, for grouping by author. */
  previous?: ThreadMessage
  isLast: boolean
}

const ThreadMessageContext =
  React.createContext<ThreadMessageContextValue | null>(null)

/** Inside a message: the message, its versions, its split run and its actions. */
function useThreadMessage() {
  const context = React.use(ThreadMessageContext)
  const thread = React.use(ThreadContext)
  if (!context || !thread) {
    throw new Error("useThreadMessage must be inside <ThreadMessages>.")
  }
  const controller = React.useSyncExternalStore(
    thread.controller.subscribe,
    thread.controller.get,
    thread.controller.get
  )
  const { message } = context
  const turn = React.useMemo(
    () =>
      message.role === "assistant"
        ? splitChainTurn(message.run, thread.chain)
        : undefined,
    [message, thread.chain]
  )
  return { ...context, turn, controller }
}

/**
 * useThreadMessage for the default rows: the actions instead of the
 * controller, so a row renders only when its own message changes.
 */
function useThreadRow() {
  const context = React.use(ThreadMessageContext)
  const row = React.use(ThreadRowContext)
  if (!context || !row) {
    throw new Error("Thread's messages must be inside <ThreadMessages>.")
  }
  const { message } = context
  const turn = React.useMemo(
    () =>
      message.role === "assistant"
        ? splitChainTurn(message.run, row.chain)
        : undefined,
    [message, row.chain]
  )
  return { ...context, ...row, turn }
}

type ThreadMessageRender = (message: ThreadMessage) => React.ReactNode

function shallowEqual(a: object, b: object) {
  const aKeys = Object.keys(a)
  if (aKeys.length !== Object.keys(b).length) return false
  return aKeys.every((key) =>
    key === "branch"
      ? (a as ThreadMessage).branch.index ===
          (b as ThreadMessage).branch.index &&
        (a as ThreadMessage).branch.count === (b as ThreadMessage).branch.count
      : Object.is(a[key as keyof typeof a], b[key as keyof typeof b])
  )
}

type ThreadRowProps = {
  message: ThreadMessage
  previous?: ThreadMessage
  isLast: boolean
  render?: ThreadMessageRender
}

// A delta in the last reply re-renders that row alone: the path's messages
// are fresh objects, so rows compare their fields.
const ThreadRow = React.memo(
  function ThreadRow({ message, previous, isLast, render }: ThreadRowProps) {
    const value = React.useMemo(
      () => ({ message, previous, isLast }),
      [message, previous, isLast]
    )
    return (
      <MessageScrollerItem
        messageId={message.id}
        scrollAnchor={message.role === "user"}
        data-role={message.role}
        className="cn-thread-row"
      >
        <ThreadMessageContext value={value}>
          {render ? (
            render(message)
          ) : message.role === "user" ? (
            <ThreadUserMessage />
          ) : message.role === "assistant" ? (
            <ThreadAssistantMessage />
          ) : (
            <ThreadSystemMessage />
          )}
        </ThreadMessageContext>
      </MessageScrollerItem>
    )
  },
  (before, after) =>
    before.isLast === after.isLast &&
    before.render === after.render &&
    (before.message === after.message ||
      shallowEqual(before.message, after.message)) &&
    (before.previous === after.previous ||
      (before.previous !== undefined &&
        after.previous !== undefined &&
        before.previous.id === after.previous.id &&
        before.previous.role === after.previous.role))
)

/** The branch shown, one row per message. */
function ThreadMessages({
  children,
}: {
  /** Renders each message; the default draws the person's, the replies and system lines. */
  children?: ThreadMessageRender
}) {
  const controller = useThreadController("ThreadMessages")
  const { messages } = controller
  // Each row's element from the last render. A delta changes the newest
  // reply alone, and the same element lets React pass every other row by
  // without comparing its props: a long thread costs what a short one does.
  const [rows] = React.useState(
    () => new WeakMap<ThreadMessage, ThreadRowCache>()
  )
  return messages.map((message, index) => {
    const previous = messages[index - 1]
    const isLast = index === messages.length - 1
    const cached = rows.get(message)
    if (
      cached &&
      cached.previous === previous &&
      cached.isLast === isLast &&
      cached.render === children
    ) {
      return cached.element
    }
    const element = (
      <ThreadRow
        key={message.id}
        message={message}
        previous={previous}
        isLast={isLast}
        render={children}
      />
    )
    rows.set(message, { element, previous, isLast, render: children })
    return element
  })
}

type ThreadRowCache = {
  element: React.ReactElement
  previous?: ThreadMessage
  isLast: boolean
  render?: ThreadMessageRender
}

const SENDING_DELAY = 1000

/** "Sending" only once a send takes a while, so a quick one never flashes it. */
function useIsSlow(isWaiting: boolean) {
  const [isSlow, setSlow] = React.useState(false)
  React.useEffect(() => {
    if (!isWaiting) return setSlow(false)
    const timer = window.setTimeout(() => setSlow(true), SENDING_DELAY)
    return () => window.clearTimeout(timer)
  }, [isWaiting])
  return isSlow
}

function ThreadUserMessage({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Message>) {
  const { message, actions, size } = useThreadRow()
  const [isEditing, setEditing] = React.useState(false)
  const isSlow = useIsSlow(
    message.role === "user" && message.status === "sending"
  )
  if (message.role !== "user") return null
  const { edit, retry, selectBranch } = actions

  return (
    <Message
      data-slot="thread-user-message"
      align="end"
      size={size}
      className={cn("cn-thread-user-message", className)}
      {...props}
    >
      <MessageContent>
        {isEditing && edit ? (
          <ThreadEditor
            text={message.text}
            onCancel={() => setEditing(false)}
            onSubmit={(text) => {
              setEditing(false)
              edit(message.id, {
                text,
                attachments: message.attachments,
                data: message.data,
              })
            }}
          />
        ) : (
          <>
            {message.attachments?.length ? (
              <ul
                data-slot="thread-attachments"
                className="cn-thread-attachments"
              >
                {message.attachments.map((attachment) => (
                  <li
                    key={attachment.id ?? attachment.name}
                    className="cn-thread-attachment"
                  >
                    <IconPlaceholder
                      lucide="PaperclipIcon"
                      tabler="IconPaperclip"
                      hugeicons="Attachment01Icon"
                      phosphor="PaperclipIcon"
                      remixicon="RiAttachment2"
                      aria-hidden="true"
                    />
                    <span className="truncate">{attachment.name}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {children ?? (
              <MessageBubble align="end">
                <MessageBubbleContent>
                  <ThreadUserText text={message.text} />
                </MessageBubbleContent>
              </MessageBubble>
            )}
          </>
        )}
        {message.status === "failed" ? (
          <p data-slot="thread-send-error" className="cn-thread-send-error">
            <span>Not sent</span>
            {retry ? (
              <Button
                variant="ghost"
                size="xs"
                onClick={() => retry(message.id)}
              >
                Retry
              </Button>
            ) : null}
          </p>
        ) : isSlow ? (
          <p role="status" className="cn-thread-sending">
            Sending
          </p>
        ) : null}
        {!isEditing ? (
          <MessageFooter reveal="hover">
            <MessageActions>
              <MessageActionCopy text={message.text} />
              {edit ? (
                <MessageAction label="Edit" onClick={() => setEditing(true)}>
                  <IconPlaceholder
                    lucide="PencilIcon"
                    tabler="IconPencil"
                    hugeicons="PencilEdit01Icon"
                    phosphor="PencilSimpleIcon"
                    remixicon="RiPencilLine"
                  />
                </MessageAction>
              ) : null}
              {selectBranch ? (
                <MessageBranch
                  index={message.branch.index}
                  count={message.branch.count}
                  onIndexChange={(index) => selectBranch(message.id, index)}
                />
              ) : null}
            </MessageActions>
          </MessageFooter>
        ) : null}
      </MessageContent>
    </Message>
  )
}

/** Edit in place: the bubble becomes a composer holding its text. */
function ThreadEditor({
  text,
  onCancel,
  onSubmit,
}: {
  text: string
  onCancel: () => void
  onSubmit: (text: string) => void
}) {
  const apiRef = React.useRef<ChatInputApi | null>(null)
  React.useEffect(() => {
    apiRef.current?.setValue(text, text.length)
  }, [text])
  return (
    <ChatInput
      data-slot="thread-editor"
      className="cn-thread-editor"
      defaultValue={text}
      apiRef={apiRef}
      onSubmit={(value) => {
        if (value.trim()) onSubmit(value)
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return
        event.preventDefault()
        onCancel()
      }}
    >
      <ChatInputTextarea aria-label="Edit message" />
      <ChatInputFooter>
        <ChatInputTools />
        <ChatInputActions>
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <ChatInputSubmit aria-label="Send edited message" />
        </ChatInputActions>
      </ChatInputFooter>
    </ChatInput>
  )
}

function ThreadAuthorHeader({ author }: { author: ThreadAuthor }) {
  return (
    <MessageHeader data-slot="thread-author" className="cn-thread-author">
      {author.avatar ? (
        <MessageAvatar>
          <img src={author.avatar} alt="" loading="lazy" decoding="async" />
        </MessageAvatar>
      ) : null}
      <span className="cn-thread-author-name">{author.name}</span>
    </MessageHeader>
  )
}

/** A reply's components answer and retry through that reply. */
function ThreadReplyComponents({
  replyId,
  children,
}: {
  replyId: string
  children: React.ReactNode
}) {
  const { actions } = useThreadRow()
  const { respond, retry } = actions
  const answer = React.useMemo(
    () =>
      respond
        ? (step: { id: string }, output: unknown) =>
            respond(replyId, step.id, { type: "answer", value: output })
        : undefined,
    [respond, replyId]
  )
  // A component's Retry runs its reply again; the tool runs with the same input.
  const again = React.useMemo(
    () => (retry ? () => retry(replyId) : undefined),
    [retry, replyId]
  )
  return (
    <ChatComponents respond={answer} retry={again}>
      {children}
    </ChatComponents>
  )
}

/** The person's text, with references the components drafted drawn as chips. */
function ThreadUserText({ text }: { text: string }) {
  const parts = React.useMemo(
    () =>
      text.includes("](artifact:") ? splitChatReferences(text) : undefined,
    [text]
  )
  return parts ? (
    <MessageText parts={parts} />
  ) : (
    <MessageText>{text}</MessageText>
  )
}

// The reply's [1] marks open the sources they cite. Stable, so the answer
// doesn't redraw its marks on every delta.
const CITE_COMPONENTS = { cite: CitationGroup }

function ThreadAssistantMessage({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Message>) {
  const {
    message,
    previous,
    isLast,
    turn,
    actions,
    chain,
    approvals,
    size,
    assistant,
    components,
  } = useThreadRow()
  const run = message.role === "assistant" ? message.run : undefined
  const sources = React.useMemo(() => (run ? getReplySources(run) : []), [run])
  if (message.role !== "assistant" || !turn || !run) return null
  const author = message.author ?? assistant
  // In a group chat the author shows once per run of their replies.
  const showAuthor =
    message.author !== undefined &&
    !(
      previous?.role === "assistant" &&
      previous.author?.id === message.author.id
    )
  const live =
    run.status === "pending" ||
    run.status === "running" ||
    run.status === "awaiting"
  const isEmptyFailure =
    run.status === "error" && run.steps.every((step) => step.type === "notice")
  const { retry, respond, feedback, selectBranch } = actions
  const respondTo = respond
    ? (step: ChainToolStep, approved: boolean) =>
        respond(message.id, step.id, { type: "approval", approved })
    : undefined
  const chainProps = {
    liveEdge: chain?.liveEdge,
    renderStep: chain?.renderStep,
    isPinned: chain?.isPinned,
    onApprove:
      approvals === "inline" && respondTo
        ? (step: ChainToolStep) => respondTo(step, true)
        : undefined,
    onDeny:
      approvals === "inline" && respondTo
        ? (step: ChainToolStep) => respondTo(step, false)
        : undefined,
    onRetry: retry ? () => retry(message.id) : undefined,
  }
  const body = (
    <CitationProvider sources={sources}>
      {isEmptyFailure ? (
        <ChainOfThoughtNotice
          severity="error"
          onRetry={retry ? () => retry(message.id) : undefined}
        >
          Couldn't reply: {run.error?.message ?? "something went wrong"}
        </ChainOfThoughtNotice>
      ) : turn.segments ? (
        // Interleaved: each line of text stays in the reply, between the
        // chains of work it introduces. Pinned steps show once, below.
        turn.segments.map((segment, index) => {
          const last = index === turn.segments!.length - 1
          if (segment.type === "text") {
            return (
              <MessageResponse
                key={segment.id}
                streaming={live && last}
                components={sources.length > 0 ? CITE_COMPONENTS : undefined}
                className="cn-thread-answer"
              >
                {segment.text}
              </MessageResponse>
            )
          }
          const steps = segment.steps.filter(
            (step) => step.type === "tool" || !turn.pinned.includes(step)
          )
          if (steps.length === 0) return null
          return (
            <ChainOfThought
              key={segment.id}
              run={{
                ...run,
                // Only the last chain can still be working.
                status: last ? run.status : "success",
                steps,
                startedAt: steps[0]?.startedAt,
                endedAt: last ? run.endedAt : steps.at(-1)?.endedAt,
              }}
              {...chainProps}
            />
          )
        })
      ) : (
        <ChainOfThought
          run={run}
          narration={chain?.narration}
          {...chainProps}
        />
      )}
      {turn.pinned.length > 0 ? (
        <ChainOfThoughtSteps steps={turn.pinned} className="cn-thread-pinned" />
      ) : null}
      {turn.answer && !turn.segments ? (
        <MessageResponse
          streaming={live && turn.answering}
          components={sources.length > 0 ? CITE_COMPONENTS : undefined}
          className="cn-thread-answer"
        >
          {turn.answer}
        </MessageResponse>
      ) : null}
    </CitationProvider>
  )

  return (
    <Message
      data-slot="thread-assistant-message"
      data-author={author?.id}
      align="start"
      size={size}
      className={cn("cn-thread-assistant-message", className)}
      {...props}
    >
      <MessageContent>
        {showAuthor && message.author ? (
          <ThreadAuthorHeader author={message.author} />
        ) : null}
        {children ??
          (components ? (
            <ThreadReplyComponents replyId={message.id}>
              {body}
            </ThreadReplyComponents>
          ) : (
            body
          ))}
        {live ? (
          // The actions' room, so the text doesn't jump when the reply ends.
          // No MessageFooter: its style asks :has() of the message, and each
          // token would restyle all of it.
          <MessageActions aria-hidden />
        ) : (
          <MessageFooter reveal={isLast ? "always" : "hover"}>
            <MessageActions>
              {run.status === "cancelled" ? (
                <MessageStopped
                  onContinue={
                    actions.continue && isLast
                      ? () => actions.continue?.(message.id)
                      : undefined
                  }
                />
              ) : null}
              {turn.answer ? (
                <MessageActionCopy text={getThreadMessageText(message)} />
              ) : null}
              {retry ? (
                <MessageActionRetry onRetry={() => retry(message.id)} />
              ) : null}
              {feedback ? (
                <MessageActionFeedback
                  value={message.feedback ?? null}
                  onValueChange={(value) => {
                    const next = value ?? message.feedback
                    if (next) feedback(message.id, next)
                  }}
                />
              ) : null}
              {selectBranch ? (
                <MessageBranch
                  index={message.branch.index}
                  count={message.branch.count}
                  onIndexChange={(index) => selectBranch(message.id, index)}
                />
              ) : null}
            </MessageActions>
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  )
}

/** A line between turns: "Scout joined", "Compacted the conversation". */
function ThreadSystemMessage({
  className,
  ...props
}: React.ComponentProps<"p">) {
  const { message } = useThreadRow()
  if (message.role !== "system") return null
  return (
    <p
      data-slot="thread-system-message"
      className={cn("cn-thread-system-message", className)}
      {...props}
    >
      {message.text}
    </p>
  )
}

// ── Composer ────────────────────────────────────────────────────────────────

/** Chat Input's vocabulary: a run waiting for the person still has stop. */
function toChatInputStatus(status: ThreadStatus): ChatInputStatus {
  return status === "awaiting" ? "streaming" : status
}

/**
 * Chat Input's props from the thread: status, send, stop, queue, recall and
 * the draft handed back after an edit or retry.
 */
/** One value from the controller; renders only when that value changes. */
function useControllerValue<T>(
  store: ThreadControllerStore,
  select: (controller: ThreadController) => T
) {
  const get = () => select(store.get())
  return React.useSyncExternalStore(store.subscribe, get, get)
}

const selectStatus = (controller: ThreadController) => controller.status
const selectDraft = (controller: ThreadController) => controller.draft
const selectCanStop = (controller: ThreadController) =>
  controller.stop !== undefined
const selectHasQueue = (controller: ThreadController) =>
  controller.queue !== undefined
const selectCanRecall = (controller: ThreadController) =>
  controller.recallQueued !== undefined

function useThreadComposer() {
  const {
    composerRef,
    references,
    controller: store,
  } = useThreadContext("useThreadComposer")
  // Only what the composer draws, each read alone: a delta changes none of
  // them, so a composer that's memoized doesn't render with every token.
  const status = useControllerValue(store, selectStatus)
  const draft = useControllerValue(store, selectDraft)
  const canStop = useControllerValue(store, selectCanStop)
  const hasQueue = useControllerValue(store, selectHasQueue)
  const canRecall = useControllerValue(store, selectCanRecall)

  React.useEffect(() => {
    if (draft === undefined || !composerRef.current) return
    const current = composerRef.current.getValue()
    const text = current.trim() ? `${current}\n\n${draft}` : draft
    composerRef.current.setValue(text, text.length)
    store.get().takeDraft?.()
  }, [composerRef, draft, store])

  const onSubmit = React.useCallback(
    (value: string, parts?: readonly ChatInputPart[]) => {
      if (!value.trim()) return
      // Reference chips go as links the model reads and the bubble redraws.
      const hasReferences = parts?.some(
        (part) => part.type === "mention" && references.current.has(part.id)
      )
      store.get().send({
        text:
          hasReferences && parts
            ? joinChatReferences(parts, references.current)
            : value,
      })
      references.current.clear()
    },
    [references, store]
  )
  const onStop = React.useCallback(() => store.get().stop?.(), [store])
  const onRecall = React.useCallback(
    () => store.get().recallQueued?.(),
    [store]
  )

  return React.useMemo(
    () =>
      ({
        status: toChatInputStatus(status),
        onSubmit,
        onStop: canStop ? onStop : undefined,
        queue: hasQueue,
        onRecall: canRecall ? onRecall : undefined,
        apiRef: composerRef,
      }) satisfies Partial<React.ComponentProps<typeof ChatInput>>,
    [
      status,
      onSubmit,
      canStop,
      onStop,
      hasQueue,
      canRecall,
      onRecall,
      composerRef,
    ]
  )
}

function useRequests() {
  const { components } = useThreadContext("ThreadRequest")
  const controller = useThreadController("ThreadRequest")
  const head = controller.messages.at(-1)
  return React.useMemo(() => {
    if (head?.role !== "assistant") return { reply: undefined, requests: [] }
    // An ask component pinned or on the rail is answered where it is; only
    // one placed in the composer takes the composer's place.
    const requests = splitChainTurn(head.run).requests.filter((step) => {
      if (step.approval === "requested") return true
      const entry = matchChatComponent(step, components)
      return entry ? entry.definition.placement === "composer" : true
    })
    return { reply: head, requests }
  }, [head, components])
}

/**
 * The dock under the transcript. It floats over the end with a fade, and
 * its height pads the transcript, so the last line is never hidden. It holds
 * the banner, the queue and Chat Input, or the request the run waits on.
 */
function ThreadComposer({
  className,
  children,
  trays,
  ref,
  ...props
}: React.ComponentProps<"div"> & {
  /**
   * The app's own trays, furthest back first: the goal at level 3, the run's
   * background tasks at level 2. They fold into one stack with the queue.
   */
  trays?: React.ReactNode
}) {
  const context = useThreadContext("ThreadComposer")
  const { requests } = useRequests()
  const localRef = React.useRef<HTMLDivElement>(null)
  const setRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      localRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref]
  )

  // The dock's height feeds the transcript's bottom padding and the jump
  // button's offset. It changes every frame while the composer animates its
  // height, so it is written on those two elements alone: a custom property
  // on the thread would be inherited by every message and restyle the whole
  // transcript each frame. Padding isn't inherited.
  React.useEffect(() => {
    const dock = localRef.current
    const thread = dock?.closest<HTMLElement>("[data-slot=thread]")
    if (!dock || !thread || typeof ResizeObserver === "undefined") return
    const apply = () => {
      const height = `${dock.offsetHeight}px`
      const content = thread.querySelector<HTMLElement>(
        "[data-slot=message-scroller-content]"
      )
      // Centred with no messages, the transcript keeps its own padding.
      if (content && thread.dataset.empty === "center") {
        content.style.removeProperty("padding-bottom")
      } else if (content) {
        content.style.setProperty(
          "padding-bottom",
          `calc(${height} + var(--density-8))`
        )
      }
      for (const button of thread.querySelectorAll<HTMLElement>(
        "[data-slot=message-scroller-button]"
      )) {
        button.style.setProperty("--thread-composer-height", height)
      }
    }
    const resize = new ResizeObserver(apply)
    resize.observe(dock)
    const empty = new MutationObserver(apply)
    empty.observe(thread, { attributeFilter: ["data-empty"] })
    return () => {
      resize.disconnect()
      empty.disconnect()
    }
  }, [])

  const isWaiting = context.approvals === "composer" && requests.length > 0
  // A request and the message field swap places, and the one that had focus
  // unmounts. Focus moves to what takes its place, so a keyboard keeps its
  // place: the field after an answer, the request when one arrives while
  // nothing else has focus (a suggestion that sent the message is gone too).
  const focusWithin = React.useRef(false)
  const wasWaiting = React.useRef(isWaiting)
  React.useEffect(() => {
    const had = wasWaiting.current
    wasWaiting.current = isWaiting
    if (had === isWaiting) return
    const active = document.activeElement
    if (active && active !== document.body) return
    if (!isWaiting && !focusWithin.current) return
    const target = isWaiting
      ? "[data-slot=thread-request] :is(button, input, textarea, [tabindex]:not([tabindex='-1']))"
      : "textarea, [contenteditable=true]"
    localRef.current?.querySelector<HTMLElement>(target)?.focus()
  }, [isWaiting])
  return (
    <div
      ref={setRef}
      data-slot="thread-composer"
      data-request={isWaiting ? "" : undefined}
      className={cn("cn-thread-composer", className)}
      {...props}
      onFocus={(event) => {
        focusWithin.current = true
        props.onFocus?.(event)
      }}
      onBlur={(event) => {
        const next = event.relatedTarget
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
          // A blur with nowhere to go may be the focused button unmounting.
          if (next !== null) focusWithin.current = false
        }
        props.onBlur?.(event)
      }}
    >
      <ThreadPip />
      <ThreadBanner />
      {isWaiting ? (
        <ThreadRequest />
      ) : (
        <>
          <ThreadQueue trays={trays} />
          {children ?? <ThreadChatInput />}
        </>
      )}
    </div>
  )
}

// Memoized: the dock renders with every delta (its requests read the
// reply), and Chat Input reads only the status, so it skips those renders.
const ThreadChatInput = React.memo(function ThreadChatInput() {
  const composer = useThreadComposer()
  return (
    <ChatInput {...composer} className="cn-thread-chat-input">
      {/* Chips: references a component drafted, and any picked mention. */}
      <ChatInputTextarea
        aria-label="Message"
        placeholder="Ask anything"
        mentionChips
      />
      <ChatInputFooter>
        <ChatInputTools />
        <ChatInputActions>
          <ChatInputSubmit />
        </ChatInputActions>
      </ChatInputFooter>
    </ChatInput>
  )
})

const APPROVAL_TITLES: Partial<Record<ChainToolStep["kind"], string>> = {
  terminal: "Run this command?",
  edit: "Make this change?",
  request: "Send this request?",
  mcp: "Allow this tool?",
}

function getStepCommand(step: ChainToolStep) {
  const input = step.input as Record<string, unknown> | undefined
  const command = input?.command ?? input?.cmd
  if (typeof command === "string") return command
  if (Array.isArray(command)) return command.join(" ")
  return getToolStepTarget(step)
}

/**
 * The request the run waits on, in the composer's place: an approval or a
 * question, one at a time, with "1 of 3" when several wait.
 */
function ThreadRequest({ className, ...props }: React.ComponentProps<"div">) {
  const { components } = useThreadContext("ThreadRequest")
  const controller = useThreadController("ThreadRequest")
  const { reply, requests } = useRequests()
  const [request] = requests
  if (!reply || !request || !controller.respond) return null
  const respond = controller.respond
  const answer = (response: Parameters<typeof respond>[2]) =>
    respond(reply.id, request.id, response)

  return (
    <div
      data-slot="thread-request"
      className={cn("cn-thread-request", className)}
      {...props}
    >
      {request.approval === "requested" ? (
        <ToolApproval
          key={request.id}
          placement="composer"
          status="pending"
          title={APPROVAL_TITLES[request.kind] ?? "Allow this call?"}
          tool={request.name}
          index={requests.length > 1 ? 1 : undefined}
          total={requests.length > 1 ? requests.length : undefined}
          scopes={[{ id: "thread", label: "In this chat" }]}
          onApprove={() => answer({ type: "approval", approved: true })}
          onAlwaysAllow={() =>
            answer({ type: "approval", approved: true, always: true })
          }
          askReason
          onDeny={(reason) =>
            answer({ type: "approval", approved: false, reason })
          }
        >
          {getStepCommand(request) ? (
            <ToolApprovalCode code={getStepCommand(request)!} />
          ) : null}
        </ToolApproval>
      ) : getChainQuestion(request) ||
        !matchChatComponent(request, components) ? (
        <ThreadQuestion
          key={request.id}
          step={request}
          onAnswer={(value) => answer({ type: "answer", value })}
        />
      ) : (
        <ThreadReplyComponents replyId={reply.id}>
          <ChatComponentStep key={request.id} step={request} where="composer" />
        </ThreadReplyComponents>
      )}
    </div>
  )
}

function ThreadQuestion({
  step,
  onAnswer,
}: {
  step: ChainToolStep
  onAnswer: (value: string) => void
}) {
  const question = React.useMemo(() => getChainQuestion(step), [step])
  const name = `question-${step.id}`
  const items = React.useMemo(
    () => [
      {
        name,
        title: question?.prompt ?? "The agent has a question",
        required: true,
        choices: (question?.options ?? []).map((option) => ({
          value: option.id,
          label: option.label,
        })),
      },
    ],
    [name, question]
  )
  return (
    <Questionnaire
      items={items}
      advanceOnSelect
      aria-label="Question from the agent"
      className="cn-thread-question"
      onSubmit={(event) => {
        event.preventDefault()
        const value = new FormData(event.currentTarget).get(name)
        const option = question?.options?.find((entry) => entry.id === value)
        onAnswer(option?.label ?? (typeof value === "string" ? value : ""))
      }}
    >
      <QuestionnaireItem name={name} required>
        <QuestionnaireTitle>{items[0]!.title}</QuestionnaireTitle>
        {items[0]!.choices.length > 0 ? (
          <QuestionnaireChoices>
            {items[0]!.choices.map((choice) => (
              <QuestionnaireChoice key={choice.value} value={choice.value}>
                {choice.label}
              </QuestionnaireChoice>
            ))}
          </QuestionnaireChoices>
        ) : (
          <QuestionnaireInput aria-label="Your answer" />
        )}
      </QuestionnaireItem>
      <QuestionnaireActions>
        <QuestionnaireSubmit>Answer</QuestionnaireSubmit>
      </QuestionnaireActions>
    </Questionnaire>
  )
}

// ── Panel and dock ──────────────────────────────────────────────────────────

const CloseIcon = () => (
  <IconPlaceholder
    lucide="XIcon"
    tabler="IconX"
    hugeicons="Cancel01Icon"
    phosphor="XIcon"
    remixicon="RiCloseLine"
  />
)

/**
 * The component opened in the panel: beside the transcript when the thread
 * is at least 960px wide, and a Sheet below that. It's a complementary
 * region that takes focus when it opens; closing gives focus back.
 */
function ThreadPanel({ className, ...props }: React.ComponentProps<"aside">) {
  const { panel, isWide, closeComponent } = useThreadContext("ThreadPanel")
  const entry = useChatComponentNode(panel)
  const headingRef = React.useRef<HTMLHeadingElement>(null)
  React.useEffect(() => {
    if (panel !== undefined && isWide) headingRef.current?.focus()
  }, [panel, isWide])
  if (panel === undefined) return null
  const title = entry?.title ?? "Panel"
  const close = () => closeComponent(panel)
  if (!isWide) {
    return (
      <Sheet open onOpenChange={(open) => !open && close()}>
        <SheetContent side="bottom" className="cn-thread-panel-sheet">
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
          </SheetHeader>
          <ChatComponentOutlet id={panel} className="cn-thread-panel-body" />
        </SheetContent>
      </Sheet>
    )
  }
  return (
    <aside
      data-slot="thread-panel"
      aria-label={title}
      className={cn("cn-thread-panel flex flex-col", className)}
      {...props}
    >
      <div className="cn-thread-panel-header flex items-center">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="cn-thread-panel-title min-w-0 flex-1 truncate"
        >
          {title}
        </h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Close panel"
          onClick={close}
        >
          <CloseIcon />
        </Button>
      </div>
      <ChatComponentOutlet id={panel} className="cn-thread-panel-body" />
    </aside>
  )
}

/**
 * The playing component docked above the composer while its card is out of
 * view. Return scrolls to the card, which takes it back; Close pauses it.
 * It never takes focus by itself.
 */
function ThreadPip({ className, ...props }: React.ComponentProps<"div">) {
  const { pip, closeComponent } = useThreadContext("ThreadPip")
  const entry = useChatComponentNode(pip)
  if (pip === undefined) return null
  const title = entry?.title ?? "Playing"
  return (
    <div
      data-slot="thread-pip"
      role="group"
      aria-label={title}
      className={cn("cn-thread-pip flex items-center", className)}
      {...props}
    >
      <ChatComponentOutlet id={pip} className="cn-thread-pip-body" />
      <span className="cn-thread-pip-title min-w-0 flex-1 truncate">
        {title}
      </span>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          const card = document.querySelector(
            `[data-chat-component="${CSS.escape(pip)}"]`
          )
          card?.scrollIntoView({
            block: "center",
            behavior: getScrollBehavior(card),
          })
        }}
      >
        Return
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Close player"
        onClick={() => {
          entry?.node.querySelectorAll("video, audio").forEach((media) => {
            ;(media as HTMLMediaElement).pause()
          })
          closeComponent(pip)
        }}
      >
        <CloseIcon />
      </Button>
    </div>
  )
}

function formatWait(ms: number) {
  const seconds = Math.max(1, Math.ceil(ms / 1000))
  return seconds < 60 ? `${seconds}s` : `${Math.ceil(seconds / 60)}m`
}

function useNow(isTicking: boolean) {
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    if (!isTicking) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [isTicking])
  return now
}

/**
 * Thread-wide state above the input: offline, reconnecting, rate limited.
 * Children add the app's own, such as the context nearly full.
 */
function ThreadBanner({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const controller = useThreadController("ThreadBanner")
  const { connection, retryAt, resume } = controller
  const now = useNow(retryAt !== undefined)
  const waiting = retryAt !== undefined && retryAt > now
  const words =
    connection === "offline"
      ? "You're offline. Messages wait until you're back."
      : connection === "reconnecting"
        ? "Reconnecting…"
        : waiting
          ? `Rate limited · try again in ${formatWait(retryAt - now)}`
          : undefined
  if (!words && !children) return null
  return (
    <div
      data-slot="thread-banner"
      data-state={
        connection === "online"
          ? waiting
            ? "rate-limited"
            : "app"
          : connection
      }
      role="status"
      className={cn("cn-thread-banner", className)}
      {...props}
    >
      {words ? (
        <>
          <span className="cn-thread-banner-text">{words}</span>
          {connection === "reconnecting" && resume ? (
            <Button variant="ghost" size="xs" onClick={resume}>
              Retry
            </Button>
          ) : null}
        </>
      ) : null}
      {children}
    </div>
  )
}

/** The app's trays as a list, so a Fragment of them folds like separate trays. */
function toTrayList(trays: React.ReactNode) {
  return React.Children.toArray(trays).flatMap((child) =>
    React.isValidElement<{ children?: React.ReactNode }>(child) &&
    child.type === React.Fragment
      ? React.Children.toArray(child.props.children)
      : [child]
  )
}

/**
 * The queue, in Chat Input's first tray: Edit, Remove and Send now. The
 * app's `trays` stack behind it.
 */
function ThreadQueue({
  className,
  trays,
  ...props
}: React.ComponentProps<typeof ChatInputTray> & {
  /** The app's own trays, furthest back first, in the same stack. */
  trays?: React.ReactNode
}) {
  const { composerRef } = useThreadContext("ThreadQueue")
  const controller = useThreadController("ThreadQueue")
  const { queue, removeQueued, sendQueuedNow } = controller
  const appTrays = toTrayList(trays)
  if (!queue?.length && appTrays.length === 0) return null
  if (!queue?.length) {
    return (
      <ChatInputTrays className="cn-thread-trays">{appTrays}</ChatInputTrays>
    )
  }
  return (
    <ChatInputTrays className="cn-thread-trays">
      {appTrays}
      <ChatInputTray
        data-slot="thread-queue"
        level={1}
        role="list"
        aria-label="Queued messages"
        className={cn("cn-thread-queue", className)}
        {...props}
      >
        {queue.map((queued) => (
          <ChatInputTrayItem key={queued.id} role="listitem">
            <IconPlaceholder
              lucide="ListEndIcon"
              tabler="IconListDetails"
              hugeicons="LeftToRightListDashIcon"
              phosphor="ListPlusIcon"
              remixicon="RiPlayListAddLine"
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 truncate">{queued.input.text}</span>
            {removeQueued ? (
              <ChatInputButton
                aria-label={`Edit: ${queued.input.text}`}
                title="Edit in the composer"
                onClick={() => {
                  removeQueued(queued.id)
                  const text = queued.input.text
                  composerRef.current?.setValue(text, text.length)
                }}
              >
                <IconPlaceholder
                  lucide="PencilIcon"
                  tabler="IconPencil"
                  hugeicons="PencilEdit01Icon"
                  phosphor="PencilSimpleIcon"
                  remixicon="RiPencilLine"
                />
              </ChatInputButton>
            ) : null}
            {sendQueuedNow ? (
              <ChatInputButton
                aria-label={`Send now: ${queued.input.text}`}
                title="Send this now, stopping the reply"
                onClick={() => sendQueuedNow(queued.id)}
              >
                <IconPlaceholder
                  lucide="CornerDownRightIcon"
                  tabler="IconCornerDownRight"
                  hugeicons="ArrowMoveDownRightIcon"
                  phosphor="ArrowElbowDownRightIcon"
                  remixicon="RiCornerDownRightLine"
                />
                <span>Send now</span>
              </ChatInputButton>
            ) : null}
            {removeQueued ? (
              <ChatInputButton
                aria-label={`Remove: ${queued.input.text}`}
                title="Remove from the queue"
                onClick={() => removeQueued(queued.id)}
              >
                <IconPlaceholder
                  lucide="Trash2Icon"
                  tabler="IconTrash"
                  hugeicons="Delete02Icon"
                  phosphor="TrashIcon"
                  remixicon="RiDeleteBinLine"
                />
              </ChatInputButton>
            ) : null}
          </ChatInputTrayItem>
        ))}
      </ChatInputTray>
    </ChatInputTrays>
  )
}

export {
  Thread,
  ThreadAssistantMessage,
  ThreadBanner,
  ThreadComposer,
  ThreadEmpty,
  ThreadHistory,
  ThreadMessages,
  ThreadPanel,
  ThreadPip,
  ThreadQueue,
  ThreadRequest,
  ThreadScrollButton,
  ThreadSuggestion,
  ThreadSuggestions,
  ThreadSystemMessage,
  ThreadUserMessage,
  ThreadViewport,
  useThread,
  useThreadComposer,
  useThreadMessage,
  type ThreadChainOptions,
  type ThreadMessageRender,
  type ThreadProps,
}
