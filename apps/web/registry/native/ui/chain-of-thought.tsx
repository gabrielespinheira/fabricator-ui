import * as React from "react"
import { CircleXIcon, SquareIcon } from "@fabricator-ui/icons-react-native"
import { FileTypeIcon } from "@fabricator-ui/icons-react-native/files"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Dimensions, Image, Linking, Pressable, View } from "react-native"
import Animated from "react-native-reanimated"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/fabricator/shared/lib/agent-status-model"
import {
  type ChainDiff,
  type ChainLine,
  type ChainMediaStep,
  type ChainMessageStep,
  type ChainNarration,
  type ChainNoticeSeverity,
  type ChainNoticeStep,
  type ChainPlanStep,
  type ChainReasoningStep,
  type ChainRun,
  type ChainSourcesStep,
  type ChainStep,
  type ChainTail,
  type ChainToolStep,
  getAgentActivity,
  getAgentName,
  getAgentTask,
  getChainAgentStatus,
  getChainChanges,
  getChainDiffLines,
  getChainFailure,
  getChainLines,
  getChainLineTitle,
  getChainTail,
  getChainTurnTitle,
  getChainWindow,
  getLineSources,
  getOnlyTool,
  getShownDiffs,
  getStepQuestions,
  getToolEntry,
  getToolStepPhrase,
  getToolStepResult,
  isChainEmpty,
  isChainRunLive,
  splitChainTurn,
  withChainTiming,
} from "@/registry/fabricator/shared/lib/chain-of-thought-model"
import {
  type AnyChatComponent,
  getArtifactView,
  getChatComponentState,
  matchChatComponent,
} from "@/registry/fabricator/shared/lib/chat-component-model"
import type { CitationSource } from "@/registry/fabricator/shared/lib/citation-model"
import { splitFilePath } from "@/registry/fabricator/shared/lib/file-diff-model"
import { useLiveText } from "@/registry/fabricator/shared/lib/live-text"
import { useStreamingText } from "@/registry/fabricator/shared/lib/markdown-stream"
import { getLanguageFromFilename } from "@/registry/fabricator/shared/lib/syntax-highlight-model"
import {
  getTerminalText,
  getToolResult,
} from "@/registry/fabricator/shared/lib/tool-content-model"
import { useSurfaceAnimation } from "@/registry/native/lib/motion"
import { useReducedMotion } from "@/registry/native/lib/motion-policy"
import { type Agent, AgentMark } from "@/registry/native/ui/agent-mark"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  useAgentDisclosure,
  useAgentDuration,
  useControllable,
  useHasMounted,
  useIconSize,
} from "@/registry/native/ui/agent-status"
import { Button } from "@/registry/native/ui/button"
import {
  type ChatComponentItem,
  ChatComponents,
  ChatComponentStep,
  useChatComponentEntry,
  useChatComponentPinning,
  useChatComponents,
} from "@/registry/native/ui/chat-component"
import { CitationFavicon } from "@/registry/native/ui/citation"
import {
  FileDiffContent,
  FileDiffPath,
  FileDiffStats,
} from "@/registry/native/ui/file-diff"
import {
  Markdown,
  type MarkdownComponents,
  type MarkdownMentionCheck,
} from "@/registry/native/ui/markdown"
import { useMessageSize } from "@/registry/native/ui/message"
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/registry/native/ui/reasoning"
import { usePulse } from "@/registry/native/ui/skeleton"
import { Text, TextStyle } from "@/registry/native/ui/text"
import { TodoList } from "@/registry/native/ui/todo-list"
import {
  ToolCall,
  ToolCallApproval,
  ToolCallArguments,
  ToolCallChildren,
  ToolCallContent,
  ToolCallHeader,
  ToolCallIcon,
  ToolCallOutput,
  ToolCallStatus,
  ToolCallText,
  ToolCallTitle,
} from "@/registry/native/ui/tool-call"
import { ToolResult } from "@/registry/native/ui/tool-result"

// Chain of Thought: one reply's work, as lines in the reply. The turn's own
// line comes first, "Working for 7s" and then "Worked for 7s" in the same
// place, and folds everything under it. The work follows in the order it
// happened: a line per kind of work ("Explored 2 files, 1 search", "Edited
// composer.tsx +6 −2"), with what the agent says between them as normal text.
//
// The list only grows at its end. What runs now holds the last row; when it's
// done it joins the line above or stays where it is, and the next piece of
// work takes that row. Nothing already written folds, shrinks or moves on its
// own: the work stays open when the run ends, and only a person folds it.
//
// With `run` (from an adapter or a thread controller) it reads everything
// from data, so the components inside never have to report in. Composed by
// hand, it reads its own status and times.

// Text classes handed to plain-string children, which the compiler reaches
// only through cva.
const noteVariants = cva("cn-chain-of-thought-markdown")
const requestTitleVariants = cva("cn-chain-of-thought-request-title")

// ── Clock ───────────────────────────────────────────────────────────────────
// One clock for every turn's line and countdown on the page.

const clockListeners = new Set<() => void>()
let clockTimer: ReturnType<typeof setInterval> | undefined

function subscribeToClock(listener: () => void) {
  clockListeners.add(listener)
  clockTimer ??= setInterval(() => {
    for (const clockListener of clockListeners) clockListener()
  }, 1000)
  return () => {
    clockListeners.delete(listener)
    if (clockListeners.size > 0) return
    clearInterval(clockTimer)
    clockTimer = undefined
  }
}

const subscribeToNothing = () => () => {}
const getClockSnapshot = () => Math.floor(Date.now() / 1000) * 1000

/** The time, a second at a time while `isTicking`. */
function useChainClock(isTicking: boolean) {
  return React.useSyncExternalStore(
    isTicking ? subscribeToClock : subscribeToNothing,
    getClockSnapshot,
    getClockSnapshot
  )
}

/**
 * Times a run from an adapter that sends none: each step starts when it
 * first shows up and ends when it settles. Times the run already has win.
 */
function useChainTiming(run: ChainRun): ChainRun {
  const previousRef = React.useRef<ChainRun | undefined>(undefined)
  const timed = React.useMemo(
    () => withChainTiming(previousRef.current, run, Date.now()),
    [run]
  )
  React.useEffect(() => {
    previousRef.current = timed
  }, [timed])
  return timed
}

// ── Context ─────────────────────────────────────────────────────────────────

/** Replaces how a step renders; `render` draws the default. */
type ChainRenderStep = (
  step: ChainStep,
  render: (step: ChainStep) => React.ReactNode
) => React.ReactNode

/** A line in the app's words; a part with an `href` is a link. */
type ChainToolPhrase =
  string | readonly (string | { text: string; href?: string })[]

/** How an app draws one of its tools. */
type ChainToolView = {
  /** What the line opens onto, or the whole of it when pinned. */
  view: React.ComponentType<{ step: ChainToolStep }>
  /** The line's words. The kit's own without it. */
  phrase?: (step: ChainToolStep) => ChainToolPhrase
  /** Always on screen, outside the fold, with no line over it. */
  isPinned?: boolean
  /**
   * Its calls share a line with their neighbours as the kit's do, and each
   * opens onto the view from there. On its own a view keeps a line per call.
   */
  isMergeable?: boolean
}

/**
 * Views by the tool's name, then `mcp__server__*`, then its kind. A call that
 * waits for approval, was denied, or whose view throws draws as usual.
 */
type ChainToolViews = Readonly<Record<string, ChainToolView>>

type ChainViewContextValue = {
  tools?: ChainToolViews
  /** Who a sub-agent call is, for its mark and name. */
  resolveAgent?: (step: ChainToolStep) => Agent | undefined
  markdownComponents?: MarkdownComponents
  mentions?: readonly string[]
  isKnownMention?: MarkdownMentionCheck
}

const ChainViewContext = React.createContext<ChainViewContextValue>({})

function getToolView(tools: ChainToolViews | undefined, step: ChainStep) {
  if (!tools || step.type !== "tool") return undefined
  if (step.approval === "requested" || step.approval === "denied") {
    return undefined
  }
  return getToolEntry(tools, step)
}

/** Whether an app's view keeps a call on screen, outside the fold. */
function isToolViewPinned(tools: ChainToolViews | undefined, step: ChainStep) {
  return getToolView(tools, step)?.isPinned ?? false
}

type ChainActions = {
  /** Answers an approval at the end of the work. Leave out where the app asks. */
  onApprove?: (step: ChainToolStep) => void
  onDeny?: (step: ChainToolStep) => void
  /** Runs a failed step again, or the whole run once it has failed. */
  onRetry?: (step?: ChainStep) => void
  /** Hands the message back to change, once the model declined to go on. */
  onEdit?: () => void
  /** Stops the run: a Stop button after the turn's line while it works. */
  onStop?: () => void
}

