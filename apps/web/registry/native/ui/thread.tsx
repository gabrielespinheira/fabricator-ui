import * as React from "react"
import {
  CornerDownRightIcon,
  ListEndIcon,
  PaperclipIcon,
  PencilIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Image, View } from "react-native"

import {
  type ChainNarration,
  type ChainStep,
  type ChainToolStep,
  getToolStepTarget,
  splitChainTurn,
} from "@/registry/fabricator/shared/lib/chain-of-thought-model"
import {
  type ChatReference,
  getChainQuestion,
  getChatArtifacts,
  getChatReferenceId,
  joinChatReferences,
  matchChatComponent,
  splitChatReferences,
  toChatReferenceText,
} from "@/registry/fabricator/shared/lib/chat-component-model"
import {
  getReplySources,
  getThreadMessageText,
  getThreadPresence,
  type ThreadAuthor,
  type ThreadController,
  type ThreadMessage,
  type ThreadStatus,
} from "@/registry/fabricator/shared/lib/thread-model"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import { Button } from "@/registry/native/ui/button"
import {
  ChainOfThought,
  ChainOfThoughtNotice,
  ChainOfThoughtSteps,
  type ChainRenderStep,
} from "@/registry/native/ui/chain-of-thought"
import {
  type ChatComponentHostDisplay,
  type ChatComponentItem,
  ChatComponents,
  type ChatComponentSendOptions,
  ChatComponentStep,
  useChatComponentNode,
  useChatComponentPinning,
} from "@/registry/native/ui/chat-component"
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
} from "@/registry/native/ui/chat-input"
import { CitationGroup, CitationProvider } from "@/registry/native/ui/citation"
import {
  Message,
  MessageAvatar,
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
import { MessageResponse } from "@/registry/native/ui/message-response"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerHistory,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScrollerUnread,
} from "@/registry/native/ui/message-scroller"
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoices,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@/registry/native/ui/questionnaire"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/native/ui/sheet"
import { Text, TextStyle } from "@/registry/native/ui/text"
import {
  ToolApproval,
  ToolApprovalCode,
} from "@/registry/native/ui/tool-approval"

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

/** The message the composer is editing: on a phone, edits happen there. */
type ThreadEditing = { id: string; text: string } | null

