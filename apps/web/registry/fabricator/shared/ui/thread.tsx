"use client"

import * as React from "react"
import { cn } from "cn"

import {
  type ChainAnswer,
  type ChainNarration,
  type ChainStep,
  type ChainToolStep,
  flattenSteps,
  getChainChanges,
  getShownDiffs,
  getStepQuestions,
  isChainRequest,
  isChainRunLive,
  splitChainTurn,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import {
  type ChatReference,
  getChainQuestion,
  getChatArtifacts,
  getChatReferenceId,
  joinChatReferences,
  matchChatComponent,
  parseChatReferences,
  splitChatReferences,
  toChatReferenceText,
} from "@/registry/bases/__base__/lib/chat-component-model"
import { splitChatInputParts } from "@/registry/bases/__base__/lib/chat-input-mentions-model"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import {
  type LiveText,
  LiveTextContext,
} from "@/registry/bases/__base__/lib/live-text"
import { getScrollBehavior } from "@/registry/bases/__base__/lib/motion-policy"
import {
  canEditMessage,
  canRetryMessage,
  getDraftInput,
  getReplySources,
  getThreadActivity,
  getThreadDay,
  getThreadMessageText,
  getThreadPresence,
  getThreadRequestCommand,
  getThreadRequestParameters,
  type ThreadAttachment,
  type ThreadAuthor,
  type ThreadController,
  type ThreadInput,
  type ThreadMessage,
  type ThreadReplyChanges,
  type ThreadRequestParameter,
  type ThreadStatus,
} from "@/registry/bases/__base__/lib/thread-model"
import { AgentMark } from "@/registry/bases/__base__/ui/agent-mark"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ChainOfThought,
  ChainOfThoughtDiffs,
  type ChainRenderStep,
  type ChainToolViews,
  isToolViewPinned,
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
  type ChatInputAttached,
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
  type useChatInputAttachments,
} from "@/registry/bases/__base__/ui/chat-input"
import {
  CitationGroup,
  CitationList,
  CitationProvider,
  Citations,
} from "@/registry/bases/__base__/ui/citation"
import { FileDiffStats } from "@/registry/bases/__base__/ui/file-diff"
import {
  Markdown,
  type MarkdownComponents,
  type MarkdownMentionCheck,
} from "@/registry/bases/__base__/ui/markdown"
import {
  Message,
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
import {
  MessageResponse,
  MessageResponseMentionChip,
} from "@/registry/bases/__base__/ui/message-response"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerHistory,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
  useMessageScrollerUnread,
} from "@/registry/bases/__base__/ui/message-scroller"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireHeader,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@/registry/bases/__base__/ui/questionnaire"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/bases/__base__/ui/sheet"
import { TodoList } from "@/registry/bases/__base__/ui/todo-list"
import {
  ToolApproval,
  ToolApprovalCode,
  ToolApprovalDescription,
  ToolApprovalDetails,
  ToolApprovalParameter,
  ToolApprovalParameters,
} from "@/registry/bases/__base__/ui/tool-approval"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// ── Context ─────────────────────────────────────────────────────────────────

type ThreadChainOptions = {
  /**
   * What the agent says between its steps: `interleaved` (default) keeps it
   * in the reply when the work folds; the others fold it too.
   */
  narration?: ChainNarration
  /** While a run works, shows only this many newest lines. */
  liveEdge?: number
  renderStep?: ChainRenderStep
  /** Steps that stay in the reply when the work folds. */
  isPinned?: (step: ChainStep) => boolean
  /** Who a sub-agent call is, for its face and name on its line. */
  resolveAgent?: (step: ChainToolStep) => ThreadAuthor | undefined
  /**
   * Every reply uses tools, as a coding agent's does: its line and the one
   * over the composer are there from the first moment, so neither arrives
   * and moves the page.
   */
  expectWork?: boolean
}

/**
 * Draws a system message of its `kind`, from its `data`: "Switched to Codex",
 * a release that finished. Without one, or if it throws, its text shows.
 */
type ThreadNotices = Readonly<
  Record<string, React.ComponentType<{ message: ThreadMessage }>>
>

/** Chat Input's files, from `useChatInputAttachments`. */
type ThreadFiles = ReturnType<typeof useChatInputAttachments>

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
  /** The plan shows over the composer, so replies leave it out. */
  hidePlan: boolean
  setPlanLine: (hasLine: boolean) => void
  size: "sm" | "default" | "lg"
  /** The composer's draft, for suggestions that fill it and queued messages taken back. */
  composerRef: React.RefObject<ChatInputApi | null>
  /** Where the composer sits while there are no messages; set by ThreadEmpty. */
  setEmptyPlacement: (placement: ThreadEmptyPlacement | null) => void
  components?: readonly ChatComponentItem[]
  /** Reference chips in the composer, by mention id, for the text they send. */
  references: React.RefObject<Map<string, Omit<ChatReference, "kind" | "id">>>
  /** The composer's files, when the app takes them. */
  files: React.RefObject<ThreadFiles | null>
  /** Puts a message back in the draft: its words, chips and files. */
  restoreInput: (input: ThreadInput, options?: { append?: boolean }) => void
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
  | "assistant"
  | "chain"
  | "approvals"
  | "hidePlan"
  | "size"
  | "components"
  | "composerRef"