type ChainOfThoughtContextValue = Pick<ChainActions, "onStop"> & {
  run?: ChainRun
  /** Running, pending while it waits, then its outcome. */
  status: AgentStatus
  isLive: boolean
  startedAt?: number
  endedAt?: number
  /** The run as lines, what holds its last row, and what ends it. */
  body: ChainBody
  liveEdge?: number
  keepMounted: boolean
  /** Someone is reading a line's body, so its line stays put. */
  isReading?: boolean
}

/** A run ready to draw. */
type ChainBody = {
  lines: readonly ChainLine[]
  tail?: ChainTail
  /** The request under way, when the chain asks for its answer itself. */
  request?: ChainToolStep
  requestSlot?: React.ReactNode
  /** Why the run ended, on a card at the end. */
  failure?: string
  isRefused: boolean
}

const EMPTY_BODY: ChainBody = { lines: [], isRefused: false }

const ChainOfThoughtContext =
  React.createContext<ChainOfThoughtContextValue | null>(null)

const CONTEXT_FALLBACK: ChainOfThoughtContextValue = {
  status: "success",
  isLive: false,
  body: EMPTY_BODY,
  keepMounted: false,
}

function useChainOfThoughtContext() {
  return React.use(ChainOfThoughtContext) ?? CONTEXT_FALLBACK
}

/**
 * What a step reads: nothing that changes with each delta, so a step whose
 * own data hasn't changed skips the render (with the memo on ChainStepView).
 * The actions call through to the latest props.
 */
type ChainStepContextValue = ChainActions & {
  isLive: boolean
  renderStep?: ChainRenderStep
  /** Open state each step was given by hand, kept while its body unmounts. */
  openSteps: React.RefObject<Map<string, boolean>>
  /** The failed step a settled reply ends on: its output shows. */
  endingStep?: string
  /** Someone opened or folded a line. */
  onOpenByHand?: () => void
}

const ChainStepContext = React.createContext<ChainStepContextValue>({
  isLive: false,
  openSteps: { current: new Map() },
})

/** The chain's state, for parts an app adds. */
function useChainOfThought() {
  const context = React.use(ChainOfThoughtContext)
  if (!context) {
    throw new Error("useChainOfThought must be used within <ChainOfThought>")
  }
  const { run, status, isLive, startedAt, endedAt } = context
  return { run, status, isLive, startedAt, endedAt }
}

// ── Root ────────────────────────────────────────────────────────────────────

type ChainOfThoughtProps = React.ComponentProps<typeof View> &
  ChainActions & {
    /** The run, from an adapter or a thread controller. */
    run?: ChainRun
    /** Composed by hand: where the work stands. */
    status?: AgentStatus
    /** Composed by hand: when the work started and ended, for its line. */
    startedAt?: number
    endedAt?: number
    /** With `collapseOnComplete`: folds as the answer starts. Read from `run`. */
    answering?: boolean
    open?: boolean
    /** Open while the work runs; a run that has ended starts folded. */
    defaultOpen?: boolean
    onOpenChange?: (open: boolean) => void
    /**
     * Folds by itself when the answer starts or the run succeeds. Off by
     * default: a fold under the reader moves the page.
     */
    collapseOnComplete?: boolean
    /** Folds settled work once it has scrolled out of sight. */
    collapseOffscreen?: boolean
    /** While the run works, shows only this many newest lines. */
    liveEdge?: number
    /** Keeps the folded body mounted. */
    keepMounted?: boolean
    /** With `run`: whether narration folds with the work or stays. */
    narration?: ChainNarration
    /** With `run`: steps the app shows outside the fold. */
    isPinned?: (step: ChainStep) => boolean
    /**
     * Draws pinned steps and media where they happened, outside the fold.
     * Without it they wait for ChainOfThoughtSteps.
     */
    showPinned?: boolean
    /** The plan shows elsewhere, such as over the composer. */
    hidePlan?: boolean
    /**
     * The run will use tools: its line is there from the first moment.
     * Without it a reply starts as "Thinking", and the line takes that place
     * when the first tool runs.
     */
    expectWork?: boolean
    /** Drawn at the end, outside the fold: the request the run waits on. */
    request?: React.ReactNode
    renderStep?: ChainRenderStep
    /**
     * The app's components for matching calls: `[poster.render(PosterCard)]`.
     * A `step` component draws among the work; a `pinned` one outside it.
     */
    components?: readonly ChatComponentItem[]
    /**
     * The app's own view for a tool, by its name, `mcp__server__*` or its
     * kind: `{ run_browser: { view: BrowserRun } }`.
     */
    tools?: ChainToolViews
    /** Who a sub-agent call is, for its face and name on its line. */
    resolveAgent?: (step: ChainToolStep) => Agent | undefined
    /** How what the agent says between its steps draws links and code. */
    markdownComponents?: MarkdownComponents
    /** Sigils whose mentions `markdownComponents.mention` draws there. */
    mentions?: readonly string[]
    /** Whether a mention names something real. Keep it stable. */
    isKnownMention?: MarkdownMentionCheck
  }

function ChainOfThought({
  isPinned: isPinnedProp,
  components,
  tools,
  resolveAgent,
  markdownComponents,
  mentions,
  isKnownMention,
  ...props
}: ChainOfThoughtProps) {
  const isToolPinned = React.useMemo(
    () =>
      tools
        ? (step: ChainStep) =>
            (isPinnedProp?.(step) ?? false) || isToolViewPinned(tools, step)
        : isPinnedProp,
    [tools, isPinnedProp]
  )
  const isPinned = useChatComponentPinning(isToolPinned, components)
  const views = React.useMemo(
    () => ({
      tools,
      resolveAgent,
      markdownComponents,
      mentions,
      isKnownMention,
    }),
    [tools, resolveAgent, markdownComponents, mentions, isKnownMention]
  )
  const root = <ChainOfThoughtRoot {...props} isPinned={isPinned} />
  const chain =
    tools || resolveAgent || markdownComponents || mentions ? (
      <ChainViewContext value={views}>{root}</ChainViewContext>
    ) : (
      root
    )
  return components ? (
    <ChatComponents components={components}>{chain}</ChatComponents>
  ) : (
    chain
  )
}

/** Steps the app's components draw among the work, each on its own line. */
function useIsOwnStep() {
  const components = useChatComponents()?.components
  const { tools } = React.use(ChainViewContext)
  return React.useMemo(() => {
    if (!components?.length && !tools) return undefined
    return (step: ChainStep) => {
      const view = getToolView(tools, step)
      if (view && !view.isMergeable) return true
      return (
        (step.type === "tool" || step.type === "data") &&
        matchChatComponent(step, components) !== undefined
      )
    }
  }, [components, tools])
}

