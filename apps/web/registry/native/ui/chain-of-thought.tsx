import * as React from "react"
import {
  ChevronsDownIcon,
  CircleStopIcon,
  CircleXIcon,
  GlobeIcon,
  ImageIcon,
  InfoIcon,
  LinkIcon,
  MessageCircleQuestionIcon,
  RotateCcwIcon,
  SparklesIcon,
  TriangleAlertIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Image, Linking, Pressable, View } from "react-native"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/fabricator/shared/lib/agent-status-model"
import {
  type ChainCount,
  type ChainHeaderTone,
  type ChainMediaStep,
  type ChainMessageStep,
  type ChainNarration,
  type ChainNoticeSeverity,
  type ChainNoticeStep,
  type ChainReasoningStep,
  type ChainRun,
  type ChainSourcesStep,
  type ChainStep,
  type ChainToolStep,
  getChainAgentStatus,
  getChainDiffLines,
  getChainHeader,
  getChainWindow,
  getChainWork,
  getOnlyReasoning,
  getToolStepTitle,
  isChainEmpty,
  isChainRunLive,
  splitChainTurn,
  withChainTiming,
} from "@/registry/fabricator/shared/lib/chain-of-thought-model"
import { markChatQuestions } from "@/registry/fabricator/shared/lib/chat-component-model"
import type { CitationSource } from "@/registry/fabricator/shared/lib/citation-model"
import { useStreamingText } from "@/registry/fabricator/shared/lib/markdown-stream"
import {
  useAgentDisclosure,
  useAgentDuration,
  useAuxiliaryIconSize,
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
import { FileDiff } from "@/registry/native/ui/file-diff"
import { Markdown } from "@/registry/native/ui/markdown"
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/registry/native/ui/reasoning"
import { Text, TextStyle } from "@/registry/native/ui/text"
import { TodoList } from "@/registry/native/ui/todo-list"
import {
  ToolCall,
  ToolCallApproval,
  ToolCallChildren,
  ToolCallInput,
  ToolCallKindIcon,
  ToolCallOutput,
  ToolCallText,
} from "@/registry/native/ui/tool-call"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceDuration,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/registry/native/ui/trace"

// Chain of Thought: one reply's work, as a Trace collapsible. Its header
// tells the story while the agent works and sums it up after; its rail holds
// every step through the components that draw it. It keeps the live edge in
// view, folds when the answer starts and stays open for an error. With `run`
// it reads everything from data; composed by hand, it reads its own status
// and times.

// ── Clock ───────────────────────────────────────────────────────────────────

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

type ChainActions = {
  /** Answers an approval on the rail. Leave out where the composer asks. */
  onApprove?: (step: ChainToolStep) => void
  onDeny?: (step: ChainToolStep) => void
  /** Retries a failed step, or the run from a failed notice. */
  onRetry?: (step?: ChainStep) => void
  /** Stops the run: a Stop button in the header while it works. */
  onStop?: () => void
}

type ChainOfThoughtContextValue = ChainActions & {
  run?: ChainRun
  status: AgentStatus
  isLive: boolean
  startedAt?: number
  endedAt?: number
  work: readonly ChainStep[]
  liveEdge?: number
  keepMounted: boolean
  renderStep?: ChainRenderStep
  openSteps: React.RefObject<Map<string, boolean>>
}

const ChainOfThoughtContext =
  React.createContext<ChainOfThoughtContextValue | null>(null)

const STEPS_FALLBACK: ChainOfThoughtContextValue = {
  status: "success",
  isLive: false,
  work: [],
  keepMounted: false,
  openSteps: { current: new Map() },
}

function useChainOfThoughtContext() {
  return React.use(ChainOfThoughtContext) ?? STEPS_FALLBACK
}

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
    run?: ChainRun
    status?: AgentStatus
    startedAt?: number
    endedAt?: number
    answering?: boolean
    open?: boolean
    defaultOpen?: boolean
    onOpenChange?: (open: boolean) => void
    collapseOnComplete?: boolean
    liveEdge?: number
    keepMounted?: boolean
    narration?: ChainNarration
    isPinned?: (step: ChainStep) => boolean
    renderStep?: ChainRenderStep
    /**
     * The app's components for matching calls: `[poster.render(PosterCard)]`.
     * A `step` component draws on the rail; a `pinned` one leaves a line
     * there and shows under the chain, through ChainOfThoughtSteps.
     */
    components?: readonly ChatComponentItem[]
  }

