import * as React from "react"
import {
  ChevronDownIcon,
  ChevronUpIcon,
  CircleHelpIcon,
  CornerDownRightIcon,
  ListEndIcon,
  PaperclipIcon,
  PencilIcon,
  ShieldIcon,
  Trash2Icon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Image, Keyboard, Pressable, ScrollView, View } from "react-native"
import Animated, { FadeIn } from "react-native-reanimated"
import Svg, { Circle } from "react-native-svg"
import { useCSSVariable } from "uniwind"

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
} from "@/registry/fabricator/shared/lib/chain-of-thought-model"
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
} from "@/registry/fabricator/shared/lib/chat-component-model"
import { splitChatInputParts } from "@/registry/fabricator/shared/lib/chat-input-mentions-model"
import {
  type LiveText,
  LiveTextContext,
} from "@/registry/fabricator/shared/lib/live-text"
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
} from "@/registry/fabricator/shared/lib/thread-model"
import { useMotion } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import { AgentMark } from "@/registry/native/ui/agent-mark"
import {
  AgentDisclosurePressContext,
  useAuxiliaryIconSize,
  useIconSize,
} from "@/registry/native/ui/agent-status"
import { Button } from "@/registry/native/ui/button"
import {
  ChainOfThought,
  ChainOfThoughtDiffs,
  type ChainRenderStep,
  type ChainToolViews,
  isToolViewPinned,
} from "@/registry/native/ui/chain-of-thought"
import {
  type ChatComponentHostDisplay,
  type ChatComponentItem,
  ChatComponents,
  type ChatComponentSendOptions,
  ChatComponentStep,
  useChatComponentNode,
  useChatComponentPinning,
  useChatComponents,
} from "@/registry/native/ui/chat-component"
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
} from "@/registry/native/ui/chat-input"
import {
  CitationGroup,
  CitationList,
  CitationProvider,
  Citations,
} from "@/registry/native/ui/citation"
import { FileDiffStats } from "@/registry/native/ui/file-diff"
import {
  Markdown,
  type MarkdownComponents,
  type MarkdownMentionCheck,
} from "@/registry/native/ui/markdown"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageFooter,
  MessageHeader,
  MessageText,
} from "@/registry/native/ui/message"
import {
  MessageAction,
  MessageActionCopy,
  MessageActionFeedback,
  MessageActionRetry,
  MessageActions,
  MessageBranch,
  MessageStopped,
} from "@/registry/native/ui/message-actions"
import {
  MessageResponse,
  MessageResponseMentionChip,
} from "@/registry/native/ui/message-response"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerHistory,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerUnread,
} from "@/registry/native/ui/message-scroller"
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
} from "@/registry/native/ui/questionnaire"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/native/ui/sheet"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"
import { TodoList } from "@/registry/native/ui/todo-list"
import {
  ToolApproval,
  ToolApprovalCode,
  ToolApprovalDescription,
  ToolApprovalDetails,
  ToolApprovalParameter,
  ToolApprovalParameters,
} from "@/registry/native/ui/tool-approval"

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

/** The message the composer is editing: on a phone, edits happen there. */
type ThreadEditing = {
  id: string
  text: string
  /** Sending would drop this many messages, and it asked: once more does it. */
  dropped?: number
} | null

/**
 * Draws a system message of its `kind`, from its `data`: "Switched to Codex",
 * a release that finished. Without one, or if it throws, its text shows.
 */
type ThreadNotices = Readonly<
  Record<string, React.ComponentType<{ message: ThreadMessage }>>
>

/** Chat Input's files, from `useChatInputAttachments`. */
type ThreadFiles = ReturnType<typeof useChatInputAttachments>

type ThreadContextValue = Pick<
  ThreadProps,
  | "renderActions"
  | "tools"
  | "notices"
  | "markdownComponents"
  | "mentions"
  | "isKnownMention"
  | "scrollKey"
> & {
  controller: ThreadController
  assistant?: ThreadAuthor
  chain?: ThreadChainOptions
  approvals: "composer" | "inline"
  /** The plan shows over the composer, so replies leave it out. */
  hidePlan: boolean
  setPlanLine: (hasLine: boolean) => void
  onReview?: (message: ThreadMessage) => void
  size: "sm" | "default" | "lg"
  /** The composer's draft, for suggestions that fill it and queued messages taken back. */
  composerRef: React.RefObject<ChatInputApi | null>
  editing: ThreadEditing
  setEditing: (editing: ThreadEditing) => void
  components?: readonly ChatComponentItem[]
  /** References a component drafted, by chip id, until the message goes. */
  references: React.RefObject<Map<string, Omit<ChatReference, "kind" | "id">>>
  /** The composer's files, when the app takes them. */
  files: React.RefObject<ThreadFiles | null>
  /** Puts a message back in the draft: its words, chips and files. */
  restoreInput: (input: ThreadInput, options?: { append?: boolean }) => void
  /** The component open in the panel, and the one docked above the composer. */
  panel?: string
  pip?: string
  viewportRef: React.RefObject<React.ComponentRef<typeof View> | null>
  closeComponent: (id: string) => void
}

const ThreadContext = React.createContext<ThreadContextValue | null>(null)

function useThreadContext(part: string) {
  const context = React.use(ThreadContext)
  if (!context) throw new Error(`<${part}> must be inside <Thread>.`)
  return context
}

/** The controller's state and actions, plus who is doing what. */
function useThread() {
  const { controller, assistant } = useThreadContext("useThread")
  const presence = React.useMemo(
    () => getThreadPresence(controller.messages),
    [controller.messages]
  )
  return { ...controller, assistant, presence }
}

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

function isLive(status: ThreadStatus) {
  return (
    status === "submitted" || status === "streaming" || status === "awaiting"
  )
}

// ── Root ────────────────────────────────────────────────────────────────────

type ThreadProps = React.ComponentProps<typeof View> & {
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
   * The app's components for matching calls: `[poster.render(PosterCard)]`.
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
  return attachments.map((attachment, index) => ({
    id: attachment.id ?? `${Date.now().toString(36)}-restored-${index}`,
    name: attachment.name,
    type: attachment.mediaType,
    size: attachment.size,
    src: attachment.url,
    url: attachment.url,
    isUploading: false,
  }))
}