function ChainOfThoughtRoot({
  run,
  status: statusProp,
  startedAt: startedAtProp,
  endedAt: endedAtProp,
  answering: answeringProp,
  open,
  defaultOpen,
  onOpenChange,
  collapseOnComplete = false,
  collapseOffscreen = false,
  liveEdge,
  keepMounted = false,
  narration,
  isPinned,
  showPinned = false,
  hidePlan = false,
  expectWork = false,
  request: requestSlot,
  renderStep,
  onApprove,
  onDeny,
  onRetry,
  onEdit,
  onStop,
  className,
  children,
  ...props
}: Omit<ChainOfThoughtProps, "components">) {
  const isOwn = useIsOwnStep()
  const turn = React.useMemo(
    () => (run ? splitChainTurn(run, { narration, isPinned }) : undefined),
    [run, narration, isPinned]
  )
  const status: AgentStatus = run
    ? getChainAgentStatus(run)
    : (statusProp ?? "success")
  const isLive = run
    ? isChainRunLive(run.status)
    : !isAgentStatusSettled(status)
  const answering = answeringProp ?? turn?.answering ?? false

  const hasApprove = onApprove !== undefined
  const hasDeny = onDeny !== undefined
  const hasRetry = onRetry !== undefined
  const hasEdit = onEdit !== undefined
  const asksHere = hasApprove || hasDeny
  const body = React.useMemo<ChainBody>(() => {
    if (!run || !turn) return EMPTY_BODY
    const { failure, isRefused, noticeId } = getChainFailure(run)
    const flow = turn.flow.flatMap((item) => {
      // The card at the end says it.
      if (item.step.id === noticeId) return []
      if (!item.isKept || item.step.type === "message") return [item]
      if (showPinned) return [item]
      // Shown elsewhere: a call keeps its line, a plan or a picture doesn't.
      return item.step.type === "tool" ? [{ ...item, isKept: false }] : []
    })
    const lines = getChainLines(flow, { isOwn, hidePlan })
    const [request] = turn.requests
    return {
      lines,
      tail: getChainTail(run, turn, lines),
      request:
        asksHere && request?.approval === "requested" ? request : undefined,
      failure,
      isRefused,
    }
  }, [run, turn, isOwn, showPinned, hidePlan, asksHere])

  const [isOpen, setOpen] = useControllable(
    open,
    defaultOpen ?? isLive,
    onOpenChange
  )
  // The person's own opening outlasts every automatic fold.
  const [isOpenedByHand, setOpenedByHand] = React.useState(false)
  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      if (next) setOpenedByHand(true)
      setOpen(next)
    },
    [setOpen]
  )

  const openSteps = React.useRef(new Map<string, boolean>())
  const [isReading, setReading] = React.useState(false)
  const onOpenByHand = React.useCallback(() => setReading(true), [])
  const actions = React.useRef({ onApprove, onDeny, onRetry, onEdit })
  React.useEffect(() => {
    actions.current = { onApprove, onDeny, onRetry, onEdit }
  })
  const lastLine = body.lines.at(-1)
  const endingStep =
    !isLive &&
    !turn?.answer.trim() &&
    lastLine?.type === "step" &&
    lastLine.step.type === "tool" &&
    lastLine.step.status === "error"
      ? lastLine.step.id
      : undefined
  const stepContext = React.useMemo<ChainStepContextValue>(
    () => ({
      isLive,
      renderStep,
      openSteps,
      endingStep,
      onOpenByHand,
      onApprove: hasApprove
        ? (step) => actions.current.onApprove?.(step)
        : undefined,
      onDeny: hasDeny ? (step) => actions.current.onDeny?.(step) : undefined,
      onRetry: hasRetry ? (step) => actions.current.onRetry?.(step) : undefined,
      onEdit: hasEdit ? () => actions.current.onEdit?.() : undefined,
    }),
    [
      isLive,
      renderStep,
      endingStep,
      onOpenByHand,
      hasApprove,
      hasDeny,
      hasRetry,
      hasEdit,
    ]
  )

  const context = React.useMemo<ChainOfThoughtContextValue>(
    () => ({
      run,
      status,
      isLive,
      startedAt: run?.startedAt ?? startedAtProp,
      endedAt: run?.endedAt ?? endedAtProp,
      body: requestSlot ? { ...body, requestSlot } : body,
      liveEdge,
      keepMounted,
      isReading,
      onStop,
    }),
    [
      run,
      status,
      isLive,
      startedAtProp,
      endedAtProp,
      body,
      requestSlot,
      liveEdge,
      keepMounted,
      isReading,
      onStop,
    ]
  )

  // An empty run draws nothing, and neither does a reply that is only its
  // text, unless its line was there from the start.
  if (run && !children) {
    if (isChainEmpty(run)) return null
    const isBare =
      body.lines.length === 0 &&
      !body.tail &&
      !body.failure &&
      !body.isRefused &&
      !requestSlot
    if (isBare && !expectWork) return null
  }

  // With `collapseOnComplete`, the answer starting folds the work as its
  // success would.
  const foldStatus: AgentStatus = answering && isLive ? "success" : status

  return (
    <ChainOfThoughtContext value={context}>
      <ChainStepContext value={stepContext}>
        <AgentDisclosure
          data-slot="chain-of-thought"
          data-live={isLive}
          status={foldStatus}
          open={isOpen}
          onOpenChange={handleOpenChange}
          collapseOnComplete={collapseOnComplete}
          className={cn("cn-chain-of-thought", className)}
          {...props}
        >
          {collapseOffscreen && isOpen && !isLive && !isOpenedByHand ? (
            <ChainOffscreenFold onFold={() => setOpen(false)} />
          ) : null}
          {children ??
            (run ? (
              <ChainRunBody expectWork={expectWork} />
            ) : (
              <>
                <ChainOfThoughtHeader />
                <ChainOfThoughtContent />
              </>
            ))}
        </AgentDisclosure>
      </ChainStepContext>
    </ChainOfThoughtContext>
  )
}

/** How often a fold that waits to leave the screen looks where it is. */
const OFFSCREEN_CHECK = 500

/** Folds the work once none of it is on screen. */
function ChainOffscreenFold({ onFold }: { onFold: () => void }) {
  const viewRef = React.useRef<React.ComponentRef<typeof View>>(null)
  const onFoldRef = React.useRef(onFold)
  React.useEffect(() => {
    onFoldRef.current = onFold
  })
  React.useEffect(() => {
    const timer = setInterval(() => {
      viewRef.current?.measureInWindow((_x, y, _width, height) => {
        if (height === 0) return
        if (y + height > 0 && y < Dimensions.get("window").height) return
        onFoldRef.current()
      })
    }, OFFSCREEN_CHECK)
    return () => clearInterval(timer)
  }, [])
  return (
    <View
      ref={viewRef}
      collapsable={false}
      pointerEvents="none"
      className="absolute inset-0"
    />
  )
}

// ── The turn's line ─────────────────────────────────────────────────────────

type ChainOfThoughtHeaderProps = Omit<
  React.ComponentProps<typeof AgentDisclosureTrigger>,
  "title" | "children"
> & {
  /** Replaces the words the run or the status writes. */
  title?: React.ReactNode
  /** A few words after the title. */
  description?: React.ReactNode
  /** An icon before the words. None by default. */
  icon?: React.ReactNode
  /** Buttons after the line; Stop shows there while the run works. */
  actions?: React.ReactNode
  children?: React.ReactNode
}

/** "Working for 7s", then "Worked for 7s", from the run or from the status. */
function useChainTitle() {
  const { run, status, isLive, startedAt, endedAt } = useChainOfThoughtContext()
  const now = useChainClock(isLive && run !== undefined)
  const elapsed = useAgentDuration(run ? undefined : startedAt, endedAt)
  if (run) return getChainTurnTitle(run, now)
  if (isLive) return elapsed ? `Working for ${elapsed}` : "Working"
  if (status === "error") return elapsed ? `Failed after ${elapsed}` : "Failed"
  if (status === "cancelled") {
    return elapsed ? `You stopped it after ${elapsed}` : "You stopped it"
  }
  return elapsed ? `Worked for ${elapsed}` : "Worked"
}

/** Stop, while the run works and the app can stop it. */
function ChainStopButton() {
  const { isLive, onStop } = useChainOfThoughtContext()
  if (!onStop || !isLive) return null
  return (
    <Button
      data-slot="chain-of-thought-stop"
      variant="ghost"
      size="icon-xs"
      accessibilityLabel="Stop"
      className="cn-chain-of-thought-stop"
      onPress={onStop}
    >
      <SquareIcon />
    </Button>
  )
}

/**
 * The turn's own line: how long it has worked, and the fold for its work. It
 * keeps its place, height and words' start from the first moment to the last.
 */
function ChainOfThoughtHeader({
  title: titleProp,
  description,
  icon,
  actions,
  className,
  children,
  ...props
}: ChainOfThoughtHeaderProps) {
  const { isLive } = useChainOfThoughtContext()
  const title = useChainTitle()
  return (
    <View className="cn-chain-of-thought-header min-w-0 flex-row items-center">
      <AgentDisclosureTrigger
        data-slot="chain-of-thought-header"
        data-live={isLive}
        className={cn("cn-agent-line shrink", className)}
        {...props}
      >
        {children ?? (
          <ChainTitleWords title={titleProp ?? title} icon={icon}>
            {description}
          </ChainTitleWords>
        )}
        <AgentDisclosureChevron direction="end" />
      </AgentDisclosureTrigger>
      <ChainStopButton />
      {actions}
    </View>
  )
}

function ChainTitleWords({
  title,
  icon,
  children,
}: {
  title: React.ReactNode
  icon?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <>
      {icon ? (
        <View aria-hidden className="shrink-0 items-center">
          <TextStyle className="cn-chain-of-thought-icon">{icon}</TextStyle>
        </View>
      ) : null}
      <Text
        data-slot="chain-of-thought-title"
        numberOfLines={1}
        className="cn-agent-line-text cn-chain-of-thought-title shrink"
      >
        {title}
        {children ? "," : null}
      </Text>
      {children ? (
        <Text
          numberOfLines={1}
          className="cn-chain-of-thought-description shrink"
        >
          {children}
        </Text>
      ) : null}
    </>
  )
}