function ChainOfThought({
  isPinned: isPinnedProp,
  components,
  ...props
}: ChainOfThoughtProps) {
  const isPinned = useChatComponentPinning(isPinnedProp, components)
  const chain = <ChainOfThoughtRoot {...props} isPinned={isPinned} />
  return components ? (
    <ChatComponents components={components}>{chain}</ChatComponents>
  ) : (
    chain
  )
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
  collapseOnComplete = true,
  liveEdge = 3,
  keepMounted = false,
  narration,
  isPinned,
  renderStep,
  onApprove,
  onDeny,
  onRetry,
  onStop,
  className,
  children,
  ...props
}: Omit<ChainOfThoughtProps, "components">) {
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
  const openSteps = React.useRef(new Map<string, boolean>())
  const [initialOpen] = React.useState(() => defaultOpen ?? isLive)

  const context = React.useMemo<ChainOfThoughtContextValue>(
    () => ({
      run,
      status,
      isLive,
      startedAt: run?.startedAt ?? startedAtProp,
      endedAt: run?.endedAt ?? endedAtProp,
      work: turn?.work ?? [],
      liveEdge,
      keepMounted,
      renderStep,
      openSteps,
      onApprove,
      onDeny,
      onRetry,
      onStop,
    }),
    [
      run,
      status,
      isLive,
      startedAtProp,
      endedAtProp,
      turn,
      liveEdge,
      keepMounted,
      renderStep,
      onApprove,
      onDeny,
      onRetry,
      onStop,
    ]
  )

  if (run && !children) {
    if (isChainEmpty(run)) return null
    // Before the first step there's nothing to open: a bare line.
    if (run.steps.length === 0) {
      return (
        <ChainOfThoughtContext value={context}>
          <View
            data-slot="chain-of-thought"
            data-status={status}
            className={cn(
              "cn-chain-of-thought cn-chain-of-thought-bare flex-row items-center",
              className
            )}
            {...props}
          >
            <ChainBareLine />
            <ChainStopButton />
          </View>
        </ChainOfThoughtContext>
      )
    }
    // A reply that's only its text needs no chain once the text starts.
    if (getChainWork(run).length === 0) return null
    // A reply that only thinks is one Reasoning line, live or settled. Once
    // the thinking ends with no answer under way, other work is coming, so
    // the chain's header takes over.
    const reasoning = getOnlyReasoning(run)
    const only =
      reasoning &&
      (!isLive ||
        answering ||
        reasoning.status === "running" ||
        reasoning.status === "pending")
        ? reasoning
        : undefined
    if (only) {
      return (
        <ChainOfThoughtContext value={context}>
          <View
            data-slot="chain-of-thought"
            data-status={status}
            className={cn("cn-chain-of-thought", className)}
            {...props}
          >
            <ChainReasoningStep step={only} />
          </View>
        </ChainOfThoughtContext>
      )
    }
  }

  // The answer starting folds the chain as its success would.
  const foldStatus: AgentStatus = answering && isLive ? "success" : status

  return (
    <ChainOfThoughtContext value={context}>
      <TraceCollapsible
        data-slot="chain-of-thought"
        status={foldStatus}
        open={open}
        defaultOpen={initialOpen}
        onOpenChange={onOpenChange}
        collapseOnComplete={collapseOnComplete}
        className={cn("cn-chain-of-thought", className)}
        {...props}
      >
        {children ?? (
          <>
            <ChainOfThoughtHeader />
            <ChainOfThoughtContent />
          </>
        )}
      </TraceCollapsible>
    </ChainOfThoughtContext>
  )
}

// ── Header ──────────────────────────────────────────────────────────────────

type ChainHeaderLineProps = {
  title?: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
}