// A phone's file is an address, not a Blob: it goes as the message's `url`.
function toThreadAttachments(
  attachments: readonly ChatInputAttached[]
): ThreadAttachment[] {
  return attachments.map(({ id, name, size, type, src, url }) => ({
    id,
    name,
    size,
    mediaType: type,
    url: url ?? src,
  }))
}

type ThreadMention = Omit<Extract<ChatInputPart, { type: "mention" }>, "type">

/** The mentions a message was sent with, for its chips. */
function getInputMentions(input: ThreadInput): ThreadMention[] {
  const mentions = input.data?.mentions
  return Array.isArray(mentions) ? (mentions as ThreadMention[]) : []
}

/** The host's displays: the panel, as a sheet, and the dock over the composer. */
const HOST_DISPLAYS = [
  "panel",
  "pip",
] as const satisfies readonly ChatComponentHostDisplay[]

/**
 * A whole AI chat: the transcript, each reply's chain and answer, and the
 * composer under it. Without children it renders every part; any part can
 * be composed by hand. On a phone the composer stays at the bottom, where
 * the keyboard is, even before the first message.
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
  const [editing, setEditing] = React.useState<ThreadEditing>(null)
  const [panel, setPanel] = React.useState<string>()
  const [pip, setPip] = React.useState<string>()
  const viewportRef = React.useRef<React.ComponentRef<typeof View>>(null)
  // Known from the first render, so a plan never shows in a reply for the
  // moment before the line over the composer takes it.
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
    setPanel((current) => (current === id ? undefined : current))
    setPip((current) => (current === id ? undefined : current))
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
        api.focus?.()
      },
      displays: HOST_DISPLAYS,
      displayOf: (id: string): ChatComponentHostDisplay | undefined =>
        id === panel ? "panel" : id === pip ? "pip" : undefined,
      open: (id: string, display: ChatComponentHostDisplay) => {
        if (display === "panel") {
          setPip((current) => (current === id ? undefined : current))
          setPanel(id)
        } else if (id !== panel) setPip(id)
      },
      close: closeComponent,
      measureViewport: () => {
        let box: { y: number; height: number } | undefined
        viewportRef.current?.measureInWindow((_x, y, _width, height) => {
          if (height > 0) box = { y, height }
        })
        return box
      },
    }),
    [send, panel, pip, closeComponent]
  )

  const value = React.useMemo<ThreadContextValue>(
    () => ({
      controller,
      assistant,
      chain: chainOptions,
      approvals,
      hidePlan,
      setPlanLine,
      onReview,
      size,
      composerRef,
      editing,
      setEditing,
      components,
      renderActions,
      tools,
      notices,
      markdownComponents,
      mentions: mentionSigils,
      isKnownMention,
      scrollKey,
      references,
      files,
      restoreInput,
      panel,
      pip,
      viewportRef,
      closeComponent,
    }),
    [
      controller,
      assistant,
      chainOptions,
      approvals,
      hidePlan,
      onReview,
      size,
      editing,
      components,
      renderActions,
      tools,
      notices,
      markdownComponents,
      mentionSigils,
      isKnownMention,
      scrollKey,
      restoreInput,
      panel,
      pip,
      closeComponent,
    ]
  )
  const isEmpty = controller.messages.length === 0
  const thread = (
    <MessageScrollerProvider autoScroll defaultScrollPosition={scrollPosition}>
      <View
        data-slot="thread"
        data-size={size}
        data-empty={isEmpty ? "bottom" : undefined}
        data-status={controller.status}
        className={cn(
          "cn-thread relative size-full min-h-0 flex-col",
          className
        )}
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
      </View>
    </MessageScrollerProvider>
  )
  return (
    <ThreadContext value={value}>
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
    </ThreadContext>
  )
}

// ── Viewport ────────────────────────────────────────────────────────────────

/**
 * The list draws each child as one row, so `<ThreadMessages />` is opened
 * into its rows here: each message scrolls, anchors and recycles on its own.
 */
function expandRows(
  children: React.ReactNode,
  messages: readonly ThreadMessage[],
  now?: number
): React.ReactNode[] {
  return React.Children.toArray(children).flatMap(
    (child): React.ReactNode[] => {
      if (!React.isValidElement(child)) return [child]
      if (child.type === React.Fragment) {
        return expandRows(
          (child.props as { children?: React.ReactNode }).children,
          messages,
          now
        )
      }
      if (child.type === ThreadMessages) {
        const { children: render, groupBy } = child.props as ThreadMessagesProps
        return getRows(messages, render, groupBy === "day" ? now : undefined)
      }
      return [child]
    }
  )
}