/** The line with nothing under it to fold: words, and Stop. */
function ChainBareHeader() {
  const title = useChainTitle()
  return (
    <View className="cn-chain-of-thought-header min-w-0 flex-row items-center">
      <View
        data-slot="chain-of-thought-header"
        className="cn-agent-line min-w-0 shrink flex-row items-center"
      >
        <ChainTitleWords title={title} />
      </View>
      <ChainStopButton />
    </View>
  )
}

// ── The work ────────────────────────────────────────────────────────────────

const isThought = (line: ChainLine) =>
  line.type === "step" && line.step.type === "reasoning"

const isNotice = (line: ChainLine) =>
  line.type === "step" && line.step.type === "notice"

/**
 * A run by itself: its line where the work starts, the work, then what it
 * waits on or why it ended. What the agent said before its first tool stays
 * over the line, so the line arrives under it instead of pushing it down.
 */
function ChainRunBody({ expectWork }: { expectWork: boolean }) {
  const { body, isLive, isReading } = useChainOfThoughtContext()
  const { lines } = body
  const isWork = (line: ChainLine) =>
    !(line.type === "step" && line.isKept) && !isThought(line)
  const hasWork = lines.some((line) => isWork(line) && !isNotice(line))
  const hasHeader = expectWork || hasWork

  if (!hasHeader) {
    // Thinking alone needs no line of its own. Until something follows it the
    // row stays one row, so a finished thought gives way to the next.
    const shown =
      isLive && body.tail === "thinking" && !isReading
        ? lines.filter((line) => !isThought(line))
        : lines
    return (
      <View
        data-slot="chain-of-thought-content"
        className="cn-chain-of-thought-content"
      >
        <ChainLines lines={shown} isLead />
        <ChainEnd />
      </View>
    )
  }

  const first = expectWork
    ? 0
    : lines.findIndex((line) => !(line.type === "step" && line.isKept))
  const start = Math.max(0, first)
  const canFold = lines
    .slice(start)
    .some((line) => !(line.type === "step" && line.isKept))
  return (
    <>
      {start > 0 ? (
        <View className="cn-chain-of-thought-content">
          <ChainLines lines={lines.slice(0, start)} isLead />
        </View>
      ) : null}
      {canFold ? <ChainOfThoughtHeader /> : <ChainBareHeader />}
      <ChainFold>
        <ChainLines lines={lines.slice(start)} isFoldable />
        <ChainEnd />
      </ChainFold>
    </>
  )
}

/** What the turn's line opens. */
function ChainFold({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="chain-of-thought-content"
      className={cn("cn-chain-of-thought-content", className)}
      {...props}
    >
      {children}
    </View>
  )
}

/** What the agent said first starts where the reply does. */
const ChainLeadContext = React.createContext(false)

/** Lines in order; folded, only the ones that stay. */
function ChainLines({
  lines,
  isFoldable = false,
  isLead = false,
}: {
  lines: readonly ChainLine[]
  isFoldable?: boolean
  /** They come before the turn's own line. */
  isLead?: boolean
}) {
  const { isLive, liveEdge, keepMounted } = useChainOfThoughtContext()
  const { isOpen } = useAgentDisclosure()
  const [isExpanded, setExpanded] = React.useState(false)
  const hasMounted = useHasMounted()
  const { entering } = useSurfaceAnimation("move", { scale: 1 })
  const isFolded = isFoldable && !isOpen
  const { hidden } = getChainWindow({
    total: lines.length,
    liveEdge,
    isRunning: isLive,
    isExpanded,
  })
  return (
    <>
      {hidden > 0 && !isFolded ? (
        <ChainEarlierButton hidden={hidden} onPress={() => setExpanded(true)} />
      ) : null}
      {(hidden > 0 ? lines.slice(hidden) : lines).map((line, index) => {
        const isKept = line.type === "step" && line.isKept
        const isHidden = isFolded && !isKept
        if (isHidden && !keepMounted) return null
        return (
          <Animated.View
            key={line.id}
            // Only what the run just added fades in.
            entering={isLive && hasMounted ? entering : undefined}
            data-slot="chain-of-thought-line"
            data-kind={line.type === "step" ? line.step.type : line.type}
            data-kept={isKept}
            className={cn(
              "cn-chain-of-thought-line min-w-0",
              isHidden && "hidden"
            )}
          >
            <ChainLeadContext value={isLead && index === 0}>
              <ChainLineView line={line} />
            </ChainLeadContext>
          </Animated.View>
        )
      })}
    </>
  )
}

/** "3 earlier": what a live edge keeps back. */
function ChainEarlierButton({
  hidden,
  onPress,
}: {
  hidden: number
  onPress: () => void
}) {
  return (
    <Pressable
      role="button"
      data-slot="chain-of-thought-earlier"
      accessibilityLabel={`${hidden} earlier ${hidden === 1 ? "step" : "steps"}`}
      className="cn-agent-line cn-chain-of-thought-earlier flex-row items-center"
      onPress={onPress}
    >
      <Text className="cn-agent-line-text tabular-nums">{hidden} earlier</Text>
    </Pressable>
  )
}

/** "Thinking", pulsing, while nothing else runs. */
function ChainThinking() {
  const { isWhole } = useLiveText(false)
  const pulseStyle = usePulse(!isWhole)
  return (
    <View
      data-slot="chain-of-thought-now"
      className="cn-agent-line flex-row items-center"
    >
      <Animated.View style={pulseStyle}>
        <Text className="cn-agent-line-text">Thinking</Text>
      </Animated.View>
    </View>
  )
}

/**
 * What holds the row under the last line: what the run is doing between two
 * pieces of work, the request it waits on, or why it ended.
 */
function ChainEnd() {
  const { body, isLive } = useChainOfThoughtContext()
  const { onApprove, onDeny, onRetry, onEdit } = React.use(ChainStepContext)
  const { tail, request, requestSlot, failure, isRefused } = body
  const pending =
    tail === "question" || tail === "approval"
      ? !requestSlot && !request
      : false
  return (
    <>
      {tail === "thinking" ? (
        <ChainThinking />
      ) : pending ? (
        <View
          data-slot="chain-of-thought-now"
          data-waiting
          className="cn-agent-line flex-row items-center"
        >
          <Text className="cn-agent-line-text cn-chain-of-thought-waiting">
            {tail === "question"
              ? "Waiting for your answer"
              : "Waiting for your approval"}
          </Text>
        </View>
      ) : null}
      {requestSlot ??
        (request ? (
          <ToolCallApproval
            data-step={request.id}
            className="cn-chain-of-thought-request"
            onApprove={onApprove ? () => onApprove(request) : undefined}
            onDeny={onDeny ? () => onDeny(request) : undefined}
          >
            <ChainRequestText step={request} />
          </ToolCallApproval>
        ) : null)}
      {failure ? (
        <ChainFailureCard onRetry={onRetry && !isLive ? onRetry : undefined}>
          {failure}
        </ChainFailureCard>
      ) : null}
      {isRefused ? (
        <Text
          data-slot="chain-of-thought-refusal"
          className="cn-chain-of-thought-refusal"
        >
          The model declined to continue.{" "}
          {onEdit ? (
            <Text
              role="link"
              suppressHighlighting
              className="cn-chain-of-thought-link"
              onPress={onEdit}
            >
              Edit your message
            </Text>
          ) : null}
        </Text>
      ) : null}
    </>
  )
}

const REQUEST_QUESTIONS: Partial<Record<ChainToolStep["kind"], string>> = {
  terminal: "Run this command?",
  edit: "Make this change?",
  request: "Send this request?",
  mcp: "Allow this tool?",
}

function ChainRequestText({ step }: { step: ChainToolStep }) {
  const { target } = getToolStepPhrase(step)
  return (
    <>
      <Text className={requestTitleVariants()}>
        {REQUEST_QUESTIONS[step.kind] ?? "Allow this call?"}
      </Text>
      {target ? (
        <Text className="cn-chain-of-thought-request-target">{target}</Text>
      ) : null}
    </>
  )
}

/** Why the run ended, and one way on. */
function ChainFailureCard({
  onRetry,
  children,
}: {
  onRetry?: () => void
  children: React.ReactNode
}) {
  const iconSize = useIconSize()
  return (
    <View
      role="alert"
      accessibilityLiveRegion="polite"
      data-slot="chain-of-thought-failure"
      className="cn-chain-of-thought-failure flex-row items-center"
    >
      <View aria-hidden className="shrink-0">
        <TextStyle className="cn-chain-of-thought-failure-icon">
          <CircleXIcon size={iconSize} />
        </TextStyle>
      </View>
      <Text className="cn-chain-of-thought-failure-text min-w-0 flex-1">
        {children}
      </Text>
      {onRetry ? (
        <Button
          data-slot="chain-of-thought-retry"
          variant="secondary"
          size="sm"
          className="shrink-0"
          onPress={() => onRetry()}
        >
          Try again
        </Button>
      ) : null}
    </View>
  )
}