type ThreadContextValue = {
  controller: ThreadController
  assistant?: ThreadAuthor
  chain?: ThreadChainOptions
  approvals: "composer" | "inline"
  size: "sm" | "default" | "lg"
  /** The composer's draft, for suggestions that fill it and queued messages taken back. */
  composerRef: React.RefObject<ChatInputApi | null>
  editing: ThreadEditing
  setEditing: (editing: ThreadEditing) => void
  components?: readonly ChatComponentItem[]
  /** References a component drafted, by chip id, until the message goes. */
  references: React.RefObject<Map<string, Omit<ChatReference, "kind" | "id">>>
  /** The component open in the panel. */
  panel?: string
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
  /** Where a pending approval or question waits. Default `composer`. */
  approvals?: "composer" | "inline"
  /** Message's reading size: `sm` for side panels. */
  size?: "sm" | "default" | "lg"
  /**
   * The app's components for matching calls: `[poster.render(PosterCard)]`.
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

/** The host's displays: the panel, as a sheet. A phone has no dock. */
const HOST_DISPLAYS = [
  "panel",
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
  approvals = "composer",
  size = "default",
  components,
  scrollPosition = "last-anchor",
  className,
  children,
  ...props
}: ThreadProps) {
  const composerRef = React.useRef<ChatInputApi | null>(null)
  const references = React.useRef(
    new Map<string, Omit<ChatReference, "kind" | "id">>()
  )
  const [editing, setEditing] = React.useState<ThreadEditing>(null)
  const [panel, setPanel] = React.useState<string>()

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
    setPanel((current) => (current === id ? undefined : current))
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
        api.focus?.()
      },
      displays: HOST_DISPLAYS,
      displayOf: (id: string): ChatComponentHostDisplay | undefined =>
        id === panel ? "panel" : undefined,
      open: (id: string, display: ChatComponentHostDisplay) => {
        if (display === "panel") setPanel(id)
      },
      close: closeComponent,
    }),
    [send, panel, closeComponent]
  )

  const value = React.useMemo<ThreadContextValue>(
    () => ({
      controller,
      assistant,
      chain: chainOptions,
      approvals,
      size,
      composerRef,
      editing,
      setEditing,
      components,
      references,
      panel,
      closeComponent,
    }),
    [
      controller,
      assistant,
      chainOptions,
      approvals,
      size,
      editing,
      components,
      panel,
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
      {components ? (
        <ChatComponents components={components} artifacts={artifacts} {...host}>
          {thread}
        </ChatComponents>
      ) : (
        thread
      )}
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
  messages: readonly ThreadMessage[]
): React.ReactNode[] {
  return React.Children.toArray(children).flatMap(
    (child): React.ReactNode[] => {
      if (!React.isValidElement(child)) return [child]
      if (child.type === React.Fragment) {
        return expandRows(
          (child.props as { children?: React.ReactNode }).children,
          messages
        )
      }
      if (child.type === ThreadMessages) {
        const { children: render } = child.props as ThreadMessagesProps
        return getRows(messages, render)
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
  const { controller } = useThreadContext("ThreadViewport")
  const { messages } = controller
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
    <MessageScroller className="cn-thread-viewport min-h-0 flex-1">
      <MessageScrollerViewport aria-label={ariaLabel}>
        {history}
        <MessageScrollerContent
          aria-busy={isLive(controller.status)}
          className={cn("cn-thread-content", className)}
          {...props}
        >
          {expandRows(children, messages)}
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
          controller.send({ text: prompt })
        }}
        {...props}
      >
        {children ?? prompt}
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
  render?: ThreadMessageRender
) {
  // Each row is a scroller item, so the list keys, anchors and counts it.
  return messages.map((message, index) => (
    <MessageScrollerItem
      key={message.id}
      messageId={message.id}
      scrollAnchor={message.role === "user"}
      data-role={message.role}
      className="cn-thread-row"
    >
      <ThreadRow
        message={message}
        previous={messages[index - 1]}
        isLast={index === messages.length - 1}
        render={render}
      />
    </MessageScrollerItem>
  ))
}

type ThreadMessagesProps = {
  /** Renders each message; the default draws the person's, the replies and system lines. */
  children?: ThreadMessageRender
}

/**
 * The branch shown, one row per message. Inside `ThreadViewport` the list
 * opens it into its rows; on its own it renders them in place.
 */
function ThreadMessages({ children }: ThreadMessagesProps) {
  const { controller } = useThreadContext("ThreadMessages")
  return getRows(controller.messages, children)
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
  const { size, editing, setEditing, composerRef } =
    useThreadContext("ThreadUserMessage")
  const isSlow = useIsSlow(
    message.role === "user" && message.status === "sending"
  )
  if (message.role !== "user") return null
  const { edit, retry, selectBranch } = controller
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
        <MessageFooter reveal="hover">
          <MessageActions>
            <MessageActionCopy text={message.text} />
            {edit ? (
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
          </MessageActions>
        </MessageFooter>
      </MessageContent>
    </Message>
  )
}

function ThreadAuthorHeader({ author }: { author: ThreadAuthor }) {
  return (
    <MessageHeader data-slot="thread-author" className="cn-thread-author">
      {author.avatar ? (
        <MessageAvatar>
          <Image
            source={{ uri: author.avatar }}
            accessibilityIgnoresInvertColors
            className="size-full"
          />
        </MessageAvatar>
      ) : null}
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

function ThreadAssistantMessage({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Message>) {
  const { message, previous, isLast, turn, controller } = useThreadMessage()
  const { chain, approvals, size, assistant, components } = useThreadContext(
    "ThreadAssistantMessage"
  )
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
  const { retry, respond, feedback, selectBranch } = controller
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
          <MessageFooter aria-hidden>
            <MessageActions />
          </MessageFooter>
        ) : (
          <MessageFooter reveal={isLast ? "always" : "hover"}>
            <MessageActions>
              {run.status === "cancelled" ? (
                <MessageStopped
                  onContinue={
                    controller.continue && isLast
                      ? () => controller.continue?.(message.id)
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
}: React.ComponentProps<typeof Text>) {
  const { message } = useThreadMessage()
  if (message.role !== "system") return null
  return (
    <Text
      data-slot="thread-system-message"
      className={cn("cn-thread-system-message", className)}
      {...props}
    >
      {message.text}
    </Text>
  )
}

// ── Composer ────────────────────────────────────────────────────────────────

/** Chat Input's vocabulary: a run waiting for the person still has stop. */
function toChatInputStatus(status: ThreadStatus): ChatInputStatus {
  return status === "awaiting" ? "streaming" : status
}

/**
 * Chat Input's props from the thread: status, send, stop, queue, recall and
 * the draft handed back after an edit or retry. While a message is being
 * edited, sending saves the edit.
 */
function useThreadComposer() {
  const { controller, composerRef, editing, setEditing, references } =
    useThreadContext("useThreadComposer")
  const { draft, takeDraft } = controller

  React.useEffect(() => {
    if (draft === undefined || !composerRef.current) return
    const current = composerRef.current.getValue()
    const text = current.trim() ? `${current}\n\n${draft}` : draft
    composerRef.current.setValue(text, text.length)
    takeDraft?.()
  }, [composerRef, draft, takeDraft])

  return {
    status: editing ? ("ready" as const) : toChatInputStatus(controller.status),
    onSubmit: (value: string, parts?: readonly ChatInputPart[]) => {
      if (!value.trim()) return
      if (editing && controller.edit) {
        const original = controller.messages.find(
          (message) => message.id === editing.id
        )
        setEditing(null)
        controller.edit(editing.id, {
          text: value,
          attachments:
            original?.role === "user" ? original.attachments : undefined,
          data: original?.role === "user" ? original.data : undefined,
        })
        return
      }
      // Reference chips go as links the model reads and the bubble redraws.
      const hasReferences = parts?.some(
        (part) => part.type === "mention" && references.current.has(part.id)
      )
      controller.send({
        text:
          hasReferences && parts
            ? joinChatReferences(parts, references.current)
            : value,
      })
      references.current.clear()
    },
    onStop: controller.stop,
    queue: controller.queue !== undefined,
    onRecall: controller.recallQueued,
    apiRef: composerRef,
  } satisfies Partial<React.ComponentProps<typeof ChatInput>>
}

function useRequests() {
  const { controller, components } = useThreadContext("ThreadRequest")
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
 * The dock under the transcript: the banner, the queue and Chat Input, or
 * the request the run waits on. It sits below the list, so the list's end
 * is always above it; the app keeps it above the keyboard.
 */
function ThreadComposer({
  className,
  children,
  trays,
  ...props
}: React.ComponentProps<typeof View> & {
  /**
   * The app's own trays, furthest back first: the goal at level 3, the run's
   * background tasks at level 2. They fold into one stack with the queue.
   */
  trays?: React.ReactNode
}) {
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
      <ThreadBanner />
      {isWaiting ? (
        <ThreadRequest />
      ) : (
        <>
          <ThreadQueue trays={trays} />
          <ThreadEditing />
          {children ?? <ThreadChatInput />}
        </>
      )}
    </View>
  )
}

/** "Editing message" above the composer, with Cancel. */
function ThreadEditing() {
  const { editing, setEditing, composerRef } = useThreadContext("ThreadEditing")
  if (!editing) return null
  return (
    <View
      data-slot="thread-editing"
      role="status"
      className="cn-thread-editing flex-row items-center"
    >
      <TextStyle className="cn-thread-editing-text">
        <PencilIcon aria-hidden />
        <Text numberOfLines={1} className="flex-1">
          Editing message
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
    </View>
  )
}

function ThreadChatInput() {
  const composer = useThreadComposer()
  const { editing } = useThreadContext("ThreadChatInput")
  return (
    <ChatInput {...composer} className="cn-thread-chat-input">
      {/* Chips: references a component drafted, and any picked mention. */}
      <ChatInputTextarea
        aria-label={editing ? "Edit message" : "Message"}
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
}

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
function ThreadRequest({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const { controller, components } = useThreadContext("ThreadRequest")
  const { reply, requests } = useRequests()
  const [request] = requests
  if (!reply || !request || !controller.respond) return null
  const respond = controller.respond
  const answer = (response: Parameters<typeof respond>[2]) =>
    respond(reply.id, request.id, response)
  const command = getStepCommand(request)

  return (
    <View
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
          {command ? <ToolApprovalCode code={command} /> : null}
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
    </View>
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
  const title = question?.prompt ?? "The agent has a question"
  const choices = question?.options ?? []
  return (
    <Questionnaire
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
  const { controller, composerRef } = useThreadContext("ThreadQueue")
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
            <ListEndIcon aria-hidden />
            <Text numberOfLines={1} className="min-w-0 flex-1">
              {queued.input.text}
            </Text>
            {removeQueued ? (
              <ChatInputButton
                accessibilityLabel={`Edit: ${queued.input.text}`}
                onPress={() => {
                  removeQueued(queued.id)
                  const text = queued.input.text
                  composerRef.current?.setValue(text, text.length)
                }}
              >
                <PencilIcon />
              </ChatInputButton>
            ) : null}
            {sendQueuedNow ? (
              <ChatInputButton
                accessibilityLabel={`Send now: ${queued.input.text}`}
                onPress={() => sendQueuedNow(queued.id)}
              >
                <CornerDownRightIcon />
                <Text>Send now</Text>
              </ChatInputButton>
            ) : null}
            {removeQueued ? (
              <ChatInputButton
                accessibilityLabel={`Remove: ${queued.input.text}`}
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

export {
  Thread,
  ThreadAssistantMessage,
  ThreadBanner,
  ThreadComposer,
  ThreadEmpty,
  ThreadHistory,
  ThreadMessages,
  ThreadPanel,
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