/**
 * The counts as icons and figures, in Tool Call's icons, so "read 4 files,
 * edited 1 file" reads at a glance. Screen readers get the words.
 */
function ChainCounts({
  counts,
  label,
  tone,
}: {
  counts: readonly ChainCount[]
  label?: string
  tone: ChainHeaderTone
}) {
  const size = useAuxiliaryIconSize(14)
  return (
    <View
      accessible
      accessibilityLabel={label}
      data-slot="chain-of-thought-counts"
      data-tone={tone}
      className="cn-chain-of-thought-counts flex-row items-center"
    >
      {counts.map((count) => (
        <View
          key={count.kind}
          data-slot="chain-of-thought-count"
          data-kind={count.kind}
          className="cn-chain-of-thought-count flex-row items-center"
        >
          <TextStyle
            data-tone={count.kind === "failed" ? "destructive" : tone}
            className="cn-chain-of-thought-count-text"
          >
            {count.kind === "sources" ? (
              <LinkIcon size={size} />
            ) : count.kind === "question" ? (
              <MessageCircleQuestionIcon size={size} />
            ) : count.kind === "failed" ? (
              <CircleXIcon size={size} />
            ) : (
              <ToolCallKindIcon kind={count.kind} size={size} />
            )}
            <Text className="cn-chain-of-thought-count-figure">
              {count.count}
            </Text>
          </TextStyle>
        </View>
      ))}
    </View>
  )
}

/** The header's line, returned as the TraceLine a trigger holds directly. */
function useChainHeaderLine({
  title: titleProp,
  description: descriptionProp,
  icon,
}: ChainHeaderLineProps) {
  const { run, status, isLive, startedAt, endedAt } = useChainOfThoughtContext()
  const hasCountdown = run?.steps.some(
    (step) => step.type === "notice" && step.retryAt !== undefined
  )
  const now = useChainClock(Boolean(hasCountdown) && isLive)
  const settled = useAgentDuration(isLive ? undefined : startedAt, endedAt)
  const components = useChatComponents()?.components
  const headerSteps = React.useMemo(
    () => run && markChatQuestions(run.steps, components),
    [run, components]
  )

  let title: React.ReactNode
  let description: React.ReactNode
  let counts: React.ReactNode
  let tone: ChainHeaderTone = "default"
  let mark: AgentStatus = status
  if (run) {
    const header = getChainHeader(
      headerSteps === run.steps ? run : { ...run, steps: headerSteps! },
      now
    )
    title = header.title
    if (header.counts) {
      counts = (
        <ChainCounts
          counts={header.counts}
          label={header.description}
          tone={header.tone}
        />
      )
    } else description = header.description
    tone = header.tone
    mark = header.status
  } else {
    title = isLive
      ? "Working"
      : status === "error"
        ? settled
          ? `Failed after ${settled}`
          : "Failed"
        : status === "cancelled"
          ? settled
            ? `Stopped after ${settled}`
            : "Stopped"
          : settled
            ? `Worked for ${settled}`
            : "Worked"
  }

  return (
    <TraceLine status={mark} className="cn-chain-of-thought-line">
      <TraceIcon>{icon ?? <SparklesIcon />}</TraceIcon>
      <TraceTitle className="cn-chain-of-thought-title">
        {titleProp ?? title}
      </TraceTitle>
      {descriptionProp === undefined && counts ? (
        counts
      ) : (descriptionProp ?? description) ? (
        <TraceDescription
          data-tone={tone}
          className="cn-chain-of-thought-description"
        >
          {descriptionProp ?? description}
        </TraceDescription>
      ) : null}
      {isLive && mark === "running" ? (
        <TraceDuration startedAt={startedAt} />
      ) : null}
    </TraceLine>
  )
}

function ChainBareLine() {
  return useChainHeaderLine({})
}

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
      <CircleStopIcon />
    </Button>
  )
}

type ChainOfThoughtHeaderProps = Omit<
  React.ComponentProps<typeof TraceCollapsibleTrigger>,
  "title"
> & {
  title?: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
  actions?: React.ReactNode
}