/**
 * What the turn's line folds, for a chain composed by hand: its children, or
 * the run's lines when it has none.
 */
function ChainOfThoughtContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { body, isLive, liveEdge, keepMounted } = useChainOfThoughtContext()
  const { isOpen } = useAgentDisclosure()
  const [isExpanded, setExpanded] = React.useState(false)
  if (children === undefined || children === null) {
    return (
      <ChainFold className={className} {...props}>
        <ChainLines lines={body.lines} isFoldable />
        <ChainEnd />
      </ChainFold>
    )
  }
  const items = React.Children.toArray(children)
  const { hidden } = getChainWindow({
    total: items.length,
    liveEdge,
    isRunning: isLive,
    isExpanded,
  })
  return (
    <AgentDisclosurePanel className="cn-agent-line-panel">
      <View
        data-slot="chain-of-thought-content"
        className={cn("cn-chain-of-thought-content", className)}
        {...props}
      >
        {isOpen || keepMounted ? (
          <>
            {hidden > 0 ? (
              <ChainEarlierButton
                hidden={hidden}
                onPress={() => setExpanded(true)}
              />
            ) : null}
            {hidden > 0 ? items.slice(hidden) : items}
          </>
        ) : null}
      </View>
    </AgentDisclosurePanel>
  )
}

// ── Steps ───────────────────────────────────────────────────────────────────

type ChainOfThoughtStepsProps = React.ComponentProps<typeof View> & {
  steps: readonly ChainStep[]
  /** The same list the chain got, when no ChatComponents is around both. */
  components?: readonly ChatComponentItem[]
  /** The same views the chain got. */
  tools?: ChainToolViews
}

/**
 * Steps as components, outside a chain's fold: a pinned plan and media under
 * the chain. Inside a chain, its content renders the steps itself.
 */
function ChainOfThoughtSteps({
  steps,
  components,
  tools,
  className,
  ...props
}: ChainOfThoughtStepsProps) {
  const views = React.useMemo(() => ({ tools }), [tools])
  if (steps.length === 0) return null
  if (tools) {
    return (
      <ChainViewContext value={views}>
        <ChainOfThoughtSteps
          steps={steps}
          components={components}
          className={className}
          {...props}
        />
      </ChainViewContext>
    )
  }
  if (components) {
    return (
      <ChatComponents components={components}>
        <ChainOfThoughtSteps steps={steps} className={className} {...props} />
      </ChatComponents>
    )
  }
  return (
    <ChainStepPlaceContext value="pinned">
      <View
        data-slot="chain-of-thought-steps"
        className={cn("cn-chain-of-thought-steps", className)}
        {...props}
      >
        {steps.map((step) => (
          <ChainStepView key={step.id} step={step} />
        ))}
      </View>
    </ChainStepPlaceContext>
  )
}

/** Where a step draws: among the work, in a list under a line, or outside. */
type ChainStepPlace = "rail" | "list" | "pinned"

const ChainStepPlaceContext = React.createContext<ChainStepPlace>("rail")

/** Whether two lines say the same, so a delta elsewhere skips this one. */
function isSameLine(
  { line: before }: { line: ChainLine },
  { line: after }: { line: ChainLine }
) {
  if (before === after) return true
  if (before.type === "step" || after.type === "step") {
    return (
      before.type === "step" &&
      after.type === "step" &&
      before.step === after.step &&
      before.isKept === after.isKept
    )
  }
  return (
    before.type === after.type &&
    before.id === after.id &&
    before.isLive === after.isLive &&
    before.steps.length === after.steps.length &&
    before.steps.every((step, index) => step === after.steps[index])
  )
}

const ChainLineView = React.memo(function ChainLineView({
  line,
}: {
  line: ChainLine
}) {
  if (line.type === "step") {
    const view = <ChainStepView step={line.step} />
    return line.isKept && line.step.type !== "message" ? (
      <ChainStepPlaceContext value="pinned">
        <ChainKeptStep step={line.step}>{view}</ChainKeptStep>
      </ChainStepPlaceContext>
    ) : (
      view
    )
  }
  return <ChainGroupLine line={line} />
}, isSameLine)

/**
 * A component of the reply's own among the lines, with room on both sides.
 * One that shows itself as a line, such as data with nothing to draw it,
 * takes a line's space.
 */
function ChainKeptStep({
  step,
  children,
}: {
  step: ChainStep
  children: React.ReactNode
}) {
  const entry = useChatComponentEntry(step)
  const artifacts = useChatComponents()?.artifacts
  const version = artifacts && getArtifactView(artifacts, step.id)?.state
  const isLine = entry
    ? !entry.renderer ||
      version === "merged" ||
      version === "replaced" ||
      ((step.type === "tool" || step.type === "data") &&
        getChatComponentState(step, entry.definition as AnyChatComponent)
          .invalid)
    : step.type === "data"
  if (isLine) return children
  return <View className="cn-chain-of-thought-kept">{children}</View>
}

// A delta changes the step it lands in and its parents, and leaves every
// other step the same object, so the rest of the work skips the render.
const ChainStepView = React.memo(function ChainStepView({
  step,
}: {
  step: ChainStep
}) {
  const { renderStep } = React.use(ChainStepContext)
  const { tools } = React.use(ChainViewContext)
  const place = React.use(ChainStepPlaceContext)
  const entry = useChatComponentEntry(step)
  const view = getToolView(tools, step)
  // A matched call draws as the app's component; `render` draws it too.
  const render = entry
    ? (next: ChainStep) =>
        next === step ? (
          <ChatComponentStep
            step={step}
            where={place === "pinned" ? "pinned" : "rail"}
          />
        ) : (
          renderChainStep(next)
        )
    : view
      ? (next: ChainStep) =>
          next.type === "tool" ? (
            <ChainToolBoundary step={next}>
              <ChainToolViewStep step={next} view={view} />
            </ChainToolBoundary>
          ) : (
            renderChainStep(next)
          )
      : renderChainStep
  if (renderStep) return <>{renderStep(step, render)}</>
  return <>{render(step)}</>
})

/** A step as its component: what `renderStep` gets as `render`. */
function renderChainStep(step: ChainStep): React.ReactNode {
  switch (step.type) {
    case "reasoning":
      return <ChainReasoningStep step={step} />
    case "message":
      return <ChainOfThoughtMessage step={step} />
    case "tool":
      return <ChainToolStepView step={step} />
    case "sources":
      return <ChainSourcesStepView step={step} />
    case "plan":
      return <ChainPlanStepView step={step} />
    case "media":
      return <ChainMediaStepView step={step} />
    case "notice":
      return <ChainNoticeStepView step={step} />
    case "data":
      // An app's data renders through `renderStep` or a chat component.
      return null
  }
}

/**
 * Whether a line's body is open: the person's choice first, which outlives
 * the line, then what the line asks for.
 */
function useLineOpen(id: string, wantsOpen: boolean) {
  const { openSteps, onOpenByHand } = React.use(ChainStepContext)
  const [choice, setChoice] = React.useState(() => openSteps.current.get(id))
  const onOpenChange = React.useCallback(
    (next: boolean) => {
      openSteps.current.set(id, next)
      setChoice(next)
      onOpenByHand?.()
    },
    [id, openSteps, onOpenByHand]
  )
  return { open: choice ?? wantsOpen, onOpenChange }
}

/** A view that throws gives way to the plain call; the thread carries on. */
class ChainToolBoundary extends React.Component<
  { step: ChainToolStep; children: React.ReactNode },
  { hasFailed: boolean; step: ChainToolStep }
> {
  state = { hasFailed: false, step: this.props.step }
  static getDerivedStateFromError() {
    return { hasFailed: true }
  }
  static getDerivedStateFromProps(
    { step }: { step: ChainToolStep },
    state: { step: ChainToolStep }
  ) {
    // The next state of the call tries the view again.
    return step === state.step ? null : { hasFailed: false, step }
  }
  render() {
    return this.state.hasFailed ? (
      <ChainToolStepView step={this.props.step} />
    ) : (
      this.props.children
    )
  }
}