function ThreadViewport({
  className,
  children,
  history = <ThreadHistory />,
  scrollButton = <ThreadScrollButton />,
  "aria-label": ariaLabel = "Conversation",
  ...props
}: Omit<React.ComponentProps<typeof MessageScrollerContent>, "children"> & {
  children?: React.ReactNode
  "aria-label"?: string
  /** Load earlier messages; `null` for none. */
  history?: React.ReactNode
  /** The jump to the end; `null` for none. */
  scrollButton?: React.ReactNode
}) {
  const { controller, scrollKey, viewportRef } =
    useThreadContext("ThreadViewport")
  const { messages } = controller
  const now = useDay(
    findElement(children, ThreadMessages)?.props.groupBy === "day"
  )
  const { holdPlace } = useMessageScroller()
  // Until the first message there's nothing to scroll: the greeting sits
  // in the room above the composer.
  if (messages.length === 0) {
    return (
      <View
        data-slot="thread-viewport"
        aria-label={ariaLabel}
        className="cn-thread-viewport cn-thread-viewport-empty min-h-0 flex-1 flex-col"
      >
        {expandRows(children, messages)}
      </View>
    )
  }
  return (
    <MessageScroller
      ref={viewportRef}
      className="cn-thread-viewport min-h-0 flex-1"
    >
      <MessageScrollerViewport aria-label={ariaLabel}>
        {history}
        <AgentDisclosurePressContext value={holdPlace}>
          <MessageScrollerContent
            aria-busy={isLive(controller.status)}
            scrollKey={scrollKey}
            className={cn("cn-thread-content", className)}
            {...props}
          >
            {expandRows(children, messages, now)}
          </MessageScrollerContent>
        </AgentDisclosurePressContext>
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
  const { controller } = useThreadContext("ThreadHistory")
  const { history, loadEarlier } = controller
  if (!history || !loadEarlier) return null
  if (history.error && !history.loading) {
    // The list draws history above the first message; a failure says so
    // there, with Retry.
    return (
      <MessageScrollerHistory
        hasMore={false}
        className={cn("cn-thread-history", className)}
        {...props}
      >
        <View
          data-slot="thread-history"
          data-state="error"
          className="flex-row items-center gap-2"
        >
          <TextStyle className="cn-thread-history-text">
            <Text role="status">Couldn't load earlier messages</Text>
          </TextStyle>
          <Button variant="ghost" size="sm" onPress={() => loadEarlier()}>
            Retry
          </Button>
        </View>
      </MessageScrollerHistory>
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
  const { controller } = useThreadContext("ThreadScrollButton")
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

function ThreadEmpty({
  className,
  children,
  placement = "center",
  ...props
}: React.ComponentProps<typeof View> & {
  /** `center` puts the greeting in the middle until the first message. */
  placement?: "center" | "bottom"
}) {
  const { controller } = useThreadContext("ThreadEmpty")
  if (controller.messages.length > 0) return null
  return (
    <View
      data-slot="thread-empty"
      data-placement={placement}
      className={cn("cn-thread-empty items-center", className)}
      {...props}
    >
      {children ?? (
        <Text role="heading" className="cn-thread-empty-title">
          How can I help?
        </Text>
      )}
    </View>
  )
}

function ThreadSuggestions({
  suggestions,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  /** Starter prompts; or compose `ThreadSuggestion`s as children. */
  suggestions?: readonly (string | { label: string; prompt?: string })[]
}) {
  return (
    <View
      data-slot="thread-suggestions"
      role="list"
      className={cn("cn-thread-suggestions flex-row flex-wrap", className)}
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
    </View>
  )
}

/** A starter prompt: sends it, or with `fill` puts it in the draft. */
function ThreadSuggestion({
  prompt,
  fill = false,
  className,
  children,
  onPress,
  ...props
}: React.ComponentProps<typeof Button> & {
  prompt: string
  fill?: boolean
}) {
  const { controller, composerRef } = useThreadContext("ThreadSuggestion")
  return (
    <View role="listitem" className="cn-thread-suggestion-item">
      <Button
        data-slot="thread-suggestion"
        variant="outline"
        className={cn("cn-thread-suggestion", className)}
        onPress={(event) => {
          onPress?.(event)
          if (fill && composerRef.current) {
            composerRef.current.setValue(prompt, prompt.length)
            return
          }
          void controller.send({ text: prompt })
        }}
        {...props}
      >
        <TextStyle className="cn-thread-suggestion-text">
          {renderTextChildren(children ?? prompt)}
        </TextStyle>
      </Button>
    </View>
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
  const { message } = context
  const turn = React.useMemo(
    () =>
      message.role === "assistant"
        ? splitChainTurn(message.run, thread.chain)
        : undefined,
    [message, thread.chain]
  )
  return { ...context, turn, controller: thread.controller }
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
    )
  },
  (before, after) =>
    before.isLast === after.isLast &&
    before.render === after.render &&
    shallowEqual(before.message, after.message) &&
    (before.previous === after.previous ||
      (before.previous !== undefined &&
        after.previous !== undefined &&
        before.previous.id === after.previous.id &&
        before.previous.role === after.previous.role))
)

function getRows(
  messages: readonly ThreadMessage[],
  render?: ThreadMessageRender,
  now?: number
) {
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
  // Each row is a scroller item, so the list keys, anchors and counts it.
  return messages.flatMap((message, index) => {
    const label = labels.get(message.id)
    const row = (
      <MessageScrollerItem
        key={message.id}
        messageId={message.id}
        scrollAnchor={message.role === "user"}
        data-role={message.role}
        data-after={messages[index - 1]?.role ?? "none"}
        className="cn-thread-row"
      >
        <ThreadRow
          message={message}
          previous={messages[index - 1]}
          isLast={index === messages.length - 1}
          render={render}
        />
      </MessageScrollerItem>
    )
    return label === undefined
      ? [row]
      : [
          <ThreadDay key={`day-${message.id}`} isFirst={index === 0}>
            {label}
          </ThreadDay>,
          row,
        ]
  })
}

/** A day's label, over its first message. */
function ThreadDay({
  isFirst,
  children,
}: {
  isFirst: boolean
  children: string
}) {
  return (
    <View
      data-slot="thread-day"
      data-first={isFirst}
      className="cn-thread-day items-center justify-center"
    >
      <Text role="heading" className="cn-thread-day-label">
        {children}
      </Text>
    </View>
  )
}

const MINUTE = 60_000

const getToday = () => new Date().setHours(0, 0, 0, 0)

/** Today, for labels that say so: they change at midnight. */
function useDay(isOn: boolean) {
  const [today, setToday] = React.useState(getToday)
  React.useEffect(() => {
    if (!isOn) return
    const timer = setInterval(() => setToday(getToday()), MINUTE)
    return () => clearInterval(timer)
  }, [isOn])
  return isOn ? today : undefined
}

type ThreadMessagesProps = {
  /** `day` puts a label over each day's first message. */
  groupBy?: "day"
  /** Renders each message; the default draws the person's, the replies and system lines. */
  children?: ThreadMessageRender
}

/**
 * The branch shown, one row per message. Inside `ThreadViewport` the list
 * opens it into its rows; on its own it renders them in place.
 */
function ThreadMessages({ children, groupBy }: ThreadMessagesProps) {
  const { controller } = useThreadContext("ThreadMessages")
  const now = useDay(groupBy === "day")
  return getRows(controller.messages, children, now)
}

const SENDING_DELAY = 1000

/** "Sending" only once a send takes a while, so a quick one never flashes it. */
function useIsSlow(isWaiting: boolean) {
  const [isSlow, setSlow] = React.useState(false)
  React.useEffect(() => {
    if (!isWaiting) return setSlow(false)
    const timer = setTimeout(() => setSlow(true), SENDING_DELAY)
    return () => clearTimeout(timer)
  }, [isWaiting])
  return isSlow
}

function ThreadUserMessage({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Message>) {
  const { message, controller } = useThreadMessage()
  const { size, editing, setEditing, composerRef, renderActions } =
    useThreadContext("ThreadUserMessage")
  const isSlow = useIsSlow(
    message.role === "user" && message.status === "sending"
  )
  if (message.role !== "user") return null
  const { retry, selectBranch } = controller
  const isEditing = editing?.id === message.id

  return (
    <Message
      data-slot="thread-user-message"
      data-editing={isEditing}
      align="end"
      size={size}
      className={cn("cn-thread-user-message", className)}
      {...props}
    >
      <MessageContent>
        {message.attachments?.length ? (
          <View
            data-slot="thread-attachments"
            role="list"
            className="cn-thread-attachments flex-row flex-wrap"
          >
            {message.attachments.map((attachment) => (
              <View
                key={attachment.id ?? attachment.name}
                role="listitem"
                className="cn-thread-attachment flex-row items-center"
              >
                <TextStyle className="cn-thread-attachment-text">
                  <PaperclipIcon aria-hidden />
                  <Text numberOfLines={1} className="shrink">
                    {attachment.name}
                  </Text>
                </TextStyle>
              </View>
            ))}
          </View>
        ) : null}
        {children ?? (
          <MessageBubble align="end">
            <MessageBubbleContent>
              <ThreadUserText text={message.text} />
            </MessageBubbleContent>
          </MessageBubble>
        )}
        {message.status === "failed" ? (
          <View
            data-slot="thread-send-error"
            className="cn-thread-send-error flex-row items-center"
          >
            <TextStyle className="cn-thread-send-error-text">
              <Text>Not sent</Text>
            </TextStyle>
            {retry ? (
              <Button
                variant="ghost"
                size="xs"
                onPress={() => retry(message.id)}
              >
                Retry
              </Button>
            ) : null}
          </View>
        ) : isSlow ? (
          <Text role="status" className="cn-thread-sending">
            Sending
          </Text>
        ) : null}
        {/* They hold no room under the message until a press asks for them. */}
        <MessageFooter reveal="hover" className="cn-thread-user-actions">
          <MessageActions>
            <MessageActionCopy text={message.text} />
            {canEditMessage(controller, message) ? (
              <MessageAction
                label="Edit"
                isPressed={isEditing}
                onClick={() => {
                  // On a phone the edit happens in the composer, where the
                  // keyboard already is.
                  setEditing({ id: message.id, text: message.text })
                  composerRef.current?.setValue(
                    message.text,
                    message.text.length
                  )
                }}
              >
                <PencilIcon />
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
      </MessageContent>
    </Message>
  )
}

function ThreadAuthorHeader({ author }: { author: ThreadAuthor }) {
  return (
    <MessageHeader data-slot="thread-author" className="cn-thread-author">
      <AgentMark agent={author} className="cn-thread-author-mark" />
      <Text className="cn-thread-author-name">{author.name}</Text>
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
  const { controller } = useThreadContext("ThreadReplyComponents")
  const { respond, retry } = controller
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
  const { message, previous, isLast, turn, controller } = useThreadMessage()
  const {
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
  } = useThreadContext("ThreadAssistantMessage")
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
  const { respond, feedback, selectBranch } = controller
  // Rewinding, an earlier reply would take the ones after it along.
  const retry =
    canRetryMessage(controller, message) &&
    (isLast || controller.editMode !== "rewind")
      ? controller.retry
      : undefined
  const asksHere = isLast && approvals === "inline" && respond !== undefined
  const requests = asksHere ? getRequests(turn.requests, components) : []
  const asked = previous?.role === "user" ? previous.text : undefined
  // The turn's line already says it was stopped.
  const saysStopped =
    chain?.expectWork ||
    flattenSteps(run.steps).some((step) => step.type === "tool")
  const continueReply =
    controller.continue && isLast
      ? () => controller.continue?.(message.id)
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
        className="cn-thread-work"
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
            // The actions' room, so the text doesn't jump when the reply ends.
            <MessageFooter aria-hidden className="cn-thread-reply-actions">
              <MessageActions />
            </MessageFooter>
          ) : (
            // Always on screen: hidden until a press, they'd leave a blank row.
            <MessageFooter className="cn-thread-reply-actions">
              <MessageActions className="flex-1">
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
                  <Text
                    data-slot="thread-model"
                    numberOfLines={1}
                    className="cn-thread-model shrink"
                  >
                    {message.meta.model}
                  </Text>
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

/** What a reply changed, at the end of its actions: "3 files +61 −14". */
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
    <View
      data-slot="thread-changes"
      className="cn-thread-changes ms-auto shrink-0 flex-row items-center"
    >
      <Text className="cn-thread-changes-label">
        {count} {count === 1 ? "file" : "files"}
      </Text>
      <FileDiffStats added={added} removed={removed} showShare={false} />
      {onReview ? (
        <Button variant="secondary" size="sm" onPress={onReview}>
          Review
        </Button>
      ) : null}
    </View>
  )
}

/** A line between turns: "Scout joined", "Compacted the conversation". */
function ThreadSystemMessage({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { message } = useThreadMessage()
  const { notices } = useThreadContext("ThreadSystemMessage")
  if (message.role !== "system") return null
  const Notice =
    message.kind && notices && Object.hasOwn(notices, message.kind)
      ? notices[message.kind]
      : undefined
  const line = (
    <Text
      data-slot="thread-system-message"
      className={cn("cn-thread-system-message", className)}
      {...props}
    >
      {message.text}
    </Text>
  )
  if (!Notice) return line
  return (
    <ThreadNoticeBoundary fallback={line} resetKey={message.data}>
      <View data-slot="thread-notice" className="cn-thread-notice">
        <Notice message={message} />
      </View>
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

/**
 * The field's placeholder: the app's own, or how to answer in words while a
 * request waits.
 */
function useThreadPlaceholder(placeholder = "Ask anything") {
  const { controller, components, editing } = useThreadContext(
    "useThreadPlaceholder"
  )
  const asked = editing ? undefined : getAsked(controller, components)?.kind
  if (asked === "approval") return "Or say what to do instead"
  if (asked === "question") return "Or answer in your own words"
  return placeholder
}

/**
 * Chat Input's props from the thread: status, send, stop, queue, recall and
 * the draft handed back after an edit or retry. While a message is being
 * edited, sending saves the edit; while a request waits, what is sent
 * answers it: words deny an approval and say what to do instead.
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
    controller,
    composerRef,
    files: filesRef,
    restoreInput,
    editing,
    setEditing,
    references,
    components,
  } = useThreadContext("useThreadComposer")
  const asked = getAsked(controller, components)
  const { draft, draftInput, takeDraft } = controller
  const saveEdit = useSaveEdit()
  const isRewinding = editing !== null && controller.editMode === "rewind"

  React.useLayoutEffect(() => {
    filesRef.current = files ?? null
  }, [files, filesRef])
  React.useEffect(() => {
    const input = getDraftInput({ draft, draftInput })
    if (!input || !composerRef.current) return
    restoreInput(input, { append: true })
    takeDraft?.()
  }, [composerRef, draft, draftInput, restoreInput, takeDraft])

  return {
    status: editing ? ("ready" as const) : toChatInputStatus(controller.status),
    onSubmit: (
      value: string,
      parts?: readonly ChatInputPart[]
    ): void | Promise<unknown> => {
      const attached = files?.attachments ?? []
      if (!value.trim() && (editing || attached.length === 0)) return
      if (editing) {
        const at = controller.messages.findIndex(
          (message) => message.id === editing.id
        )
        const after = at < 0 ? 0 : controller.messages.length - at - 1
        if (isRewinding && after > 0 && !editing.dropped) {
          setEditing({ ...editing, dropped: after })
          // The draft stays while it asks.
          return Promise.reject(new Error("Kept"))
        }
        saveEdit(value)
        return
      }
      // Reference chips go as links the model reads and the bubble redraws.
      const hasReferences = parts?.some(
        (part) => part.type === "mention" && references.current.has(part.id)
      )
      const text =
        hasReferences && parts
          ? joinChatReferences(parts, references.current)
          : value
      if (asked && attached.length === 0) {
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
        files?.take()
      }
      if (clearOn === "accept" && accepted instanceof Promise) {
        return accepted.then(settle)
      }
      settle()
    },
    onStop: controller.stop,
    queue: controller.queue !== undefined || asked !== undefined,
    onRecall: controller.recallQueued,
    apiRef: composerRef,
    clearOn: isRewinding ? "accept" : clearOn,
    hasContent: files?.hasContent,
    isUploading: files?.isUploading,
    onAttach: files?.attach,
  } satisfies Partial<React.ComponentProps<typeof ChatInput>>
}

/** Saves the message being edited, with the files and data it had. */
function useSaveEdit() {
  const { controller, editing, setEditing } = useThreadContext("ThreadEditing")
  return (text: string) => {
    if (!editing) return
    const original = controller.messages.find(
      (message) => message.id === editing.id
    )
    setEditing(null)
    controller.edit?.(editing.id, {
      text,
      attachments: original?.role === "user" ? original.attachments : undefined,
      data: original?.role === "user" ? original.data : undefined,
    })
  }
}

function useRequests() {
  const { controller, components } = useThreadContext("ThreadRequest")
  const head = controller.messages.at(-1)
  return React.useMemo(() => {
    if (head?.role !== "assistant") return { reply: undefined, requests: [] }
    const requests = flattenSteps(head.run.steps).filter(isChainRequest)
    return { reply: head, requests: getRequests(requests, components) }
  }, [head, components])
}

type ThreadComposerProps = React.ComponentProps<typeof View> & {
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
 * The dock under the transcript: the banner, the line that says what is
 * happening now, and Chat Input. With `approvals="composer"`, a request takes
 * the last two's place. It sits below the list, so the list's end is always
 * above it; the app keeps it above the keyboard.
 */
function ThreadComposer({
  className,
  children,
  activity,
  activityProps,
  trays,
  ...props
}: ThreadComposerProps) {
  const context = useThreadContext("ThreadComposer")
  const { requests } = useRequests()
  const isWaiting = context.approvals === "composer" && requests.length > 0
  return (
    <View
      data-slot="thread-composer"
      data-request={isWaiting}
      className={cn("cn-thread-composer", className)}
      {...props}
    >
      <ThreadPip />
      <ThreadBanner />
      {isWaiting ? (
        <ThreadRequest />
      ) : (
        <>
          {/* The line sits on the input, so an edit is named over it. */}
          <ThreadEditing />
          {trays == null ? (
            <ThreadActivity sections={activity} {...activityProps} />
          ) : (
            <ThreadQueue trays={trays} />
          )}
          {children ?? <ThreadChatInput />}
        </>
      )}
    </View>
  )
}

/**
 * "Editing message" above the composer, with Cancel. When sending would drop
 * the messages after it, the first send says so here and waits for Rewind.
 */
function ThreadEditing() {
  const { editing, setEditing, composerRef } = useThreadContext("ThreadEditing")
  const saveEdit = useSaveEdit()
  if (!editing) return null
  const { dropped = 0 } = editing
  return (
    <View
      data-slot="thread-editing"
      role="status"
      className="cn-thread-editing flex-row items-center"
    >
      <TextStyle
        className={cn(
          "cn-thread-editing-text",
          dropped > 0 && "text-warning-text"
        )}
      >
        <PencilIcon aria-hidden />
        <Text numberOfLines={1} className="flex-1">
          {dropped === 0
            ? "Editing message"
            : `Removes the ${dropped === 1 ? "message" : `${dropped} messages`} after it`}
        </Text>
      </TextStyle>
      <Button
        variant="ghost"
        size="xs"
        onPress={() => {
          setEditing(null)
          composerRef.current?.setValue("", 0)
        }}
      >
        Cancel
      </Button>
      {dropped > 0 ? (
        <Button
          size="xs"
          onPress={() => {
            const text = composerRef.current?.getValue() ?? ""
            if (!text.trim()) return
            saveEdit(text)
            composerRef.current?.setValue("")
          }}
        >
          Rewind
        </Button>
      ) : null}
    </View>
  )
}

function ThreadChatInput() {
  const composer = useThreadComposer()
  const placeholder = useThreadPlaceholder()
  const { editing } = useThreadContext("ThreadChatInput")
  return (
    <ChatInput {...composer} className="cn-thread-chat-input">
      {/* Chips: references a component drafted, and any picked mention. */}
      <ChatInputTextarea
        aria-label={editing ? "Edit message" : "Message"}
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
}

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
 * The request the run waits on: an approval or a question, one at a time,
 * with "1 of 3" when several wait. It sits at the end of the reply, or with
 * `approvals="composer"` in the composer's place.
 */
function ThreadRequest({
  placement = "composer",
  onAnswer,
  className,
  ...props
}: React.ComponentProps<typeof View> & {
  placement?: "composer" | "inline"
  /** Called once it is answered. */
  onAnswer?: () => void
}) {
  const { controller, components } = useThreadContext("ThreadRequest")
  const { reply, requests } = useRequests()
  const [request] = requests
  if (!reply || !request || !controller.respond) return null
  const respond = controller.respond
  const answer = (response: Parameters<typeof respond>[2]) => {
    respond(reply.id, request.id, response)
    onAnswer?.()
  }
  const approvals = requests.filter((step) => step.approval === "requested")
  const together = approvals.filter(canAllowTogether)
  const { plan, risk } = request.request ?? {}
  const hasChanges = getShownDiffs(request).length > 0
  const command = getThreadRequestCommand(request)
  const parameters = getThreadRequestParameters(request)

  return (
    <View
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
            <ScrollView
              nestedScrollEnabled
              accessibilityLabel="Plan"
              className="cn-thread-plan"
            >
              <Markdown size="sm">{plan}</Markdown>
            </ScrollView>
          ) : hasChanges ? (
            <ScrollView
              nestedScrollEnabled
              accessibilityLabel="Changes"
              className="cn-thread-changes"
            >
              <ChainOfThoughtDiffs step={request} />
            </ScrollView>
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
    </View>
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
        required: !step.canSkip,
        multiple: question.multiple,
        choices: (question.options ?? []).map((option) => ({
          value: option.id,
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
      onSubmit={(result) => {
        const answers = questions.map((question, index) => {
          const values = [result[items[index]?.name ?? ""] ?? []].flat()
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
            {question.header ? (
              <Text className="cn-thread-question-header">
                {question.header}
              </Text>
            ) : null}
            <QuestionnaireTitle>{question.prompt}</QuestionnaireTitle>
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
                      <Image
                        source={{ uri: option.preview.src }}
                        accessibilityLabel={option.preview.alt}
                        accessibilityIgnoresInvertColors
                        className="cn-thread-question-preview"
                      />
                    ) : null}
                    <Text>{option.label}</Text>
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
        required: true,
        choices: (question?.options ?? []).map((option) => ({
          value: option.id,
        })),
      },
    ],
    [name, question]
  )
  const title = question?.prompt ?? "The agent has a question"
  const choices = question?.options ?? []
  return (
    <Questionnaire
      items={items}
      variant="compact"
      advanceOnSelect
      aria-label="Question from the agent"
      className="cn-thread-question"
      onSubmit={(answers) => {
        const value = answers[name]
        const picked = Array.isArray(value) ? value[0] : value
        const option = choices.find((entry) => entry.id === picked)
        onAnswer(option?.label ?? String(picked ?? ""))
      }}
    >
      <QuestionnaireItem name={name} required>
        <QuestionnaireTitle>{title}</QuestionnaireTitle>
        {choices.length > 0 ? (
          <QuestionnaireChoices>
            {choices.map((choice) => (
              <QuestionnaireChoice key={choice.id} value={choice.id}>
                <Text>{choice.label}</Text>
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
  /** Drawn in a sheet, outside the contexts around the thread. */
  content: React.ReactNode
}

/** How far the plan is, as a slice of a ring. */
function ThreadActivityPie({ progress }: { progress: number }) {
  const size = parseNumber(useCSSVariable("--density-14"), 14)
  const ring = useCSSVariable("--color-muted-foreground")
  const slice = useCSSVariable("--color-foreground")
  // A stroke twice its circle's radius fills it: the dash is the slice.
  const radius = 2.75
  const length = 2 * Math.PI * radius
  return (
    <View aria-hidden className="shrink-0">
      <Svg width={size} height={size} viewBox="0 0 14 14" fill="none">
        <Circle
          cx={7}
          cy={7}
          r={6.25}
          stroke={typeof ring === "string" ? ring : undefined}
          strokeWidth={1.5}
        />
        {progress > 0 ? (
          <Circle
            cx={7}
            cy={7}
            r={radius}
            stroke={typeof slice === "string" ? slice : undefined}
            strokeWidth={radius * 2 - 1.5}
            strokeDasharray={[length * progress, length]}
            rotation={-90}
            origin="7, 7"
          />
        ) : null}
      </Svg>
    </View>
  )
}

/**
 * What is happening now, on one line over the composer: the request that
 * waits, or the plan's current task and how many are done. It keeps one
 * height for the whole run. A press opens the plan, the queue and the app's
 * own sections in a sheet; while a request waits out of sight, it goes to it.
 */
function ThreadActivity({
  sections = [],
  mark,
  restingLabel,
  className,
  ...props
}: React.ComponentProps<typeof View> & {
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
  const context = useThreadContext("ThreadActivity")
  const { controller, setPlanLine, chain, approvals } = context
  const { messages, queue = [], respond } = controller
  const { requests } = useRequests()
  const { scrollToEnd } = useMessageScroller()
  const isAwayFromEnd = useMessageScrollerScrollable().end
  const [isOpen, setOpen] = React.useState(false)
  const iconSize = useIconSize()
  const chevronSize = useAuxiliaryIconSize(14)
  const activity = React.useMemo(() => getThreadActivity(messages), [messages])
  const { plan, isLive: isWorking } = activity

  React.useLayoutEffect(() => {
    setPlanLine(true)
    return () => setPlanLine(false)
  }, [setPlanLine])

  const request =
    approvals === "inline" && respond !== undefined ? requests[0] : undefined
  const hasList = plan !== undefined || queue.length > 0 || sections.length > 0
  const isReserved =
    restingLabel != null || (chain?.expectWork === true && messages.length > 0)
  if (!hasList && !request && !isReserved) return null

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
  const summary = [
    ...sections.flatMap((section) => section.summary ?? []),
    ...(queue.length > 0 ? [`${queue.length} queued`] : []),
  ].join(", ")
  // With no step to name, the sections' few words are what the line says.
  const isSummary = step == null && summary !== ""
  const label = isSummary ? summary : step
  // The request is the reply's last row, so the end is where it waits.
  const goesToRequest = request !== undefined && isAwayFromEnd
  const canPress = goesToRequest || hasList
  // Nothing to say: the line's room stays, so the page doesn't move.
  const isResting = !canPress && !isWorking && label == null && !mark

  const list = (placement: "before" | "after") =>
    sections
      .filter((section) => (section.placement ?? "after") === placement)
      .map((section) => (
        <ThreadActivityGroup key={section.id} title={section.title}>
          {section.content}
        </ThreadActivityGroup>
      ))

  return (
    <View
      data-slot="thread-activity"
      data-waiting={request !== undefined}
      className={cn("cn-thread-activity", className)}
      {...props}
    >
      <Pressable
        data-slot="thread-activity-line"
        data-resting={isResting}
        disabled={!canPress}
        aria-hidden={isResting}
        role={canPress ? "button" : undefined}
        accessibilityLabel={
          [step, count, summary]
            .filter((part) => typeof part === "string" && part)
            .join(", ") || undefined
        }
        accessibilityHint={
          goesToRequest ? "Goes to it" : hasList ? "Shows the list" : undefined
        }
        accessibilityLiveRegion="polite"
        hitSlop={{ top: 8 }}
        className="cn-thread-activity-line min-w-0 flex-row items-center"
        onPress={() => {
          if (goesToRequest) return scrollToEnd({ behavior: "smooth" })
          // The sheet opens at the bottom, where the keyboard is.
          Keyboard.dismiss()
          setOpen(true)
        }}
      >
        {mark ? (
          <View className="cn-thread-activity-mark shrink-0 items-center justify-center">
            {mark}
          </View>
        ) : request ? (
          <TextStyle className="cn-thread-activity-waiting">
            {request.approval === "requested" ? (
              <ShieldIcon aria-hidden size={iconSize} />
            ) : (
              <CircleHelpIcon aria-hidden size={iconSize} />
            )}
          </TextStyle>
        ) : plan ? (
          <ThreadActivityPie
            progress={activity.completed / Math.max(1, activity.total)}
          />
        ) : null}
        {label == null ? null : (
          <Text numberOfLines={1} className="cn-thread-activity-label shrink">
            {label}
          </Text>
        )}
        {count ? (
          <Text className="cn-thread-activity-count shrink-0 tabular-nums">
            {count}
          </Text>
        ) : null}
        <View className="cn-thread-activity-end ms-auto shrink-0 flex-row items-center">
          {/* The current step comes first on a phone; the list has the rest. */}
          {summary && !isSummary ? (
            <Text className="cn-thread-activity-summary hidden tabular-nums md:flex">
              {summary}
            </Text>
          ) : null}
          {canPress ? (
            <TextStyle className="cn-thread-activity-chevron">
              {goesToRequest ? (
                <ChevronDownIcon aria-hidden size={chevronSize} />
              ) : (
                <ChevronUpIcon aria-hidden size={chevronSize} />
              )}
            </TextStyle>
          ) : null}
        </View>
      </Pressable>
      <Sheet open={isOpen && hasList} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="cn-thread-activity-sheet">
          <SheetHeader>
            <SheetTitle>{isWorking ? "Working" : "This chat"}</SheetTitle>
          </SheetHeader>
          <SheetSurfaceScrollView>
            {/* The sheet draws in a portal, outside the thread's context. */}
            <ThreadContext value={context}>
              <View className="cn-thread-activity-list">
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
              </View>
            </ThreadContext>
          </SheetSurfaceScrollView>
        </SheetContent>
      </Sheet>
    </View>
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
  return (
    <View className="cn-thread-activity-group">
      <Text role="heading" className="cn-thread-activity-title">
        {[title, count].filter(Boolean).join(", ")}
      </Text>
      {children}
    </View>
  )
}

/** A row of the list: its words, then its buttons at the end. */
function ThreadActivityRow({
  actions,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & { actions?: React.ReactNode }) {
  return (
    <View
      data-slot="thread-activity-row"
      className={cn("cn-thread-activity-row flex-row items-center", className)}
      {...props}
    >
      <Text numberOfLines={1} className="cn-thread-activity-row-text flex-1">
        {children}
      </Text>
      {actions ? (
        <View className="cn-thread-activity-actions shrink-0 flex-row items-center">
          {actions}
        </View>
      ) : null}
    </View>
  )
}

/** A queued message in a line: its words, or its files when it has none. */
function getQueuedLabel({ text, attachments = [] }: ThreadInput) {
  return text.trim() || attachments.map((file) => file.name).join(", ")
}

/** The messages that wait for this reply to end. */
function ThreadQueuedMessages({ onEdit }: { onEdit: () => void }) {
  const { controller, restoreInput } = useThreadContext("ThreadActivity")
  const { queue, removeQueued, sendQueuedNow, steerQueued } = controller
  if (!queue?.length) return null
  return (
    <ThreadActivityGroup title="Queued">
      <View role="list">
        {queue.map(({ id, input }) => {
          const text = getQueuedLabel(input)
          return (
            <ThreadActivityRow
              key={id}
              role="listitem"
              actions={
                <>
                  {removeQueued ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      accessibilityLabel={`Edit: ${text}`}
                      onPress={() => {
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
                      size="sm"
                      accessibilityLabel={`Steer: ${text}`}
                      accessibilityHint="Adds it to the reply that runs"
                      onPress={() => steerQueued(id)}
                    >
                      Steer
                    </Button>
                  ) : null}
                  {sendQueuedNow ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      accessibilityLabel={`Send now, stopping the reply: ${text}`}
                      onPress={() => sendQueuedNow(id)}
                    >
                      Send now
                    </Button>
                  ) : null}
                  {removeQueued ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      accessibilityLabel={`Remove: ${text}`}
                      onPress={() => removeQueued(id)}
                    >
                      <Trash2Icon />
                    </Button>
                  ) : null}
                </>
              }
            >
              {text}
            </ThreadActivityRow>
          )
        })}
      </View>
    </ThreadActivityGroup>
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
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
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
}: React.ComponentProps<typeof View>) {
  const { controller } = useThreadContext("ThreadBanner")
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
  const state =
    connection === "online" || connection === undefined
      ? waiting
        ? "rate-limited"
        : "app"
      : connection
  return (
    <View
      data-slot="thread-banner"
      data-state={state}
      role="status"
      accessibilityLiveRegion="polite"
      className={cn("cn-thread-banner flex-row items-center", className)}
      {...props}
    >
      {words ? (
        <>
          <Text data-state={state} className="cn-thread-banner-text flex-1">
            {words}
          </Text>
          {connection === "reconnecting" && resume ? (
            <Button variant="ghost" size="xs" onPress={resume}>
              Retry
            </Button>
          ) : null}
        </>
      ) : null}
      {children}
    </View>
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
  const { controller, restoreInput } = useThreadContext("ThreadQueue")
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
            <ListEndIcon aria-hidden />
            <Text numberOfLines={1} className="min-w-0 flex-1">
              {getQueuedLabel(queued.input)}
            </Text>
            {removeQueued ? (
              <ChatInputButton
                accessibilityLabel={`Edit: ${getQueuedLabel(queued.input)}`}
                onPress={() => {
                  removeQueued(queued.id)
                  restoreInput(queued.input)
                }}
              >
                <PencilIcon />
              </ChatInputButton>
            ) : null}
            {steerQueued ? (
              <ChatInputButton
                accessibilityLabel={`Steer: ${getQueuedLabel(queued.input)}`}
                onPress={() => steerQueued(queued.id)}
              >
                <Text>Steer</Text>
              </ChatInputButton>
            ) : null}
            {sendQueuedNow ? (
              <ChatInputButton
                accessibilityLabel={`Send now: ${getQueuedLabel(queued.input)}`}
                onPress={() => sendQueuedNow(queued.id)}
              >
                <CornerDownRightIcon />
                <Text>Send now</Text>
              </ChatInputButton>
            ) : null}
            {removeQueued ? (
              <ChatInputButton
                accessibilityLabel={`Remove: ${getQueuedLabel(queued.input)}`}
                onPress={() => removeQueued(queued.id)}
              >
                <Trash2Icon />
              </ChatInputButton>
            ) : null}
          </ChatInputTrayItem>
        ))}
      </ChatInputTray>
    </ChatInputTrays>
  )
}

/**
 * The component opened in the panel: a sheet from the bottom on a phone and
 * a tablet. The component mounts again in it; closing returns it to its card.
 */
function ThreadPanel({
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children">) {
  const { panel, closeComponent } = useThreadContext("ThreadPanel")
  const entry = useChatComponentNode(panel)
  if (panel === undefined) return null
  const close = () => closeComponent(panel)
  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent
        side="bottom"
        className={cn("cn-thread-panel-sheet", className)}
        {...props}
      >
        <SheetHeader>
          <SheetTitle>{entry?.title ?? "Panel"}</SheetTitle>
        </SheetHeader>
        {/* The sheet draws in a portal, outside the components' context, so
            the node comes from here rather than an outlet inside it. */}
        <SheetSurfaceScrollView>
          <View className="cn-thread-panel-body">{entry?.node}</View>
        </SheetSurfaceScrollView>
      </SheetContent>
    </Sheet>
  )
}

/**
 * What plays while its card is out of view, docked above the composer. Return
 * scrolls to the card, which takes it back; Close pauses it.
 */
function ThreadPip({
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children">) {
  const { pip, closeComponent, controller } = useThreadContext("ThreadPip")
  const artifacts = useChatComponents()?.artifacts
  const entry = useChatComponentNode(pip)
  const { scrollToMessage } = useMessageScroller()
  const motion = useMotion("popup")
  if (pip === undefined || !entry) return null
  const { title, node, pause } = entry
  const messageId =
    artifacts?.byKey.get(pip)?.versions.at(-1)?.messageId ??
    controller.messages.find(
      (message) =>
        message.role === "assistant" &&
        message.run?.steps.some(({ id }) => id === pip)
    )?.id
  return (
    <Animated.View
      data-slot="thread-pip"
      role="group"
      accessibilityLabel={title}
      entering={motion.isOff ? undefined : FadeIn.duration(motion.enterMs)}
      className={cn("cn-thread-pip flex-row items-center", className)}
      {...props}
    >
      <View className="cn-thread-pip-body">{node}</View>
      <Text numberOfLines={2} className="cn-thread-pip-title min-w-0 flex-1">
        {title}
      </Text>
      {messageId ? (
        <Button
          variant="ghost"
          size="sm"
          onPress={() =>
            scrollToMessage(messageId, {
              align: "center",
              behavior: motion.isReduced ? "auto" : "smooth",
            })
          }
        >
          Return
        </Button>
      ) : null}
      <Button
        variant="ghost"
        size="icon-sm"
        accessibilityLabel="Close player"
        onPress={() => {
          pause?.()
          closeComponent(pip)
        }}
      >
        <XIcon />
      </Button>
    </Animated.View>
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