/** The line that tells the story and opens the rail. */
function ChainOfThoughtHeader({
  title,
  description,
  icon,
  actions,
  className,
  children,
  ...props
}: ChainOfThoughtHeaderProps) {
  const { isLive, onStop } = useChainOfThoughtContext()
  const hasStop = Boolean(onStop) && isLive
  const line = useChainHeaderLine({ title, description, icon })
  return (
    <TraceCollapsibleTrigger
      data-slot="chain-of-thought-header"
      actions={
        actions || hasStop ? (
          <>
            <ChainStopButton />
            {actions}
          </>
        ) : undefined
      }
      className={cn("cn-chain-of-thought-header", className)}
      {...props}
    >
      {children ?? line}
    </TraceCollapsibleTrigger>
  )
}

// ── Content ─────────────────────────────────────────────────────────────────

/** The rail, keeping the newest `liveEdge` steps in view while it works. */
function ChainOfThoughtContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { work, isLive, liveEdge, keepMounted } = useChainOfThoughtContext()
  const { isOpen } = useAgentDisclosure()
  const [isExpanded, setExpanded] = React.useState(false)
  const earlierIconSize = useAuxiliaryIconSize(12)
  // The live window outlasts the run until the fold closes, so the rail
  // doesn't stretch to every earlier step as it folds; opened again, it
  // shows them all. As on the website.
  const [isWindowed, setWindowed] = React.useState(isLive)
  const [wasOpen, setWasOpen] = React.useState(isOpen)
  if (isLive && !isWindowed) setWindowed(true)
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen && !isLive && isWindowed) setWindowed(false)
  }
  const items = children
    ? React.Children.toArray(children)
    : work.map((step) => <ChainStepView key={step.id} step={step} />)
  const { hidden } = getChainWindow({
    total: items.length,
    liveEdge,
    isRunning: isWindowed,
    isExpanded,
  })

  return (
    <TraceCollapsibleContent
      data-slot="chain-of-thought-content"
      keepMounted={keepMounted}
      className={cn("cn-chain-of-thought-content", className)}
      {...props}
    >
      {hidden > 0 ? (
        <Pressable
          data-slot="chain-of-thought-earlier"
          accessibilityRole="button"
          accessibilityLabel={`${hidden} earlier ${hidden === 1 ? "step" : "steps"}`}
          className="cn-chain-of-thought-earlier flex-row items-center"
          onPress={() => setExpanded(true)}
        >
          <View className="cn-chain-of-thought-earlier-icon items-center justify-center">
            <TextStyle className="cn-chain-of-thought-earlier-text">
              <ChevronsDownIcon size={earlierIconSize} />
            </TextStyle>
          </View>
          <Text className="cn-chain-of-thought-earlier-text">
            {hidden} earlier
          </Text>
          <View className="cn-chain-of-thought-earlier-rule flex-1" />
        </Pressable>
      ) : null}
      {hidden > 0 ? items.slice(hidden) : items}
    </TraceCollapsibleContent>
  )
}

// ── Steps ───────────────────────────────────────────────────────────────────

type ChainOfThoughtStepsProps = React.ComponentProps<typeof View> & {
  steps: readonly ChainStep[]
  /** The same list the chain got, when no ChatComponents is around both. */
  components?: readonly ChatComponentItem[]
}

/** Steps as components outside a chain's fold: the pinned plan and media. */
function ChainOfThoughtSteps({
  steps,
  components,
  className,
  ...props
}: ChainOfThoughtStepsProps) {
  if (steps.length === 0) return null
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

/** Where a step draws: on the rail, or pinned under the chain. */
const ChainStepPlaceContext = React.createContext<"rail" | "pinned">("rail")

function ChainStepView({ step }: { step: ChainStep }) {
  const { renderStep } = useChainOfThoughtContext()
  const where = React.use(ChainStepPlaceContext)
  const entry = useChatComponentEntry(step)
  // A matched call draws as the app's component; `render` draws it too.
  const render = entry
    ? (next: ChainStep) =>
        next === step ? (
          <ChatComponentStep step={step} where={where} />
        ) : (
          renderChainStep(next)
        )
    : renderChainStep
  if (renderStep) return <>{renderStep(step, render)}</>
  return <>{render(step)}</>
}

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
      return step.entries && step.entries.length > 0 ? (
        <TodoList
          items={step.entries}
          startedAt={step.startedAt}
          endedAt={step.endedAt}
          className="cn-chain-of-thought-plan"
        />
      ) : step.markdown ? (
        <ChainOfThoughtMessage
          step={{ text: step.markdown, status: step.status }}
        />
      ) : null
    case "media":
      return <ChainMediaStepView step={step} />
    case "notice":
      return <ChainNoticeStepView step={step} />
    case "data":
      return null
  }
}