/** A tool as the app draws it: its line and view, or the view alone. */
function ChainToolViewStep({
  step,
  view: { view: View, phrase },
}: {
  step: ChainToolStep
  view: ChainToolView
}) {
  const place = React.use(ChainStepPlaceContext)
  const { onRetry, endingStep } = React.use(ChainStepContext)
  const Link = React.use(ChainViewContext).markdownComponents?.a
  const { open, onOpenChange } = useLineOpen(step.id, endingStep === step.id)
  if (place === "pinned") return <View step={step} />
  const words = phrase?.(step)
  const parts = typeof words === "string" ? [words] : words
  const links = (parts ?? []).flatMap((part) =>
    typeof part !== "string" && part.href
      ? [{ name: part.href, label: `Open ${part.text}` }]
      : []
  )
  const text = parts
    ?.map((part) => (typeof part === "string" ? part : part.text))
    .join("")
  const isLive = step.status === "running" || step.status === "pending"
  const result = getToolStepResult(step)
  return (
    <ToolCall
      data-step={step.id}
      status={step.status}
      kind={step.kind}
      server={step.server}
      onRetry={
        onRetry && step.status === "error" ? () => onRetry(step) : undefined
      }
      open={open}
      onOpenChange={onOpenChange}
    >
      {/* A screen reader reads the line as one button, so its links are
          actions on it. */}
      <ToolCallHeader
        accessibilityLabel={links.length > 0 ? text : undefined}
        accessibilityActions={links.length > 0 ? links : undefined}
        onAccessibilityAction={(event) => {
          void Linking.openURL(event.nativeEvent.actionName)
        }}
      >
        {place === "list" ? <ToolCallIcon persistent /> : null}
        <ToolCallTitle>
          {parts ? (
            parts.map((part, index) =>
              typeof part === "string" || !part.href ? (
                <React.Fragment key={index}>
                  {typeof part === "string" ? part : part.text}
                </React.Fragment>
              ) : Link ? (
                <Link key={index} href={part.href}>
                  {part.text}
                </Link>
              ) : (
                <Text
                  key={index}
                  accessibilityRole="link"
                  className="cn-tool-call-link"
                  onPress={() => void Linking.openURL(part.href!)}
                >
                  {part.text}
                </Text>
              )
            )
          ) : (
            <ChainPhraseText step={step} />
          )}
        </ToolCallTitle>
        <ToolCallStatus result={isLive ? undefined : result} />
      </ToolCallHeader>
      <ToolCallContent>
        <View step={step} />
      </ToolCallContent>
    </ToolCall>
  )
}

/**
 * A sub-agent by name, with its face where the app gives one. An element, not
 * a component: Tool Call reads what kind of title it got.
 */
const getAgentTitle = (agent: Agent) => (
  <ToolCallTitle
    mark={
      <AgentMark agent={agent} className="cn-chain-of-thought-agent-mark" />
    }
  >
    {agent.name}
  </ToolCallTitle>
)

/** A step's words, its command or its answer set apart. */
function ChainPhraseText({ step }: { step: ChainToolStep }) {
  const { verb, target, isCode } = getToolStepPhrase(step)
  if (!target) return <>{verb}</>
  return (
    <>
      {verb}{" "}
      {isCode ? <Text className="cn-agent-line-code">{target}</Text> : target}
    </>
  )
}

/** The lines some edits added and removed. */
function ChainChangeCounts({ steps }: { steps: readonly ChainToolStep[] }) {
  const { added, removed } = React.useMemo(
    () => getChainChanges(steps),
    [steps]
  )
  if (added === 0 && removed === 0) return null
  return (
    <FileDiffStats
      added={added}
      removed={removed}
      showShare={false}
      className="cn-chain-of-thought-stats"
    />
  )
}

/**
 * Neighbours of a kind on one line: "Explored 2 files, 1 search", "Edited 3
 * files +61 −14", "2 agents working". It opens onto a row per step. One step
 * alone opens straight onto what it did, on the same element, so a second
 * step joining it changes only the words.
 */
function ChainGroupLine({
  line,
}: {
  line: Exclude<ChainLine, { type: "step" }>
}) {
  const { renderStep } = React.use(ChainStepContext)
  const { resolveAgent } = React.use(ChainViewContext)
  const steps: readonly ChainStep[] = line.steps
  // One call alone, with what a search found as its body.
  const single = getOnlyTool(steps)
  const sources = getLineSources(steps)
  const isList = !single && steps.length > 1
  const { open, onOpenChange } = useLineOpen(
    line.id,
    // Agents side by side each say what they're on, so their rows show.
    line.type === "agents" && isList
  )
  const [first] = line.steps
  if (!isList && first && (renderStep || first.type !== "tool")) {
    return <ChainStepView step={first} />
  }
  const tools = steps.filter(
    (step): step is ChainToolStep => step.type === "tool"
  )
  const failed = tools.filter((step) => step.status === "error").length
  const body = single ? (
    sources ? (
      steps.map((step) =>
        step.type === "sources" ? (
          <ChainSourceRows key={step.id} step={step} />
        ) : null
      )
    ) : (
      <ChainToolBody step={single} />
    )
  ) : (
    <ToolCallChildren>
      <ChainStepPlaceContext value="list">
        {line.steps.map((step) =>
          step.type === "sources" && tools.length > 0 ? (
            // The search it came from has a row of its own.
            <ChainSourceRows key={step.id} step={step} />
          ) : (
            <ChainStepView key={step.id} step={step} />
          )
        )}
      </ChainStepPlaceContext>
    </ToolCallChildren>
  )
  const agent =
    single && line.type === "agents" ? resolveAgent?.(single) : undefined
  const title = agent ? (
    getAgentTitle(agent)
  ) : single ? (
    <ChainPhraseText step={single} />
  ) : (
    getChainLineTitle(line)
  )
  return (
    <ToolCall
      data-slot={isList ? "tool-call-group" : "tool-call"}
      data-step={first?.id}
      status={line.isLive ? "running" : "success"}
      kind={
        line.type === "agents"
          ? "agent"
          : line.type === "edit"
            ? "edit"
            : (tools[0]?.kind ?? "web")
      }
      title={title}
      progress={
        single && line.isLive
          ? line.type === "agents"
            ? getAgentActivity(single)
            : getToolStepResult(single)
          : undefined
      }
      result={
        line.isLive ? undefined : failed > 0 ? (
          `${failed} failed`
        ) : line.type === "edit" ? (
          <ChainChangeCounts steps={tools} />
        ) : agent && single ? (
          getAgentTask(single)
        ) : (
          (sources ?? (single ? getToolStepResult(single) : undefined))
        )
      }
      startedAt={single?.startedAt}
      endedAt={single?.endedAt}
      tool={single && line.type !== "agents" ? single.name : undefined}
      server={single?.server}
      open={open}
      onOpenChange={onOpenChange}
    >
      {single && !sources && !hasToolBody(single) ? undefined : body}
    </ToolCall>
  )
}

function ChainReasoningStep({ step }: { step: ChainReasoningStep }) {
  const isStreaming = step.status === "running"
  const { open, onOpenChange } = useLineOpen(step.id, false)
  const text = step.summaries?.join("\n\n") ?? step.text ?? ""
  return (
    <Reasoning
      data-step={step.id}
      streaming={isStreaming}
      status={isStreaming ? undefined : step.status}
      startedAt={step.startedAt}
      endedAt={step.endedAt}
      visibility={step.visibility}
      open={open}
      onOpenChange={onOpenChange}
    >
      <ReasoningTrigger />
      <ReasoningContent>{text}</ReasoningContent>
    </Reasoning>
  )
}

type ChainOfThoughtMessageProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** The narration step; or pass the text as children. */
  step?: Pick<ChainMessageStep, "text" | "status">
  children?: string
}

/**
 * What the agent says between its steps, at the reply's own size: its words
 * lead and the work around them is quiet. In a sub-agent's list it's a note.
 */
function ChainOfThoughtMessage({
  step,
  className,
  children,
  ...props
}: ChainOfThoughtMessageProps) {
  const place = React.use(ChainStepPlaceContext)
  const { markdownComponents, mentions, isKnownMention } =
    React.use(ChainViewContext)
  const { isStill, isWhole } = useLiveText(useReducedMotion())
  const isLead = React.use(ChainLeadContext)
  const size = useMessageSize()
  const text = step?.text ?? children ?? ""
  // Words flow out at a steady pace rather than in the bursts they arrive in.
  const isRunning = step?.status === "running"
  const revealed = useStreamingText(text, isRunning, isStill)
  const isStreaming = isRunning || revealed.isRevealing
  if (!text) return null
  const isNote = place === "list"
  return (
    <View
      data-slot="chain-of-thought-message"
      data-note={isNote}
      data-lead={isLead}
      className={cn("cn-chain-of-thought-message", className)}
      {...props}
    >
      <Markdown
        size={isNote ? "sm" : size}
        components={markdownComponents}
        mentions={mentions}
        isKnownMention={isKnownMention}
        className={isNote ? noteVariants() : undefined}
        streaming={isStreaming && isWhole ? "whole" : isStreaming}
      >
        {revealed.text}
      </Markdown>
    </View>
  )
}