> &
  Pick<
    ThreadProps,
    | "onReview"
    | "renderActions"
    | "tools"
    | "notices"
    | "markdownComponents"
    | "mentions"
    | "isKnownMention"
  > & {
    actions: Pick<
      ThreadController,
      | "edit"
      | "retry"
      | "canEdit"
      | "canRetry"
      | "editMode"
      | "selectBranch"
      | "continue"
      | "respond"
      | "feedback"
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
  /**
   * Where a pending approval or question waits: at the end of the reply
   * (`inline`, the default), with the composer free to answer it in words,
   * or in the composer's place.
   */
  approvals?: "composer" | "inline"
  /** Shows Review beside the files a reply changed, such as to open a panel. */
  onReview?: (message: ThreadMessage) => void
  /** Message's reading size: `sm` for side panels. */
  size?: "sm" | "default" | "lg"
  /**
   * The app's own UI for matching calls: `[poster.render(PosterCard)]`.
   * Each renders in every state of its call, with the thread's actions.
   */
  components?: readonly ChatComponentItem[]
  /**
   * Buttons of the app's own on a settled message, after the kit's: Fork.
   * Keep it stable (`useCallback`), or every message draws again.
   */
  renderActions?: (message: ThreadMessage) => React.ReactNode
  /**
   * The app's own view for a tool, by its name, `mcp__server__*` or its kind:
   * `{ run_browser: { view: BrowserRun } }`. Keep it outside the component.
   */
  tools?: ChainToolViews
  /** Draws system messages by their `kind`. Keep it outside the component. */
  notices?: ThreadNotices
  /**
   * How a reply's Markdown draws links, pictures and languages:
   * `{ code: { mermaid: MermaidDiagram } }`. Keep it outside the component.
   */
  markdownComponents?: MarkdownComponents
  /**
   * Sigils that name something in a reply, such as `@` and `/`. Each becomes
   * Message's chip, or `markdownComponents.mention`.
   */
  mentions?: readonly string[]
  /**
   * Whether a mention names something real; unknown ones stay text. Inline
   * code is offered too. Keep it stable (`useCallback`), or every reply draws
   * again.
   */
  isKnownMention?: MarkdownMentionCheck
  /**
   * How a reply shows while it's written: `words` (default) reveals it at a
   * steady pace, `whole` shows each piece as it arrives, and nothing shimmers
   * while work runs.
   */
  liveText?: LiveText
  /**
   * The conversation's id, when one Thread shows several: each one opens
   * again where it was left.
   */
  scrollKey?: string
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

/** A message's files as the composer's own, to put them back in the draft. */
function toChatInputAttached(
  attachments: readonly ThreadAttachment[]
): ChatInputAttached[] {
  return attachments.map((attachment) => ({
    id: attachment.id ?? crypto.randomUUID(),
    name: attachment.name,
    type: attachment.mediaType,
    size: attachment.size,
    src: attachment.url,
    url: attachment.url,
    file: attachment.file instanceof File ? attachment.file : undefined,
    isUploading: false,
  }))
}

function toThreadAttachments(
  attachments: readonly ChatInputAttached[]
): ThreadAttachment[] {
  return attachments.map(({ id, name, size, type, src, url, file }) => ({
    id,
    name,
    size,
    mediaType: type,
    url: url ?? src,
    file,
  }))
}

type ThreadMention = Omit<Extract<ChatInputPart, { type: "mention" }>, "type">

/** The mentions a message was sent with, for its chips. */
function getInputMentions(input: ThreadInput): ThreadMention[] {
  const mentions = input.data?.mentions
  return Array.isArray(mentions) ? (mentions as ThreadMention[]) : []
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
  approvals = "inline",
  onReview,
  size = "default",
  components,
  renderActions,
  tools,
  notices,
  markdownComponents: givenComponents,
  mentions,
  isKnownMention,
  liveText = "words",
  scrollKey,
  scrollPosition = "last-anchor",
  className,
  children,
  style,
  ref,
  ...props
}: ThreadProps) {
  // A mention draws as Message's chip unless the app has its own.
  const hasMentions = mentions !== undefined || isKnownMention !== undefined
  const markdownComponents = React.useMemo(
    () =>
      hasMentions
        ? { mention: MessageResponseMentionChip, ...givenComponents }
        : givenComponents,
    [hasMentions, givenComponents]
  )
  // By value, so a literal array doesn't draw every reply again.
  const sigilKey = mentions?.length ? mentions.join(" ") : undefined
  const mentionSigils = React.useMemo(() => sigilKey?.split(" "), [sigilKey])
  const composerRef = React.useRef<ChatInputApi | null>(null)
  const references = React.useRef(
    new Map<string, Omit<ChatReference, "kind" | "id">>()
  )
  // ThreadEmpty says where the composer goes once it mounts. Read from the
  // children until then, or a thread drawn on the server moves its composer.
  const [emptyPlacement, setEmptyPlacement] = React.useState(() =>
    children == null ? "center" : findEmptyPlacement(children)
  )
  // The same for the line over the composer, which takes the plan.
  const [hidePlan, setPlanLine] = React.useState(() => {
    if (children == null) return true
    const composer = findElement(children, ThreadComposer)
    return composer !== undefined && composer.props.trays == null
  })
  const files = React.useRef<ThreadFiles | null>(null)
  const restoreInput = React.useCallback(
    (input: ThreadInput, { append = false }: { append?: boolean } = {}) => {
      const api = composerRef.current
      if (!api) return
      for (const reference of parseChatReferences(input.text)) {
        references.current.set(getChatReferenceId(reference), reference)
      }
      const mentions = getInputMentions(input)
      const parts = splitChatReferences(input.text).flatMap<ChatInputPart>(
        (part) =>
          part.type === "text"
            ? splitChatInputParts(part.text, mentions)
            : [{ ...part, start: 0, end: 0 }]
      )
      const current = append && api.getValue().trim() ? api.getParts() : []
      const next: ChatInputPart[] =
        current.length > 0
          ? [...current, { type: "text", text: "\n\n" }, ...parts]
          : parts
      api.setParts(next, Number.MAX_SAFE_INTEGER)
      if (input.attachments?.length) {
        files.current?.restore(toChatInputAttached(input.attachments))
      }
    },
    []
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

  const chainPinned = chain?.isPinned
  const isToolPinned = React.useMemo(
    () =>
      tools
        ? (step: ChainStep) =>
            (chainPinned?.(step) ?? false) || isToolViewPinned(tools, step)
        : chainPinned,
    [tools, chainPinned]
  )
  const isPinned = useChatComponentPinning(isToolPinned, components)
  const chainOptions = React.useMemo<ThreadChainOptions>(
    () => ({
      ...chain,
      narration: chain?.narration ?? "interleaved",
      isPinned: components ? isPinned : isToolPinned,
    }),
    [chain, components, isPinned, isToolPinned]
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
        void send({ text: [...links, text].filter(Boolean).join(" ") })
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
      hidePlan,
      setPlanLine,
      size,
      composerRef,
      setEmptyPlacement,
      components,
      references,
      files,
      restoreInput,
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
      hidePlan,
      size,
      components,
      restoreInput,
      panel,
      pip,
      isWide,
      closeComponent,
    ]
  )
  const {
    edit,
    retry,
    canEdit,
    canRetry,
    editMode,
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
      hidePlan,
      size,
      components,
      composerRef,
      onReview,
      renderActions,
      tools,
      notices,
      markdownComponents,
      mentions: mentionSigils,
      isKnownMention,
      actions: {
        edit,
        retry,
        canEdit,
        canRetry,
        editMode,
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
      hidePlan,
      size,
      components,
      onReview,
      renderActions,
      tools,
      notices,
      markdownComponents,
      mentionSigils,
      isKnownMention,
      edit,
      retry,
      canEdit,
      canRetry,
      editMode,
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
        {scrollKey === undefined ? null : (
          <ThreadScrollMemory
            scrollKey={scrollKey}
            isEmpty={isEmpty}
            rootRef={rootRef}
          />
        )}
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
        <LiveTextContext value={liveText}>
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
        </LiveTextContext>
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

type ScrollPlace = { atEnd: true } | { atEnd: false; id: string; top: number }

/** Where each conversation was left, for the last ones shown on the page. */
const scrollPlaces = new Map<string, ScrollPlace>()
const SCROLL_PLACES_LIMIT = 100

/**
 * Remembers the message at the top of the view for each conversation, and
 * goes back to it when the thread shows that one again. A message rather than
 * a distance: rows that aren't on screen only guess their height.
 */
function ThreadScrollMemory({
  scrollKey,
  isEmpty,
  rootRef,
}: {
  scrollKey: string
  isEmpty: boolean
  rootRef: React.RefObject<HTMLElement | null>
}) {
  const { scrollToMessage, scrollToEnd } = useMessageScroller()

  React.useLayoutEffect(() => {
    const place = scrollPlaces.get(scrollKey)
    // Message Scroller opens a conversation it hasn't shown before.
    if (!place || isEmpty) return
    let isLeft = false
    const go = () => {
      if (isLeft) return
      if (place.atEnd) scrollToEnd({ behavior: "auto" })
      else {
        scrollToMessage(place.id, { align: "start", scrollMargin: place.top })
      }
    }
    go()
    // After Message Scroller has seen the new rows, still before they paint.
    queueMicrotask(go)
    // Rows get their real heights over the next frames: settle on them.
    let frame = 0
    let framesLeft = 6
    const settle = () => {
      go()
      if (--framesLeft > 0) frame = requestAnimationFrame(settle)
    }
    frame = requestAnimationFrame(settle)
    return () => {
      isLeft = true
      cancelAnimationFrame(frame)
    }
  }, [scrollKey, isEmpty, scrollToMessage, scrollToEnd])

  // An effect, as the thread's own ref isn't set yet in a child's layout one.
  React.useEffect(() => {
    const viewport = rootRef.current?.querySelector<HTMLElement>(
      "[data-slot=message-scroller-viewport]"
    )
    if (!viewport || isEmpty) return
    const target = viewport
    const getRows = () => [
      ...target.querySelectorAll<HTMLElement>("[data-message-id]"),
    ]

    function record() {
      const top = target.getBoundingClientRect().top
      const atEnd =
        target.scrollHeight - target.clientHeight - target.scrollTop <= 8
      const rows = atEnd ? [] : getRows()
      // Rows stack, so a binary search finds the first one still in view.
      let low = 0
      let high = rows.length - 1
      while (low < high) {
        const middle = (low + high) >> 1
        if (rows[middle]!.getBoundingClientRect().bottom > top) high = middle
        else low = middle + 1
      }
      const row = rows[low]
      if (!atEnd && !row?.dataset.messageId) return
      // Message Scroller aligns under its content's own padding.
      const inset = row?.parentElement
        ? parseFloat(getComputedStyle(row.parentElement).paddingTop) || 0
        : 0
      scrollPlaces.delete(scrollKey)
      scrollPlaces.set(
        scrollKey,
        row?.dataset.messageId
          ? {
              atEnd: false,
              id: row.dataset.messageId,
              top: row.getBoundingClientRect().top - top - inset,
            }
          : { atEnd: true }
      )
      const [oldest] = scrollPlaces.keys()
      if (scrollPlaces.size > SCROLL_PLACES_LIMIT && oldest !== undefined) {
        scrollPlaces.delete(oldest)
      }
    }
    // Once the reader rests: following a reply scrolls on every frame.
    let timer = 0
    const onScroll = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(record, 100)
    }
    target.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.clearTimeout(timer)
      target.removeEventListener("scroll", onScroll)
    }
  }, [scrollKey, isEmpty, rootRef])
  return null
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

/** The first element of a component among these, at any depth. */
function findElement<Props extends object>(
  children: React.ReactNode,
  type: React.ComponentType<Props>
): React.ReactElement<Props> | undefined {
  for (const child of React.Children.toArray(children)) {
    if (!React.isValidElement<{ children?: React.ReactNode }>(child)) continue
    if (child.type === type) return child as React.ReactElement<Props>
    const found = findElement(child.props.children, type)
    if (found) return found
  }
  return undefined
}

/** The placement a ThreadEmpty among these elements asks for, if there is one. */
function findEmptyPlacement(
  children: React.ReactNode
): ThreadEmptyPlacement | null {
  const empty = findElement(children, ThreadEmpty)
  return empty ? (empty.props.placement ?? "center") : null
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
          void controller.send({ text: prompt })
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
  groupBy,
}: {
  /** `day` puts a label over each day's first message, which stays in view. */
  groupBy?: "day"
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
  const now = useDay(groupBy === "day")
  let day: string | undefined
  const labels = new Map<string, string>()
  if (now !== undefined) {
    for (const { id, createdAt } of messages) {
      if (createdAt === undefined) continue
      const next = getThreadDay(createdAt, now)
      if (next.key !== day) labels.set(id, next.label)
      day = next.key
    }
  }
  const drawn = messages.map((message, index) => {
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
  if (labels.size === 0) return drawn
  return drawn.flatMap((element, index) => {
    const { id } = messages[index]!
    const label = labels.get(id)
    return label
      ? [<ThreadDay key={`day-${id}`}>{label}</ThreadDay>, element]
      : [element]
  })
}

const MINUTE = 60_000

/**
 * The time to the minute, for labels that say "Today", so they change at
 * midnight. Undefined on the server, which doesn't know the reader's day.
 */
function useDay(isOn: boolean) {
  return React.useSyncExternalStore(
    React.useCallback(
      (listener) => {
        if (!isOn) return () => {}
        const timer = window.setInterval(listener, MINUTE)
        return () => window.clearInterval(timer)
      },
      [isOn]
    ),
    () => (isOn ? new Date().setHours(0, 0, 0, 0) : undefined),
    () => undefined
  )
}

/**
 * A day's label. It sticks to the top while its messages pass, and the next
 * day's slides over it.
 */
function ThreadDay({ children }: { children: string }) {
  const ref = React.useRef<HTMLDivElement>(null)
  // The viewport's top fade starts under the label instead of on it.
  React.useLayoutEffect(() => {
    const viewport = ref.current?.closest<HTMLElement>(
      "[data-slot=message-scroller-viewport]"
    )
    viewport?.setAttribute("data-days", "")
  }, [])
  return (
    <div ref={ref} data-slot="thread-day" className="cn-thread-day">
      <span className="cn-thread-day-label">{children}</span>
    </div>
  )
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
  const { message, actions, size, renderActions } = useThreadRow()
  const [isEditing, setEditing] = React.useState(false)
  const isSlow = useIsSlow(
    message.role === "user" && message.status === "sending"
  )
  if (message.role !== "user") return null
  const { edit, retry, selectBranch, editMode } = actions
  const canEdit = canEditMessage(actions, message)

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
            messageId={message.id}
            isRewind={editMode === "rewind"}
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
          // Over the gap under the message, so they hold no room of their own.
          <MessageFooter reveal="hover" className="cn-thread-user-actions">
            <MessageActions className="cn-thread-user-actions-row">
              <MessageActionCopy text={message.text} />
              {canEdit ? (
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
              {renderActions?.(message)}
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
  messageId,
  isRewind,
  onCancel,
  onSubmit,
}: {
  text: string
  messageId: string
  /** Sending drops every message after this one, so it says so first. */
  isRewind: boolean
  onCancel: () => void
  onSubmit: (text: string) => void
}) {
  const { controller } = useThreadContext("ThreadEditor")
  const apiRef = React.useRef<ChatInputApi | null>(null)
  const [dropped, setDropped] = React.useState(0)
  React.useEffect(() => {
    apiRef.current?.setValue(text, text.length)
  }, [text])
  const submit = (value: string) => {
    if (!value.trim()) return
    const { messages } = controller.get()
    const at = messages.findIndex((entry) => entry.id === messageId)
    const after = at < 0 ? 0 : messages.length - at - 1
    if (isRewind && after > 0 && dropped === 0) setDropped(after)
    else onSubmit(value)
  }
  return (
    <ChatInput
      data-slot="thread-editor"
      className="cn-thread-editor"
      defaultValue={text}
      apiRef={apiRef}
      // The draft stays while it asks.
      clearOn="accept"
      onSubmit={(value) => {
        submit(value)
        return isRewind ? Promise.reject(new Error("Kept")) : undefined
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return
        event.preventDefault()
        onCancel()
      }}
    >
      <ChatInputTextarea aria-label="Edit message" />
      <ChatInputFooter>
        <ChatInputTools>
          {dropped > 0 ? (
            <span role="status" className="cn-thread-editor-note">
              Removes the {dropped === 1 ? "message" : `${dropped} messages`}{" "}
              after it
            </span>
          ) : null}
        </ChatInputTools>
        <ChatInputActions>
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          {dropped > 0 ? (
            <Button
              type="button"
              size="sm"
              onClick={() => submit(apiRef.current?.getValue() ?? "")}
            >
              Rewind
            </Button>
          ) : (
            <ChatInputSubmit aria-label="Send edited message" />
          )}
        </ChatInputActions>
      </ChatInputFooter>
    </ChatInput>
  )
}

function ThreadAuthorHeader({ author }: { author: ThreadAuthor }) {
  return (
    <MessageHeader data-slot="thread-author" className="cn-thread-author">
      <AgentMark agent={author} className="cn-thread-author-mark" />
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

/** What waits for the person and is answered at the end of the reply. */
function getRequests(
  requests: readonly ChainToolStep[],
  components: readonly ChatComponentItem[] | undefined
) {
  // An ask component with a place of its own is answered there; only one
  // placed in the composer is asked for them.
  return requests.filter((step) => {
    if (step.approval === "requested") return true
    const entry = matchChatComponent(step, components)
    return entry ? entry.definition.placement === "composer" : true
  })
}

/**
 * What a settled reply changed: the app's own count when it gives one, or the
 * diffs of the steps here. Nothing while it writes them.
 */
function useReplyChanges(message: ThreadMessage) {
  const run = message.role === "assistant" ? message.run : undefined
  const given = message.role === "assistant" ? message.changes : undefined
  return React.useMemo((): ThreadReplyChanges | undefined => {
    if (!run || isChainRunLive(run.status)) return undefined
    if (given) return given.files > 0 ? given : undefined
    const { files, added, removed } = getChainChanges(run.steps)
    return files.length > 0
      ? { files: files.length, added, removed }
      : undefined
  }, [run, given])
}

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
    hidePlan,
    size,
    assistant,
    components,
    composerRef,
    onReview,
    renderActions,
    tools,
    markdownComponents,
    mentions,
    isKnownMention,
  } = useThreadRow()
  const run = message.role === "assistant" ? message.run : undefined
  const sources = React.useMemo(() => (run ? getReplySources(run) : []), [run])
  const changes = useReplyChanges(message)
  const hasSources = sources.length > 0
  const responseComponents = React.useMemo(
    () =>
      hasSources
        ? { ...CITE_COMPONENTS, ...markdownComponents }
        : markdownComponents,
    [hasSources, markdownComponents]
  )
  // A plan followed over the composer doesn't join the reply once the next
  // message is sent: a line would push the ones under it.
  const [wasLast] = React.useState(isLast)
  if (message.role !== "assistant" || !turn || !run) return null
  const author = message.author ?? assistant
  // In a group chat the author shows once per run of their replies.
  const showAuthor =
    message.author !== undefined &&
    !(
      previous?.role === "assistant" &&
      previous.author?.id === message.author.id
    )
  const live = isChainRunLive(run.status)
  const { respond, feedback, selectBranch } = actions
  // Rewinding, an earlier reply would take the ones after it along.
  const retry =
    canRetryMessage(actions, message) &&
    (isLast || actions.editMode !== "rewind")
      ? actions.retry
      : undefined
  const asksHere = isLast && approvals === "inline" && respond !== undefined
  const requests = asksHere ? getRequests(turn.requests, components) : []
  const asked = previous?.role === "user" ? previous.text : undefined
  // The turn's line already says it was stopped.
  const saysStopped =
    chain?.expectWork ||
    flattenSteps(run.steps).some((step) => step.type === "tool")
  const continueReply =
    actions.continue && isLast
      ? () => actions.continue?.(message.id)
      : undefined
  const body = (
    <>
      <ChainOfThought
        run={run}
        narration={chain?.narration}
        liveEdge={chain?.liveEdge}
        renderStep={chain?.renderStep}
        isPinned={chain?.isPinned}
        resolveAgent={chain?.resolveAgent}
        tools={tools}
        markdownComponents={markdownComponents}
        mentions={mentions}
        isKnownMention={isKnownMention}
        expectWork={chain?.expectWork}
        showPinned
        hidePlan={hidePlan && (isLast || wasLast)}
        collapseOffscreen={!isLast}
        request={
          requests.length > 0 ? (
            <ThreadRequest placement="inline" className="cn-thread-ask" />
          ) : asksHere && turn.requests.length > 0 ? (
            // The component that asks is on screen, so no line says it waits.
            <></>
          ) : undefined
        }
        onRetry={retry ? () => retry(message.id) : undefined}
        onEdit={
          asked
            ? () => composerRef.current?.setValue(asked, asked.length)
            : undefined
        }
      />
      {turn.answer ? (
        <MessageResponse
          streaming={live && turn.answering}
          components={responseComponents}
          mentions={mentions}
          isKnownMention={isKnownMention}
          className="cn-thread-answer"
        >
          {turn.answer}
        </MessageResponse>
      ) : null}
    </>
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
      <CitationProvider sources={sources}>
        <MessageContent className="cn-thread-reply">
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
            // The actions' room, so nothing jumps when the reply ends. No
            // MessageFooter: its style asks :has() of the message, and each
            // token would restyle all of it.
            <MessageActions aria-hidden className="cn-thread-reply-actions" />
          ) : (
            <MessageFooter
              reveal={isLast ? "always" : "hover"}
              className="cn-thread-reply-actions @container/thread-actions"
            >
              <MessageActions className="w-full">
                {run.status === "cancelled" &&
                (!saysStopped || continueReply) ? (
                  <MessageStopped onContinue={continueReply} />
                ) : null}
                {sources.length > 0 ? <Citations /> : null}
                {turn.answer ? (
                  <MessageActionCopy text={getThreadMessageText(message)} />
                ) : null}
                {/* A failure's card already says Try again. */}
                {retry && run.status !== "error" ? (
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
                {renderActions?.(message)}
                {message.meta?.model ? (
                  <span data-slot="thread-model" className="cn-thread-model">
                    {message.meta.model}
                  </span>
                ) : null}
                {changes ? (
                  <ThreadChanges
                    count={changes.files}
                    added={changes.added}
                    removed={changes.removed}
                    onReview={onReview ? () => onReview(message) : undefined}
                  />
                ) : null}
              </MessageActions>
            </MessageFooter>
          )}
          {sources.length > 0 && !live ? <CitationList /> : null}
        </MessageContent>
      </CitationProvider>
    </Message>
  )
}

/** What a reply changed, at the end of its actions: "3 files changed +61 −14". */
function ThreadChanges({
  count,
  added,
  removed,
  onReview,
}: {
  count: number
  added: number
  removed: number
  onReview?: () => void
}) {
  return (
    <span
      data-slot="thread-changes"
      className="cn-thread-changes ms-auto flex items-center"
    >
      <span>
        {count} {count === 1 ? "file" : "files"}
        <span className="cn-thread-changes-label"> changed</span>
      </span>
      <FileDiffStats added={added} removed={removed} showShare={false} />
      {onReview ? (
        <Button variant="secondary" size="sm" onClick={onReview}>
          Review
        </Button>
      ) : null}
    </span>
  )
}

/** A line between turns: "Scout joined", "Compacted the conversation". */
function ThreadSystemMessage({
  className,
  ...props
}: React.ComponentProps<"p">) {
  const { message, notices } = useThreadRow()
  if (message.role !== "system") return null
  const Notice =
    message.kind && notices && Object.hasOwn(notices, message.kind)
      ? notices[message.kind]
      : undefined
  const line = (
    <p
      data-slot="thread-system-message"
      className={cn("cn-thread-system-message", className)}
      {...props}
    >
      {message.text}
    </p>
  )
  if (!Notice) return line
  return (
    <ThreadNoticeBoundary fallback={line} resetKey={message.data}>
      <div data-slot="thread-notice" className="cn-thread-notice">
        <Notice message={message} />
      </div>
    </ThreadNoticeBoundary>
  )
}

/** A notice that throws becomes its text; the thread carries on. */
class ThreadNoticeBoundary extends React.Component<
  { fallback: React.ReactNode; resetKey: unknown; children: React.ReactNode },
  { hasFailed: boolean; key: unknown }
> {
  state = { hasFailed: false, key: this.props.resetKey }
  static getDerivedStateFromError() {
    return { hasFailed: true }
  }
  static getDerivedStateFromProps(
    { resetKey }: { resetKey: unknown },
    state: { key: unknown }
  ) {
    return resetKey === state.key ? null : { hasFailed: false, key: resetKey }
  }
  render() {
    return this.state.hasFailed ? this.props.fallback : this.props.children
  }
}

// ── Composer ────────────────────────────────────────────────────────────────

/** Chat Input's vocabulary: a run waiting for the person still has stop. */
function toChatInputStatus(status: ThreadStatus): ChatInputStatus {
  return status === "awaiting" ? "streaming" : status
}

/** One value from the controller; renders only when that value changes. */
function useControllerValue<T>(
  store: ThreadControllerStore,
  select: (controller: ThreadController) => T
) {
  const get = () => select(store.get())
  return React.useSyncExternalStore(store.subscribe, get, get)
}

const selectStatus = (controller: ThreadController) => controller.status
const selectDraft = (controller: ThreadController) =>
  controller.draftInput ?? controller.draft
const selectCanStop = (controller: ThreadController) =>
  controller.stop !== undefined
const selectHasQueue = (controller: ThreadController) =>
  controller.queue !== undefined
const selectCanRecall = (controller: ThreadController) =>
  controller.recallQueued !== undefined

/** The request that typed words answer: an approval, or a plain question. */
function getAsked(
  controller: ThreadController,
  components: readonly ChatComponentItem[] | undefined
) {
  if (controller.status !== "awaiting" || !controller.respond) return undefined
  const head = controller.messages.at(-1)
  if (head?.role !== "assistant") return undefined
  const [step] = getRequests(
    flattenSteps(head.run.steps).filter(isChainRequest),
    components
  )
  if (!step) return undefined
  if (step.approval === "requested") {
    // The agent can't be told why, so words are a message of their own.
    if (step.request?.takesNote === false) return undefined
    return { kind: "approval" as const, replyId: head.id, stepId: step.id }
  }
  const takesWords =
    getChainQuestion(step) !== undefined ||
    !matchChatComponent(step, components)
  return takesWords
    ? {
        kind: "question" as const,
        replyId: head.id,
        stepId: step.id,
        /** Its answers go back as a list, one per question. */
        isList: step.questions !== undefined,
      }
    : undefined
}

function useAskedKind(part: string) {
  const { controller: store, components } = useThreadContext(part)
  return useControllerValue(
    store,
    (controller) => getAsked(controller, components)?.kind
  )
}

/**
 * The field's placeholder: the app's own, or how to answer in words while a
 * request waits.
 */
function useThreadPlaceholder(placeholder = "Ask anything") {
  const asked = useAskedKind("useThreadPlaceholder")
  if (asked === "approval") return "Or say what to do instead"
  if (asked === "question") return "Or answer in your own words"
  return placeholder
}

/**
 * Chat Input's props from the thread: status, send, stop, queue, recall and
 * the draft handed back after an edit or retry. While a request waits, what
 * is sent answers it: words deny an approval and say what to do instead.
 *
 * With `files`, from `useChatInputAttachments`, they go with the message and
 * come back with its draft. With `clearOn="accept"`, the draft waits for the
 * promise the controller's `send` returns.
 */
function useThreadComposer({
  files,
  clearOn = "submit",
}: { files?: ThreadFiles; clearOn?: "submit" | "accept" } = {}) {
  const {
    composerRef,
    references,
    files: filesRef,
    restoreInput,
    components,
    controller: store,
  } = useThreadContext("useThreadComposer")
  const isAsked = useAskedKind("useThreadComposer") !== undefined
  // Only what the composer draws, each read alone: a delta changes none of
  // them, so a composer that's memoized doesn't render with every token.
  const status = useControllerValue(store, selectStatus)
  const draft = useControllerValue(store, selectDraft)
  const canStop = useControllerValue(store, selectCanStop)
  const hasQueue = useControllerValue(store, selectHasQueue)
  const canRecall = useControllerValue(store, selectCanRecall)

  React.useLayoutEffect(() => {
    filesRef.current = files ?? null
  }, [files, filesRef])
  React.useEffect(() => {
    const input = getDraftInput(store.get())
    if (draft === undefined || !input || !composerRef.current) return
    restoreInput(input, { append: true })
    store.get().takeDraft?.()
  }, [composerRef, draft, restoreInput, store])

  const onSubmit = React.useCallback(
    (
      value: string,
      parts?: readonly ChatInputPart[]
    ): void | Promise<unknown> => {
      const attached = filesRef.current?.attachments ?? []
      if (!value.trim() && attached.length === 0) return
      // Reference chips go as links the model reads and the bubble redraws.
      const hasReferences = parts?.some(
        (part) => part.type === "mention" && references.current.has(part.id)
      )
      const text =
        hasReferences && parts
          ? joinChatReferences(parts, references.current)
          : value
      const controller = store.get()
      const asked =
        attached.length === 0 ? getAsked(controller, components) : undefined
      if (asked) {
        controller.respond?.(
          asked.replyId,
          asked.stepId,
          asked.kind === "approval"
            ? { type: "approval", approved: false, reason: text }
            : asked.isList
              ? { type: "answers", answers: [{ optionIds: [], text }] }
              : { type: "answer", value: text }
        )
        references.current.clear()
        return
      }
      const mentions = (parts ?? []).flatMap((part) =>
        part.type === "mention" && !references.current.has(part.id)
          ? [{ kind: part.kind, id: part.id, label: part.label }]
          : []
      )
      const accepted = controller.send({
        text,
        ...(attached.length > 0
          ? { attachments: toThreadAttachments(attached) }
          : {}),
        ...(mentions.length > 0 ? { data: { mentions } } : {}),
      })
      const settle = () => {
        references.current.clear()
        filesRef.current?.take()
      }
      if (clearOn === "accept" && accepted instanceof Promise) {
        return accepted.then(settle)
      }
      settle()
    },
    [references, filesRef, store, components, clearOn]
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
        queue: hasQueue || isAsked,
        onRecall: canRecall ? onRecall : undefined,
        apiRef: composerRef,
        clearOn,
        hasContent: files?.hasContent,
        isUploading: files?.isUploading,
        onAttach: files?.attach,
      }) satisfies Partial<React.ComponentProps<typeof ChatInput>>,
    [
      status,
      onSubmit,
      canStop,
      onStop,
      hasQueue,
      isAsked,
      canRecall,
      onRecall,
      composerRef,
      clearOn,
      files?.hasContent,
      files?.isUploading,
      files?.attach,
    ]
  )
}

function useRequests() {
  const { components } = useThreadContext("ThreadRequest")
  const controller = useThreadController("ThreadRequest")
  const head = controller.messages.at(-1)
  return React.useMemo(() => {
    if (head?.role !== "assistant") return { reply: undefined, requests: [] }
    const requests = flattenSteps(head.run.steps).filter(isChainRequest)
    return { reply: head, requests: getRequests(requests, components) }
  }, [head, components])
}

type ThreadComposerProps = React.ComponentProps<"div"> & {
  /**
   * The app's own parts of the line over the composer: the goal, the tasks
   * in the background. Each adds a few words to it and a section to the list
   * it opens, beside the plan and the queue.
   */
  activity?: readonly ThreadActivitySection[]
  /**
   * The app's own trays instead of that line, furthest back first. They fold
   * into one stack with the queue.
   */
  trays?: React.ReactNode
  /** What the line over the composer takes: `mark`, `restingLabel`. */
  activityProps?: Omit<React.ComponentProps<typeof ThreadActivity>, "sections">
}

/**
 * The dock under the transcript. It floats over the end with a fade, and
 * its height pads the transcript, so the last line is never hidden. It holds
 * the banner, the line that says what is happening now, and Chat Input. With
 * `approvals="composer"`, a request takes the last two's place.
 */
function ThreadComposer({
  className,
  children,
  activity,
  activityProps,
  trays,
  ref,
  ...props
}: ThreadComposerProps) {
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
      onKeyDown={(event) => {
        // The field prevents its own ↵, even when there is nothing to send.
        const byField = event.defaultPrevented
        props.onKeyDown?.(event)
        if (event.defaultPrevented && !byField) return
        focusRequest(event, context.composerRef.current)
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
          {trays == null ? (
            <ThreadActivity sections={activity} {...activityProps} />
          ) : (
            <ThreadQueue trays={trays} />
          )}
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
  const placeholder = useThreadPlaceholder()
  return (
    <ChatInput {...composer} className="cn-thread-chat-input">
      {/* Chips: references a component drafted, and any picked mention. */}
      <ChatInputTextarea
        aria-label="Message"
        placeholder={placeholder}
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
}

/** What would run, and every argument that comes with it. */
function ThreadRequestDetails({
  command,
  parameters: { shown, more },
}: {
  command: string | undefined
  parameters: ReturnType<typeof getThreadRequestParameters>
}) {
  const rows = (parameters: readonly ThreadRequestParameter[]) =>
    parameters.map(({ name, label, value }) => (
      <ToolApprovalParameter key={name} label={label}>
        {value}
      </ToolApprovalParameter>
    ))
  return (
    <>
      {command ? <ToolApprovalCode code={command} /> : null}
      {shown.length > 0 ? (
        <ToolApprovalParameters>{rows(shown)}</ToolApprovalParameters>
      ) : null}
      {more.length > 0 ? (
        <ToolApprovalDetails>{rows(more)}</ToolApprovalDetails>
      ) : null}
    </>
  )
}

/**
 * ↵ in an empty field goes to the request at the end of the reply, where ↵
 * allows it, ⌘↵ always allows it and Esc denies it.
 */
function focusRequest(
  event: React.KeyboardEvent<HTMLElement>,
  composer: ChatInputApi | null
) {
  if (event.key !== "Enter" || isImeComposing(event.nativeEvent)) return
  if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return
  if (
    !(event.target instanceof HTMLElement) ||
    !event.target.matches("textarea, [contenteditable=true]") ||
    composer?.getValue().trim() !== ""
  ) {
    return
  }
  const control = event.currentTarget
    .closest("[data-slot=thread]")
    ?.querySelector<HTMLElement>(
      // Not a button in what it asks about, such as a diff's folded lines.
      "[data-slot=message-scroller-content] [data-slot=thread-request] :is(button, input):not(:disabled, [data-slot=tool-approval-body] *)"
    )
  if (!control) return
  event.preventDefault()
  control.focus()
}

/** Puts the caret back in the composer, but opens no keyboard on touch. */
function focusComposer(composer: ChatInputApi | null) {
  if (window.matchMedia("(pointer: coarse)").matches) return
  composer?.focus()
}

/**
 * The request the run waits on: an approval or a question, one at a time,
 * with "1 of 3" when several wait. It sits at the end of the reply, or with
 * `approvals="composer"` in the composer's place.
 */
function ThreadRequest({
  placement = "composer",
  onAnswer,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  placement?: "composer" | "inline"
  /** Called once it is answered. */
  onAnswer?: () => void
}) {
  const { components, composerRef } = useThreadContext("ThreadRequest")
  const controller = useThreadController("ThreadRequest")
  const { reply, requests } = useRequests()
  const [request] = requests
  if (!reply || !request || !controller.respond) return null
  const respond = controller.respond
  const answer = (response: Parameters<typeof respond>[2]) => {
    respond(reply.id, request.id, response)
    onAnswer?.()
    // Its buttons go with it, so the keyboard carries on in the field.
    if (placement === "inline") focusComposer(composerRef.current)
  }
  const approvals = requests.filter((step) => step.approval === "requested")
  const together = approvals.filter(canAllowTogether)
  const { plan, risk } = request.request ?? {}
  const hasChanges = getShownDiffs(request).length > 0
  const command = getThreadRequestCommand(request)
  const parameters = getThreadRequestParameters(request)

  return (
    <div
      data-slot="thread-request"
      data-placement={placement}
      className={cn("cn-thread-request", className)}
      {...props}
    >
      {request.approval === "requested" ? (
        <ToolApproval
          key={request.id}
          placement={placement}
          status="pending"
          title={request.request?.title ?? APPROVAL_TITLES[request.kind]}
          tool={request.name}
          risk={risk === "high" ? "high" : "default"}
          riskLabel={
            risk === "high"
              ? "High risk"
              : risk === "medium"
                ? "Medium risk"
                : undefined
          }
          approveLabel={plan ? "Go ahead" : undefined}
          shortcuts
          index={approvals.length > 1 ? 1 : undefined}
          total={approvals.length > 1 ? approvals.length : undefined}
          scopes={request.request?.scopes ?? DEFAULT_SCOPES}
          onApprove={() => answer({ type: "approval", approved: true })}
          onAlwaysAllow={(scope) =>
            answer({ type: "approval", approved: true, always: true, scope })
          }
          approveAllLabel={
            together.length < approvals.length
              ? `Allow ${together.length} safe`
              : undefined
          }
          onApproveAll={
            together.length > 1
              ? () => {
                  for (const step of together) {
                    respond(reply.id, step.id, {
                      type: "approval",
                      approved: true,
                    })
                  }
                  onAnswer?.()
                  if (placement === "inline") {
                    focusComposer(composerRef.current)
                  }
                }
              : undefined
          }
          // With the composer free, the reason is typed there.
          askReason={
            placement === "composer" && request.request?.takesNote !== false
          }
          onDeny={(reason) =>
            answer({ type: "approval", approved: false, reason })
          }
        >
          {request.request?.reason ? (
            <ToolApprovalDescription>
              {request.request.reason}
            </ToolApprovalDescription>
          ) : null}
          {plan ? (
            <div
              tabIndex={0}
              role="region"
              aria-label="Plan"
              className="cn-thread-plan"
            >
              <Markdown size="sm">{plan}</Markdown>
            </div>
          ) : hasChanges ? (
            <ChainOfThoughtDiffs
              step={request}
              role="region"
              aria-label="Changes"
              className="cn-thread-changes"
            />
          ) : command ||
            parameters.shown.length + parameters.more.length > 0 ? (
            <ThreadRequestDetails command={command} parameters={parameters} />
          ) : null}
        </ToolApproval>
      ) : request.questions?.length ? (
        <ThreadQuestions
          key={request.id}
          step={request}
          onAnswer={(answers, skipped) =>
            answer({
              type: "answers",
              answers,
              ...(skipped ? { skipped } : {}),
            })
          }
        />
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

/** A call that may be allowed with others: any but a risky one, or as the app says. */
function canAllowTogether(step: ChainToolStep) {
  return step.request?.allowsTogether ?? step.request?.risk !== "high"
}

/** Where "always" applies when the agent doesn't say. */
const DEFAULT_SCOPES = [{ id: "thread", label: "In this chat" }]

/**
 * Several questions at once, one on screen at a time: one answer or many,
 * pictures beside the options, words of the person's own under them.
 */
function ThreadQuestions({
  step,
  onAnswer,
}: {
  step: ChainToolStep
  onAnswer: (answers: readonly ChainAnswer[], skipped: boolean) => void
}) {
  const questions = getStepQuestions(step)
  const canSkip = step.canSkip ?? false
  const items = React.useMemo(
    () =>
      getStepQuestions(step).map((question, index) => ({
        name: `question-${step.id}-${index}`,
        title: question.prompt,
        required: !step.canSkip,
        multiple: question.multiple,
        choices: (question.options ?? []).map((option) => ({
          value: option.id,
          label: option.label,
          description: option.description,
        })),
      })),
    [step]
  )
  return (
    <Questionnaire
      items={items}
      variant="compact"
      advanceOnSelect
      aria-label="Questions from the agent"
      className="cn-thread-question"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const answers = questions.map((question, index) => {
          const values = data
            .getAll(items[index]?.name ?? "")
            .filter((value) => typeof value === "string")
          const isOption = (value: string) =>
            question.options?.some((option) => option.id === value) ?? false
          const text = values.find((value) => !isOption(value))?.trim()
          return {
            optionIds: values.filter(isOption),
            ...(text ? { text } : {}),
          }
        })
        onAnswer(
          answers,
          answers.every((answer) => !answer.optionIds.length && !answer.text)
        )
      }}
    >
      {items.length > 1 ? (
        <QuestionnaireHeader>
          <QuestionnaireProgress />
        </QuestionnaireHeader>
      ) : null}
      {questions.map((question, index) => {
        const item = items[index]!
        return (
          <QuestionnaireItem
            key={item.name}
            name={item.name}
            multiple={question.multiple}
            required={!canSkip}
          >
            <QuestionnaireTitle>
              {question.header ? (
                <span className="cn-thread-question-header">
                  {question.header}
                </span>
              ) : null}
              {question.prompt}
            </QuestionnaireTitle>
            {question.multiple ? (
              <QuestionnaireDescription>
                Pick as many as you like
              </QuestionnaireDescription>
            ) : null}
            {question.options?.length ? (
              <QuestionnaireChoices>
                {question.options.map((option) => (
                  <QuestionnaireChoice key={option.id} value={option.id}>
                    {option.preview ? (
                      <span className="cn-thread-question-pictured">
                        {/* eslint-disable-next-line @next/next/no-img-element -- any host, any size */}
                        <img
                          src={option.preview.src}
                          alt={option.preview.alt}
                          loading="lazy"
                          decoding="async"
                          className="cn-thread-question-preview"
                        />
                        {option.label}
                      </span>
                    ) : (
                      option.label
                    )}
                    {option.description ? (
                      <QuestionnaireChoiceDescription>
                        {option.description}
                      </QuestionnaireChoiceDescription>
                    ) : null}
                  </QuestionnaireChoice>
                ))}
                <QuestionnaireInput
                  aria-label="Your own answer"
                  placeholder="Something else"
                />
              </QuestionnaireChoices>
            ) : (
              <QuestionnaireInput aria-label="Your answer" />
            )}
          </QuestionnaireItem>
        )
      })}
      <QuestionnaireActions>
        {items.length > 1 ? <QuestionnairePrevious size="sm" /> : null}
        {canSkip ? <QuestionnaireSkip size="sm" /> : null}
        {items.length > 1 ? <QuestionnaireNext size="sm" /> : null}
        <QuestionnaireSubmit size="sm">Answer</QuestionnaireSubmit>
      </QuestionnaireActions>
    </Questionnaire>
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
          description: option.description,
        })),
      },
    ],
    [name, question]
  )
  const [{ title, choices }] = items as [(typeof items)[number]]
  return (
    <Questionnaire
      items={items}
      variant="compact"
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
        <QuestionnaireTitle>{title}</QuestionnaireTitle>
        {choices.length > 0 ? (
          <QuestionnaireChoices>
            {choices.map((choice) => (
              <QuestionnaireChoice key={choice.value} value={choice.value}>
                {choice.label}
                {choice.description ? (
                  <QuestionnaireChoiceDescription>
                    {choice.description}
                  </QuestionnaireChoiceDescription>
                ) : null}
              </QuestionnaireChoice>
            ))}
          </QuestionnaireChoices>
        ) : (
          <QuestionnaireInput aria-label="Your answer" />
        )}
      </QuestionnaireItem>
      <QuestionnaireActions>
        <QuestionnaireSubmit size="sm">Answer</QuestionnaireSubmit>
      </QuestionnaireActions>
    </Questionnaire>
  )
}

// ── Activity ────────────────────────────────────────────────────────────────

/** One of the app's own parts of the line over the composer. */
type ThreadActivitySection = {
  id: string
  /** Its heading in the list: "Running". */
  title: string
  /** Its few words at the end of the line: "1 running". */
  summary?: string
  /** What the line says while there is no plan: the goal itself. */
  label?: string
  /** Its place in the list, around the plan. After it by default. */
  placement?: "before" | "after"
  content: React.ReactNode
}

/**
 * What is happening now, on one line over the composer: the request that
 * waits, or the plan's current task and how many are done. It keeps one
 * height for the whole run, and opens over the conversation onto the plan,
 * the queue and the app's own sections, so nothing under it moves.
 */
function ThreadActivity({
  sections = [],
  mark,
  restingLabel,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  sections?: readonly ThreadActivitySection[]
  /**
   * At the line's start, in place of the plan's dial and the request's icon:
   * a Bot Face that acts out the step.
   */
  mark?: React.ReactNode
  /**
   * What the line says while nothing runs. Without it the line keeps its
   * height and says nothing.
   */
  restingLabel?: React.ReactNode
}) {
  const { setPlanLine, chain, approvals } = useThreadContext("ThreadActivity")
  const controller = useThreadController("ThreadActivity")
  const { messages, queue = [], respond } = controller
  const { requests } = useRequests()
  const [isOpen, setOpen] = React.useState(false)
  const popupRef = React.useRef<HTMLDivElement>(null)
  const activity = React.useMemo(() => getThreadActivity(messages), [messages])
  const { plan, isLive: isWorking } = activity

  React.useLayoutEffect(() => {
    setPlanLine(true)
    return () => setPlanLine(false)
  }, [setPlanLine])

  const request =
    approvals === "inline" && respond !== undefined ? requests[0] : undefined
  const hasList =
    request !== undefined ||
    plan !== undefined ||
    queue.length > 0 ||
    sections.length > 0
  const isReserved =
    restingLabel != null || (chain?.expectWork === true && messages.length > 0)
  if (!hasList && !isReserved) return null

  const words = request
    ? request.approval === "requested"
      ? "Waiting for your approval"
      : "Waiting for your answer"
    : activity.outcome === "failed"
      ? "Failed"
      : activity.outcome === "stopped"
        ? "Stopped"
        : (activity.label ??
          sections.find((section) => section.label)?.label ??
          queue[0]?.input.text ??
          (isWorking ? "Working" : undefined))
  const step = words ?? restingLabel
  const count =
    !request && plan ? `${activity.completed} of ${activity.total}` : undefined
  const summaries = [
    ...sections.flatMap(({ id, summary }) =>
      summary ? [{ id, summary }] : []
    ),
    ...(queue.length > 0
      ? [{ id: "queue", summary: `${queue.length} queued` }]
      : []),
  ]
  // With no step to name, the sections' few words are what the line says.
  const isSummary = step == null && summaries.length > 0
  const label = isSummary
    ? summaries.map(({ summary }) => summary).join(", ")
    : step
  const line = (
    <>
      {mark ? (
        <span className="cn-thread-activity-mark flex shrink-0 items-center justify-center">
          {mark}
        </span>
      ) : request && request.approval !== "requested" ? (
        <IconPlaceholder
          lucide="CircleHelpIcon"
          tabler="IconHelpCircle"
          hugeicons="HelpCircleIcon"
          phosphor="QuestionIcon"
          remixicon="RiQuestionLine"
          aria-hidden="true"
          className="cn-thread-activity-waiting shrink-0"
        />
      ) : request ? (
        <IconPlaceholder
          lucide="ShieldIcon"
          tabler="IconShield"
          hugeicons="Shield01Icon"
          phosphor="ShieldIcon"
          remixicon="RiShieldLine"
          aria-hidden="true"
          className="cn-thread-activity-waiting shrink-0"
        />
      ) : plan ? (
        <span
          aria-hidden="true"
          className="cn-thread-activity-pie shrink-0"
          style={
            {
              "--progress": `${(activity.completed / Math.max(1, activity.total)) * 100}%`,
            } as React.CSSProperties
          }
        />
      ) : null}
      <span className="cn-thread-activity-label min-w-0 truncate">{label}</span>
      {count ? (
        <span className="cn-thread-activity-count shrink-0 tabular-nums">
          {count}
        </span>
      ) : null}
      <span className="cn-thread-activity-end ms-auto flex shrink-0 items-center">
        {isSummary
          ? null
          : summaries.map(({ id, summary }) => (
              <span
                key={id}
                className="cn-thread-activity-summary tabular-nums"
              >
                {summary}
              </span>
            ))}
        {hasList ? (
          <IconPlaceholder
            lucide="ChevronUpIcon"
            tabler="IconChevronUp"
            hugeicons="ArrowUp01Icon"
            phosphor="CaretUpIcon"
            remixicon="RiArrowUpSLine"
            aria-hidden="true"
            className="cn-thread-activity-chevron"
          />
        ) : null}
      </span>
    </>
  )
  const list = (placement: "before" | "after") =>
    sections
      .filter((section) => (section.placement ?? "after") === placement)
      .map((section) => (
        <ThreadActivityGroup key={section.id} title={section.title}>
          {section.content}
        </ThreadActivityGroup>
      ))

  return (
    <div
      data-slot="thread-activity"
      data-waiting={request ? "" : undefined}
      // Nothing to say: the line's room stays, so the page doesn't move.
      data-resting={
        !hasList && !isWorking && label == null && !mark ? "" : undefined
      }
      className={cn("cn-thread-activity @container/thread-activity", className)}
      {...props}
    >
      <span role="status" className="sr-only">
        {request || plan ? [words, count].filter(Boolean).join(", ") : ""}
      </span>
      {hasList ? (
        <Popover open={isOpen} onOpenChange={setOpen}>
          <PopoverTrigger
            data-slot="thread-activity-line"
            className="cn-thread-activity-line flex w-full min-w-0 items-center text-start"
          >
            {line}
          </PopoverTrigger>
          <PopoverContent
            ref={popupRef}
            // Nothing in it is pressed by the ↵ that opened it.
            initialFocus={popupRef}
            aria-label="What the agent is doing"
            side="top"
            align="center"
            className="cn-thread-activity-list"
          >
            {request ? (
              <ThreadRequest
                placement="inline"
                className="cn-thread-activity-request"
                onAnswer={() => setOpen(false)}
              />
            ) : null}
            {list("before")}
            {plan?.entries ? (
              <ThreadActivityGroup title="Plan" count={count}>
                <TodoList
                  variant="plain"
                  items={plan.entries}
                  startedAt={plan.startedAt}
                  endedAt={plan.endedAt}
                />
              </ThreadActivityGroup>
            ) : null}
            {list("after")}
            <ThreadQueuedMessages onEdit={() => setOpen(false)} />
          </PopoverContent>
        </Popover>
      ) : (
        <div
          data-slot="thread-activity-line"
          className="cn-thread-activity-line flex w-full min-w-0 items-center text-start"
        >
          {line}
        </div>
      )}
    </div>
  )
}

function ThreadActivityGroup({
  title,
  count,
  children,
}: {
  title: string
  count?: string
  children: React.ReactNode
}) {
  const titleId = React.useId()
  return (
    <section aria-labelledby={titleId} className="cn-thread-activity-group">
      <h3 id={titleId} className="cn-thread-activity-title">
        {title}
        {count ? <span className="tabular-nums">, {count}</span> : null}
      </h3>
      {children}
    </section>
  )
}

/** A row of the list: its words, then its buttons at the end. */
function ThreadActivityRow({
  actions,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { actions?: React.ReactNode }) {
  return (
    <div
      data-slot="thread-activity-row"
      className={cn(
        "cn-thread-activity-row flex min-w-0 items-center",
        className
      )}
      {...props}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {actions ? (
        <span className="cn-thread-activity-actions flex shrink-0 items-center">
          {actions}
        </span>
      ) : null}
    </div>
  )
}

/** A queued message in a line: its words, or its files when it has none. */
function getQueuedLabel({ text, attachments = [] }: ThreadInput) {
  return text.trim() || attachments.map((file) => file.name).join(", ")
}

/** The messages that wait for this reply to end. */
function ThreadQueuedMessages({ onEdit }: { onEdit: () => void }) {
  const { restoreInput } = useThreadContext("ThreadActivity")
  const { queue, removeQueued, sendQueuedNow, steerQueued } =
    useThreadController("ThreadActivity")
  if (!queue?.length) return null
  return (
    <ThreadActivityGroup title="Queued">
      <ul>
        {queue.map(({ id, input }) => {
          const text = getQueuedLabel(input)
          return (
            <li key={id}>
              <ThreadActivityRow
                actions={
                  <>
                    {removeQueued ? (
                      <Button
                        variant="ghost"
                        size="xs"
                        aria-label={`Edit: ${text}`}
                        onClick={() => {
                          removeQueued(id)
                          restoreInput(input)
                          onEdit()
                        }}
                      >
                        Edit
                      </Button>
                    ) : null}
                    {steerQueued ? (
                      <Button
                        variant="ghost"
                        size="xs"
                        aria-label={`Steer: ${text}`}
                        title="Add this to the reply that runs"
                        onClick={() => steerQueued(id)}
                      >
                        Steer
                      </Button>
                    ) : null}
                    {sendQueuedNow ? (
                      <Button
                        variant="ghost"
                        size="xs"
                        aria-label={`Send now: ${text}`}
                        title="Send this now, stopping the reply"
                        onClick={() => sendQueuedNow(id)}
                      >
                        Send now
                      </Button>
                    ) : null}
                    {removeQueued ? (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Remove: ${text}`}
                        onClick={() => removeQueued(id)}
                      >
                        <IconPlaceholder
                          lucide="Trash2Icon"
                          tabler="IconTrash"
                          hugeicons="Delete02Icon"
                          phosphor="TrashIcon"
                          remixicon="RiDeleteBinLine"
                        />
                      </Button>
                    ) : null}
                  </>
                }
              >
                {text}
              </ThreadActivityRow>
            </li>
          )
        })}
      </ul>
    </ThreadActivityGroup>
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
  const { restoreInput } = useThreadContext("ThreadQueue")
  const controller = useThreadController("ThreadQueue")
  const { queue, removeQueued, sendQueuedNow, steerQueued } = controller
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
            <span className="min-w-0 flex-1 truncate">
              {getQueuedLabel(queued.input)}
            </span>
            {removeQueued ? (
              <ChatInputButton
                aria-label={`Edit: ${getQueuedLabel(queued.input)}`}
                title="Edit in the composer"
                onClick={() => {
                  removeQueued(queued.id)
                  restoreInput(queued.input)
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
            {steerQueued ? (
              <ChatInputButton
                aria-label={`Steer: ${getQueuedLabel(queued.input)}`}
                title="Add this to the reply that runs"
                onClick={() => steerQueued(queued.id)}
              >
                <span>Steer</span>
              </ChatInputButton>
            ) : null}
            {sendQueuedNow ? (
              <ChatInputButton
                aria-label={`Send now: ${getQueuedLabel(queued.input)}`}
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
                aria-label={`Remove: ${getQueuedLabel(queued.input)}`}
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
  ThreadActivity,
  ThreadActivityRow,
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
  useThreadPlaceholder,
  type ThreadActivitySection,
  type ThreadChainOptions,
  type ThreadMessageRender,
  type ThreadNotices,
  type ThreadProps,
}