/**
 * A tool step's body, open by itself only while it needs the person (an
 * approval, a question) or once it failed. Everything else stays one line
 * while it runs, so the rail never opens and folds back call after call. The
 * person's choice wins, and outlives the live window.
 */
function useToolStepOpen(id: string, wantsOpen: boolean) {
  const { openSteps } = useChainOfThoughtContext()
  const [open, setOpen] = React.useState(
    () => openSteps.current.get(id) ?? wantsOpen
  )
  const [wanted, setWanted] = React.useState(wantsOpen)
  if (wanted !== wantsOpen) {
    setWanted(wantsOpen)
    if (wantsOpen && !openSteps.current.has(id)) setOpen(true)
  }
  const onOpenChange = React.useCallback(
    (next: boolean) => {
      openSteps.current.set(id, next)
      setOpen(next)
    },
    [id, openSteps]
  )
  return { open, onOpenChange }
}

function useStepOpen(id: string, isLive: boolean) {
  const { openSteps } = useChainOfThoughtContext()
  const [defaultOpen] = React.useState(
    () => openSteps.current.get(id) ?? isLive
  )
  const onOpenChange = React.useCallback(
    (open: boolean) => {
      openSteps.current.set(id, open)
    },
    [id, openSteps]
  )
  return { defaultOpen, onOpenChange }
}