const stringify = (value: unknown) =>
  typeof value === "string" ? value : JSON.stringify(value, null, 2)

/** Arguments the line doesn't already say. */
const hasArguments = (step: ChainToolStep) =>
  step.input !== undefined &&
  (step.kind === "mcp" || step.kind === "custom" || step.kind === "request")

/** A result drawn by its parts; a sub-agent's reply is prose. */
const getResult = (step: ChainToolStep) =>
  step.kind === "agent" || step.kind === "terminal"
    ? undefined
    : getToolResult(step)

/** The output as text, for a result with no parts of its own. */
function getOutput(step: ChainToolStep) {
  if (step.output === undefined || getStepQuestions(step).length > 0) {
    return undefined
  }
  if (getResult(step)) return undefined
  const terminal =
    step.kind === "terminal" ? getTerminalText(step.output) : undefined
  return (terminal ?? stringify(step.output)) || undefined
}

/** Whether a tool's line has anything behind it, and so a chevron. */
function hasToolBody(step: ChainToolStep) {
  return (
    step.kind === "terminal" ||
    getShownDiffs(step).length > 0 ||
    hasArguments(step) ||
    Boolean(step.steps?.length) ||
    getResult(step) !== undefined ||
    getOutput(step) !== undefined ||
    Boolean(step.error)
  )
}

/** One file's change, with no card around it: the line above is its header. */
function ChainDiffView({
  diff,
  showPath,
  isWhole = false,
}: {
  diff: ChainDiff
  showPath: boolean
  /** As tall as its lines, in something that scrolls. */
  isWhole?: boolean
}) {
  const lines = getChainDiffLines(diff)
  if (!lines?.length && !showPath) return null
  const { name } = splitFilePath(diff.path)
  return (
    <View className="cn-chain-of-thought-diff min-w-0">
      {showPath ? <FileDiffPath path={diff.path} /> : null}
      {lines?.length ? (
        <FileDiffContent
          lines={lines}
          language={getLanguageFromFilename(diff.path) ?? undefined}
          accessibilityLabel={`Changes to ${name}`}
          className={cn(
            "cn-chain-of-thought-diff-content",
            isWhole && "max-h-none"
          )}
        />
      ) : null}
    </View>
  )
}

/**
 * Every change a call makes, whole and each under its file's path: what an
 * approval asks about. Nothing when the call names files without their change.
 */
function ChainOfThoughtDiffs({
  step,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  step: ChainToolStep
}) {
  const diffs = getShownDiffs(step)
  if (diffs.length === 0) return null
  return (
    <View
      data-slot="chain-of-thought-diffs"
      className={cn("cn-chain-of-thought-diffs min-w-0", className)}
      {...props}
    >
      {diffs.map((diff, index) => (
        <ChainDiffView
          key={`${diff.path}-${index}`}
          diff={diff}
          showPath
          isWhole
        />
      ))}
    </View>
  )
}

/** What a tool's line opens onto. */
function ChainToolBody({ step }: { step: ChainToolStep }) {
  const isLive = step.status === "running" || step.status === "pending"
  const diffs = getShownDiffs(step)
  const output = getOutput(step)
  const parts = getResult(step)
  const command =
    step.kind === "terminal"
      ? typeof step.input === "object" &&
        step.input !== null &&
        "command" in step.input
        ? String(step.input.command)
        : getToolStepPhrase(step).target
      : undefined
  const printed = [command ? `$ ${command}` : undefined, output]
    .filter(Boolean)
    .join("\n")
  return (
    <>
      {hasArguments(step) ? (
        <ToolCallArguments args={step.input} label={null} />
      ) : null}
      {diffs.map((diff, index) => (
        <ChainDiffView
          key={`${diff.path}-${index}`}
          diff={diff}
          showPath={diffs.length > 1}
        />
      ))}
      {step.steps && step.steps.length > 0 ? (
        <ChainNestedSteps steps={step.steps} />
      ) : null}
      {parts ? <ToolResult {...parts} /> : null}
      {step.kind === "terminal" ? (
        printed ? (
          <ToolCallOutput output={printed} streaming={isLive} />
        ) : null
      ) : output && !(step.kind === "agent" && step.steps?.length) ? (
        <ToolCallText streaming={isLive}>
          {step.kind === "agent" ? (
            <Markdown size="sm">{output}</Markdown>
          ) : (
            output
          )}
        </ToolCallText>
      ) : null}
      {step.error && step.error !== output ? (
        <ToolCallText>
          <Text className="cn-chain-of-thought-error">{step.error}</Text>
        </ToolCallText>
      ) : null}
    </>
  )
}

/** A sub-agent's own work, as the same lines, in a list. */
function ChainNestedSteps({ steps }: { steps: readonly ChainStep[] }) {
  const lines = React.useMemo(
    () => getChainLines(steps.map((step) => ({ step, isKept: false }))),
    [steps]
  )
  return (
    <ToolCallChildren>
      <ChainStepPlaceContext value="list">
        {lines.map((line) => (
          <ChainLineView key={line.id} line={line} />
        ))}
      </ChainStepPlaceContext>
    </ToolCallChildren>
  )
}

function ChainToolStepView({ step }: { step: ChainToolStep }) {
  const { onRetry, endingStep } = React.use(ChainStepContext)
  const { resolveAgent } = React.use(ChainViewContext)
  const place = React.use(ChainStepPlaceContext)
  const iconSize = useIconSize()
  const isLive = step.status === "running" || step.status === "pending"
  // A failure the agent went on from stays one line: it already knows. The
  // one the reply ends on is for the person, so its output shows.
  const { open, onOpenChange } = useLineOpen(step.id, endingStep === step.id)
  const isList = place === "list"
  const [edited] = step.kind === "edit" ? getShownDiffs(step) : []
  const isFileRow = isList && edited !== undefined && step.diffs?.length === 1
  const isAgentRow = isList && step.kind === "agent"
  const { name } = splitFilePath(edited?.path ?? "")
  const result = getToolStepResult(step)
  const agent = step.kind === "agent" ? resolveAgent?.(step) : undefined
  const activity = isAgentRow || agent ? getAgentActivity(step) : undefined
  return (
    <ToolCall
      data-step={step.id}
      status={step.status}
      title={
        isFileRow ? (
          name
        ) : agent && step.approval !== "requested" ? (
          isList ? (
            agent.name
          ) : (
            getAgentTitle(agent)
          )
        ) : isAgentRow ? (
          getAgentName(step)
        ) : (
          <ChainPhraseText step={step} />
        )
      }
      kind={step.kind}
      icon={
        isFileRow ? (
          <FileTypeIcon name={name} kind="file" size={iconSize} />
        ) : agent?.face || agent?.avatar ? (
          <AgentMark agent={agent} className="size-full" />
        ) : undefined
      }
      tool={
        step.kind === "agent" || getStepQuestions(step).length > 0
          ? undefined
          : step.name
      }
      server={step.server}
      progress={isLive ? (activity ?? result) : undefined}
      result={
        isLive || step.approval === "requested" ? undefined : step.kind ===
            "edit" && step.status === "success" ? (
          <ChainChangeCounts steps={[step]} />
        ) : (isAgentRow || agent) && step.status === "success" ? (
          getAgentTask(step)
        ) : (
          result
        )
      }
      startedAt={step.startedAt}
      endedAt={step.endedAt}
      onRetry={
        onRetry && step.status === "error" ? () => onRetry(step) : undefined
      }
      open={open}
      onOpenChange={onOpenChange}
    >
      {/* A call with nothing to show has no body, so no chevron. */}
      {hasToolBody(step) && step.approval !== "denied" ? (
        <ChainToolBody step={step} />
      ) : undefined}
    </ToolCall>
  )
}

/** A plan where it was made: one line that opens onto its tasks. */
function ChainPlanStepView({ step }: { step: ChainPlanStep }) {
  const place = React.use(ChainStepPlaceContext)
  const { open, onOpenChange } = useLineOpen(step.id, false)
  const count = step.entries?.length ?? 0
  if (count === 0) {
    return step.markdown ? (
      <ChainOfThoughtMessage
        step={{ text: step.markdown, status: step.status }}
      />
    ) : null
  }
  const list = (
    <TodoList
      variant="plain"
      items={step.entries!}
      startedAt={step.startedAt}
      endedAt={step.endedAt}
    />
  )
  if (place === "pinned") return list
  const done = step.entries!.filter(
    (entry) => entry.status === "completed"
  ).length
  return (
    <ToolCall
      data-slot="chain-of-thought-plan"
      data-step={step.id}
      status="success"
      kind="custom"
      title={`Planned ${count} ${count === 1 ? "step" : "steps"}`}
      result={`${done} of ${count} done`}
      open={open}
      onOpenChange={onOpenChange}
    >
      {list}
    </ToolCall>
  )
}

const getHost = (url: string) => {
  const match = /^[a-z]+:\/\/(?:www\.)?([^/?#]+)/i.exec(url)
  return match?.[1] ?? url
}

type ChainOfThoughtSourcesProps = React.ComponentProps<typeof View> & {
  /** What was searched for, as the line's words. */
  query?: string
}

/** A search among the work: one line that opens onto what it found. */
function ChainOfThoughtSources({
  query,
  children,
  ...props
}: ChainOfThoughtSourcesProps) {
  const count = React.Children.count(children)
  return (
    <ToolCall
      data-slot="chain-of-thought-sources"
      status="success"
      kind="web"
      title={query ? `Searched for “${query}”` : "Searched the web"}
      result={`${count} ${count === 1 ? "source" : "sources"}`}
      {...props}
    >
      <View role="list" className="cn-chain-of-thought-source-list">
        {children}
      </View>
    </ToolCall>
  )
}

type ChainOfThoughtSourceProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "children"
> & {
  source: CitationSource
}

/** A source as a row: its favicon, title and host, opening in the browser. */
function ChainOfThoughtSource({
  source,
  className,
  ...props
}: ChainOfThoughtSourceProps) {
  const host = source.url ? getHost(source.url) : undefined
  return (
    <Pressable
      data-slot="chain-of-thought-source"
      accessibilityRole="link"
      accessibilityLabel={`${source.title ?? host}, opens in the browser`}
      disabled={!source.url}
      className={cn(
        "cn-agent-line cn-chain-of-thought-source flex-row items-center",
        className
      )}
      onPress={() => {
        if (source.url) void Linking.openURL(source.url)
      }}
      {...props}
    >
      <CitationFavicon
        source={source}
        className="cn-chain-of-thought-source-icon shrink-0"
      />
      <Text numberOfLines={1} className="cn-agent-line-text shrink">
        {source.title ?? host}
      </Text>
      {host && source.title ? (
        <Text
          numberOfLines={1}
          className="cn-chain-of-thought-source-host shrink-0"
        >
          {host}
        </Text>
      ) : null}
    </Pressable>
  )
}

function ChainSourceRows({ step }: { step: ChainSourcesStep }) {
  return (
    <View
      role="list"
      data-step={step.id}
      className="cn-chain-of-thought-source-list"
    >
      {step.sources.map((source) => (
        <ChainOfThoughtSource key={source.id} source={source} />
      ))}
    </View>
  )
}

function ChainSourcesStepView({ step }: { step: ChainSourcesStep }) {
  const { open, onOpenChange } = useLineOpen(step.id, false)
  return (
    <ToolCall
      data-slot="chain-of-thought-sources"
      data-step={step.id}
      status="success"
      kind="web"
      title={step.query ? `Searched for “${step.query}”` : "Searched the web"}
      result={`${step.sources.length} ${step.sources.length === 1 ? "source" : "sources"}`}
      open={open}
      onOpenChange={onOpenChange}
    >
      <ChainSourceRows step={step} />
    </ToolCall>
  )
}

type ChainOfThoughtImageProps = React.ComponentProps<typeof View> & {
  src: string
  alt?: string
  caption?: React.ReactNode
}

/** An image the agent made or found, opening its URL. */
function ChainOfThoughtImage({
  src,
  alt = "",
  caption,
  className,
  ...props
}: ChainOfThoughtImageProps) {
  return (
    <View
      data-slot="chain-of-thought-image"
      className={cn("cn-chain-of-thought-image", className)}
      {...props}
    >
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={alt ? `${alt}, opens in the browser` : "Image"}
        className="cn-chain-of-thought-image-link"
        onPress={() => void Linking.openURL(src)}
      >
        <Image
          source={{ uri: src }}
          accessibilityIgnoresInvertColors
          className="cn-chain-of-thought-image-media"
          resizeMode="cover"
        />
      </Pressable>
      {caption ? (
        <Text className="cn-chain-of-thought-image-caption">{caption}</Text>
      ) : null}
    </View>
  )
}

function ChainMediaStepView({ step }: { step: ChainMediaStep }) {
  if (!step.mediaType.startsWith("image/")) {
    return (
      <Pressable
        data-slot="chain-of-thought-attachment"
        accessibilityRole="link"
        accessibilityHint="Opens in the browser"
        className="cn-agent-line flex-row items-center"
        onPress={() => void Linking.openURL(step.url)}
      >
        <Text numberOfLines={1} className="cn-agent-line-text shrink">
          {step.caption ?? "Attachment"}
        </Text>
      </Pressable>
    )
  }
  return (
    <ChainOfThoughtImage
      src={step.url}
      alt={step.caption ?? ""}
      caption={step.caption}
    />
  )
}

type ChainOfThoughtNoticeProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  severity?: ChainNoticeSeverity
  /** Shows Try again. */
  onRetry?: () => void
  /** When an automatic retry fires: the line counts down to it. */
  retryAt?: number
  /** Still under way, such as compacting: the line pulses. */
  live?: boolean
  /** A few quiet words at the end: "2 of 10". */
  detail?: React.ReactNode
  children: React.ReactNode
}

/** A provider's notice, on one line: a retry, a limit, compaction. */
function ChainOfThoughtNotice({
  severity = "info",
  onRetry,
  retryAt,
  live = false,
  detail,
  className,
  children,
  ...props
}: ChainOfThoughtNoticeProps) {
  const now = useChainClock(retryAt !== undefined)
  const seconds =
    retryAt !== undefined
      ? Math.max(0, Math.ceil((retryAt - now) / 1000))
      : undefined
  const isCounting = seconds !== undefined && seconds > 0
  const { isWhole } = useLiveText(false)
  const pulseStyle = usePulse((live || isCounting) && !isWhole)
  return (
    <View
      data-slot="chain-of-thought-notice"
      data-severity={severity}
      className={cn(
        "cn-chain-of-thought-notice min-w-0 flex-row items-center",
        className
      )}
      {...props}
    >
      <View className="cn-agent-line cn-chain-of-thought-notice-line min-w-0 shrink flex-row items-center">
        <Animated.View className="min-w-0 shrink" style={pulseStyle}>
          <Text
            numberOfLines={2}
            data-severity={severity}
            className="cn-agent-line-text cn-chain-of-thought-notice-title"
          >
            {children}
          </Text>
        </Animated.View>
        {isCounting ? (
          <Text className="cn-chain-of-thought-countdown shrink-0">
            Trying again in {seconds}s
          </Text>
        ) : null}
        {detail ? (
          <Text className="cn-chain-of-thought-countdown shrink-0">
            {detail}
          </Text>
        ) : null}
      </View>
      {onRetry ? (
        <Button
          data-slot="chain-of-thought-retry"
          variant="ghost"
          size="xs"
          className="cn-chain-of-thought-retry"
          onPress={onRetry}
        >
          Try again
        </Button>
      ) : null}
    </View>
  )
}

function ChainNoticeStepView({ step }: { step: ChainNoticeStep }) {
  const { onRetry, isLive } = React.use(ChainStepContext)
  return (
    <ChainOfThoughtNotice
      data-step={step.id}
      severity={step.severity}
      retryAt={isLive ? step.retryAt : undefined}
      live={step.status === "running" && step.retryAt === undefined}
      detail={step.detail}
      onRetry={
        step.severity === "error" && onRetry && !isLive
          ? () => onRetry(step)
          : undefined
      }
    >
      {step.message}
    </ChainOfThoughtNotice>
  )
}

export {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtDiffs,
  ChainOfThoughtHeader,
  ChainOfThoughtImage,
  ChainOfThoughtMessage,
  ChainOfThoughtNotice,
  ChainOfThoughtSource,
  ChainOfThoughtSources,
  ChainOfThoughtSteps,
  isToolViewPinned,
  renderChainStep,
  useChainOfThought,
  useChainTiming,
  type ChainOfThoughtProps,
  type ChainRenderStep,
  type ChainToolPhrase,
  type ChainToolView,
  type ChainToolViews,
}