function ChainReasoningStep({ step }: { step: ChainReasoningStep }) {
  const isStreaming = step.status === "running"
  // The header carries the thinking's title while it streams, so the step
  // stays one line on the rail until the person opens it.
  const { defaultOpen, onOpenChange } = useStepOpen(step.id, false)
  const text = step.summaries?.join("\n\n") ?? step.text ?? ""
  return (
    <Reasoning
      streaming={isStreaming}
      status={isStreaming ? undefined : step.status}
      startedAt={step.startedAt}
      endedAt={step.endedAt}
      visibility={step.visibility}
      defaultOpen={defaultOpen}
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
  step?: Pick<ChainMessageStep, "text" | "status">
  children?: string
}

/** Narration on the rail: what the agent says between its steps. */
function ChainOfThoughtMessage({
  step,
  className,
  children,
  ...props
}: ChainOfThoughtMessageProps) {
  const text = step?.text ?? children ?? ""
  // Words flow out at a steady pace rather than in the bursts they arrive in.
  const revealed = useStreamingText(text, step?.status === "running")
  if (!text) return null
  return (
    <View
      data-slot="chain-of-thought-message"
      className={cn("cn-chain-of-thought-message", className)}
      {...props}
    >
      <Markdown
        size="sm"
        streaming={step?.status === "running" || revealed.isRevealing}
        className="cn-chain-of-thought-markdown"
      >
        {revealed.text}
      </Markdown>
    </View>
  )
}

const APPROVAL_QUESTIONS: Partial<Record<ChainToolStep["kind"], string>> = {
  terminal: "Run this command?",
  edit: "Make this change?",
  request: "Send this request?",
  mcp: "Allow this tool?",
}

const stringify = (value: unknown) =>
  typeof value === "string" ? value : JSON.stringify(value, null, 2)

function ChainToolStepView({ step }: { step: ChainToolStep }) {
  const { onApprove, onDeny, onRetry } = useChainOfThoughtContext()
  const isLive = step.status === "running" || step.status === "pending"
  const { open, onOpenChange } = useToolStepOpen(
    step.id,
    step.approval === "requested" ||
      (isLive && step.question !== undefined) ||
      step.status === "error"
  )
  const diffs = step.diffs?.filter(
    (diff) => diff.patch !== undefined || diff.newText !== undefined
  )
  const isRequest = step.approval === "requested"
  const output =
    step.output !== undefined && step.output !== ""
      ? stringify(step.output)
      : undefined
  const showInput =
    step.input !== undefined &&
    step.kind !== "terminal" &&
    step.kind !== "agent" &&
    !diffs?.length
  const body = [
    step.question ? (
      <ToolCallText key="question">{step.question.prompt}</ToolCallText>
    ) : null,
    step.kind === "agent" && step.steps && step.steps.length > 0 ? (
      <ToolCallChildren key="steps">
        <Trace className="cn-chain-of-thought-nested">
          {step.steps.map((child) => (
            <ChainStepView key={child.id} step={child} />
          ))}
        </Trace>
      </ToolCallChildren>
    ) : null,
    ...(diffs ?? []).map((diff) => (
      <FileDiff
        key={`diff-${diff.path}`}
        path={diff.path}
        lines={getChainDiffLines(diff)}
        status={
          step.status === "error"
            ? "error"
            : step.status === "running" || step.status === "pending"
              ? "streaming"
              : "complete"
        }
        change={
          diff.oldText === undefined && diff.patch === undefined
            ? "added"
            : "modified"
        }
      />
    )),
    showInput ? <ToolCallInput key="input" input={step.input} /> : null,
    output && !(step.kind === "agent" && step.steps?.length) ? (
      step.kind === "terminal" ? (
        <ToolCallOutput key="output" output={output} />
      ) : (
        <ToolCallText key="output" streaming={isLive}>
          {output}
        </ToolCallText>
      )
    ) : null,
    step.error && step.error !== output ? (
      <ToolCallText key="error" className="cn-chain-of-thought-error">
        {step.error}
      </ToolCallText>
    ) : null,
    // What the person told the agent when they denied the call.
    step.approval === "denied" && step.approvalReason ? (
      <ToolCallText key="reason" className="cn-chain-of-thought-reason">
        “{step.approvalReason}”
      </ToolCallText>
    ) : null,
    isRequest && (onApprove || onDeny) ? (
      <ToolCallApproval
        key="approval"
        onApprove={onApprove ? () => onApprove(step) : undefined}
        onDeny={onDeny ? () => onDeny(step) : undefined}
      >
        {APPROVAL_QUESTIONS[step.kind] ?? "Allow this call?"}
      </ToolCallApproval>
    ) : null,
  ].filter(Boolean)

  return (
    <ToolCall
      status={step.status}
      title={getToolStepTitle(step)}
      kind={step.kind}
      server={step.server}
      approval={step.approval}
      startedAt={step.startedAt}
      endedAt={step.endedAt}
      onRetry={
        onRetry && step.status === "error" ? () => onRetry(step) : undefined
      }
      open={open}
      onOpenChange={onOpenChange}
    >
      {body.length > 0 ? body : undefined}
    </ToolCall>
  )
}

const getHost = (url: string) => {
  const match = /^[a-z]+:\/\/(?:www\.)?([^/?#]+)/i.exec(url)
  return match?.[1] ?? url
}

type ChainOfThoughtSourcesProps = React.ComponentProps<typeof View> & {
  query?: string
}

/** A search on the rail: a line, then a chip per source. */
function ChainOfThoughtSources({
  query,
  className,
  children,
  ...props
}: ChainOfThoughtSourcesProps) {
  const count = React.Children.count(children)
  return (
    <View
      data-slot="chain-of-thought-sources"
      className={cn("cn-chain-of-thought-sources", className)}
      {...props}
    >
      <TraceLine status="success">
        <TraceIcon>
          <GlobeIcon />
        </TraceIcon>
        <TraceTitle>
          {query ? `Searched for “${query}”` : "Searched the web"}
        </TraceTitle>
        <TraceDescription>
          {count} {count === 1 ? "source" : "sources"}
        </TraceDescription>
      </TraceLine>
      <View className="cn-chain-of-thought-source-list flex-row flex-wrap">
        {children}
      </View>
    </View>
  )
}

type ChainOfThoughtSourceProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "children"
> & {
  source: CitationSource
}

/** A source as a favicon chip with its host, opening in the browser. */
function ChainOfThoughtSource({
  source,
  className,
  ...props
}: ChainOfThoughtSourceProps) {
  const label = source.url ? getHost(source.url) : source.title
  return (
    <Pressable
      data-slot="chain-of-thought-source"
      accessibilityRole="link"
      accessibilityLabel={`${source.title}, opens in the browser`}
      disabled={!source.url}
      className={cn(
        "cn-chain-of-thought-source flex-row items-center",
        className
      )}
      onPress={() => {
        if (source.url) void Linking.openURL(source.url)
      }}
      {...props}
    >
      <CitationFavicon
        source={source}
        className="cn-chain-of-thought-source-icon"
      />
      <Text numberOfLines={1} className="cn-chain-of-thought-source-text">
        {label}
      </Text>
    </Pressable>
  )
}

function ChainSourcesStepView({ step }: { step: ChainSourcesStep }) {
  return (
    <ChainOfThoughtSources query={step.query}>
      {step.sources.map((source) => (
        <ChainOfThoughtSource key={source.id} source={source} />
      ))}
    </ChainOfThoughtSources>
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
      <TraceLine
        status="success"
        render={
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(step.url)}
          />
        }
      >
        <TraceIcon>
          <ImageIcon />
        </TraceIcon>
        <TraceTitle>{step.caption ?? "Attachment"}</TraceTitle>
      </TraceLine>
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

const NOTICE_STATUS: Record<ChainNoticeSeverity, AgentStatus> = {
  info: "success",
  warning: "warning",
  error: "error",
}

type ChainOfThoughtNoticeProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  severity?: ChainNoticeSeverity
  onRetry?: () => void
  retryAt?: number
  live?: boolean
  children: React.ReactNode
}

/** A provider's notice on the rail: a retry, a limit, compaction, an error. */
function ChainOfThoughtNotice({
  severity = "info",
  onRetry,
  retryAt,
  live = false,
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
  return (
    <View
      data-slot="chain-of-thought-notice"
      data-severity={severity}
      className={cn(
        "cn-chain-of-thought-notice flex-row items-center",
        className
      )}
      {...props}
    >
      <TraceLine
        status={live || isCounting ? "running" : NOTICE_STATUS[severity]}
        className="cn-chain-of-thought-notice-line flex-1"
      >
        <TraceIcon persistent={severity === "info" && !live && !isCounting}>
          {severity === "info" ? <InfoIcon /> : <TriangleAlertIcon />}
        </TraceIcon>
        <TraceTitle
          data-severity={severity}
          className="cn-chain-of-thought-notice-title"
        >
          {children}
        </TraceTitle>
        {isCounting ? (
          <TraceDescription>Retrying in {seconds}s</TraceDescription>
        ) : null}
      </TraceLine>
      {onRetry ? (
        <Button
          data-slot="chain-of-thought-retry"
          variant="outline"
          size="xs"
          className="cn-chain-of-thought-retry"
          onPress={onRetry}
        >
          <RotateCcwIcon />
          Retry
        </Button>
      ) : null}
    </View>
  )
}

function ChainNoticeStepView({ step }: { step: ChainNoticeStep }) {
  const { onRetry, isLive } = useChainOfThoughtContext()
  return (
    <ChainOfThoughtNotice
      severity={step.severity}
      retryAt={isLive ? step.retryAt : undefined}
      live={step.status === "running" && step.retryAt === undefined}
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
  ChainOfThoughtHeader,
  ChainOfThoughtImage,
  ChainOfThoughtMessage,
  ChainOfThoughtNotice,
  ChainOfThoughtSource,
  ChainOfThoughtSources,
  ChainOfThoughtSteps,
  renderChainStep,
  useChainOfThought,
  useChainTiming,
  type ChainOfThoughtProps,
  type ChainRenderStep,
}
