"use client"

// Chain of Thought: one reply's work, as a Trace collapsible. Its header
// tells the story while the agent works ("Reading chat-input.tsx") and sums
// it up after ("Worked for 2m 14s · read 4 files, edited 1 file"); its rail
// holds every step: Reasoning lines, Tool Calls, File Diffs, plans, sources,
// narration, notices and the app's own components. It shows the live edge
// while the run works, folds when the answer starts, and stays open for an
// error. A person's open or close choice wins over every automatic one.
//
// With `run` (from an adapter or a thread controller) it reads everything
// from data, so the components inside never have to report in. Composed by
// hand, it reads its own status and times and takes its description.
import * as React from "react"
import { cn } from "cn"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/bases/__base__/lib/agent-status-model"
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
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { markChatQuestions } from "@/registry/bases/__base__/lib/chat-component-model"
import type { CitationSource } from "@/registry/bases/__base__/lib/citation-model"
import { useStreamingText } from "@/registry/bases/__base__/lib/markdown-stream"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import { resolveSpringTransition } from "@/registry/bases/__base__/lib/spring-model"
import {
  useAgentDisclosure,
  useAgentDuration,
} from "@/registry/bases/__base__/ui/agent-status"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import {
  type ChatComponentItem,
  ChatComponents,
  ChatComponentStep,
  useChatComponentEntry,
  useChatComponentPinning,
  useChatComponents,
} from "@/registry/bases/__base__/ui/chat-component"
import { CitationFavicon } from "@/registry/bases/__base__/ui/citation"
import { FileDiff } from "@/registry/bases/__base__/ui/file-diff"
import { Markdown } from "@/registry/bases/__base__/ui/markdown"
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/registry/bases/__base__/ui/reasoning"
import { TodoList } from "@/registry/bases/__base__/ui/todo-list"
import {
  ToolCall,
  ToolCallApproval,
  ToolCallChildren,
  ToolCallInput,
  ToolCallKindIcon,
  ToolCallOutput,
  ToolCallText,
} from "@/registry/bases/__base__/ui/tool-call"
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
} from "@/registry/bases/__base__/ui/trace"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// ── Clock ───────────────────────────────────────────────────────────────────
// A countdown needs the time each second; durations tick through Trace.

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
const getServerClockSnapshot = () => 0

/** The time, a second at a time while `isTicking`; 0 on the server. */
function useChainClock(isTicking: boolean) {
  return React.useSyncExternalStore(
    isTicking ? subscribeToClock : subscribeToNothing,
    getClockSnapshot,
    getServerClockSnapshot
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
  /** The mark: running, pending while it waits, then its outcome. */
  status: AgentStatus
  isLive: boolean
  startedAt?: number
  endedAt?: number
  /** The steps on the rail, with `run`. */
  work: readonly ChainStep[]
  liveEdge?: number
  keepMounted: boolean
  renderStep?: ChainRenderStep
  /** Open state each step was given by hand, kept while its body unmounts. */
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
  return React.useContext(ChainOfThoughtContext) ?? STEPS_FALLBACK
}

/**
 * What a step reads: nothing that changes with each delta, so a step whose
 * own data hasn't changed skips the render (with the memo on ChainStepView).
 * The actions call through to the latest props.
 */
type ChainStepContextValue = Pick<
  ChainOfThoughtContextValue,
  "isLive" | "renderStep" | "openSteps" | "onApprove" | "onDeny" | "onRetry"
>

const ChainStepContext =
  React.createContext<ChainStepContextValue>(STEPS_FALLBACK)

/** The chain's state, for parts an app adds. */
function useChainOfThought() {
  const context = React.useContext(ChainOfThoughtContext)
  if (!context) {
    throw new Error("useChainOfThought must be used within <ChainOfThought>")
  }
  const { run, status, isLive, startedAt, endedAt } = context
  return { run, status, isLive, startedAt, endedAt }
}

// ── Root ────────────────────────────────────────────────────────────────────

type ChainOfThoughtProps = Omit<React.ComponentProps<"div">, "onToggle"> &
  ChainActions & {
    /** The run, from an adapter or a thread controller. */
    run?: ChainRun
    /** Composed by hand: where the work stands. */
    status?: AgentStatus
    /** Composed by hand: when the work started and ended, for the header. */
    startedAt?: number
    endedAt?: number
    /** The answer has started: the chain folds. With `run`, read from it. */
    answering?: boolean
    open?: boolean
    /** Open while the work runs, folded once it has settled. */
    defaultOpen?: boolean
    onOpenChange?: (open: boolean) => void
    /** Folds when the answer starts or the run succeeds. */
    collapseOnComplete?: boolean
    /** While the run works, shows only this many newest steps. */
    liveEdge?: number
    /** Keeps the folded body in the DOM. */
    keepMounted?: boolean
    /** With `run`: whether narration sits on the rail or in the reply. */
    narration?: ChainNarration
    /** With `run`: steps the app shows under the chain instead. */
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
  const actions = React.useRef({ onApprove, onDeny, onRetry })
  React.useEffect(() => {
    actions.current = { onApprove, onDeny, onRetry }
  })
  const hasApprove = onApprove !== undefined
  const hasDeny = onDeny !== undefined
  const hasRetry = onRetry !== undefined
  const stepContext = React.useMemo<ChainStepContextValue>(
    () => ({
      isLive,
      renderStep,
      openSteps,
      onApprove: hasApprove
        ? (step) => actions.current.onApprove?.(step)
        : undefined,
      onDeny: hasDeny ? (step) => actions.current.onDeny?.(step) : undefined,
      onRetry: hasRetry ? (step) => actions.current.onRetry?.(step) : undefined,
    }),
    [isLive, renderStep, hasApprove, hasDeny, hasRetry]
  )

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

  // An empty run draws nothing; a run that only thought is that thought.
  if (run && !children) {
    if (isChainEmpty(run)) return null
    // Before the first step there's nothing to open: a bare line.
    if (run.steps.length === 0) {
      return (
        <ChainOfThoughtContext.Provider value={context}>
          <ChainStepContext.Provider value={stepContext}>
            <div
              data-slot="chain-of-thought"
              data-status={status}
              data-live={isLive ? "" : undefined}
              className={cn(
                "cn-chain-of-thought cn-chain-of-thought-bare flex items-center",
                className
              )}
              {...props}
            >
              <ChainBareLine />
              <ChainStopButton />
            </div>
          </ChainStepContext.Provider>
        </ChainOfThoughtContext.Provider>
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
        <ChainOfThoughtContext.Provider value={context}>
          <ChainStepContext.Provider value={stepContext}>
            <div
              data-slot="chain-of-thought"
              data-status={status}
              className={cn("cn-chain-of-thought", className)}
              {...props}
            >
              <ChainReasoningStep step={only} />
            </div>
          </ChainStepContext.Provider>
        </ChainOfThoughtContext.Provider>
      )
    }
  }

  // The answer starting folds the chain as its success would.
  const foldStatus: AgentStatus = answering && isLive ? "success" : status

  return (
    <ChainOfThoughtContext.Provider value={context}>
      <ChainStepContext.Provider value={stepContext}>
        <TraceCollapsible
          data-slot="chain-of-thought"
          data-live={isLive ? "" : undefined}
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
      </ChainStepContext.Provider>
    </ChainOfThoughtContext.Provider>
  )
}

// ── Header ──────────────────────────────────────────────────────────────────

const ChainIcon = () => (
  <IconPlaceholder
    lucide="SparklesIcon"
    tabler="IconSparkles"
    hugeicons="SparklesIcon"
    phosphor="SparkleIcon"
    remixicon="RiSparklingLine"
  />
)

type ChainOfThoughtHeaderProps = Omit<
  React.ComponentProps<"button">,
  "title"
> & {
  /** Replaces the title the run or the status writes. */
  title?: React.ReactNode
  /** Counts beside the title: "read 4 files". Written from `run` when unset. */
  description?: React.ReactNode
  /** Replaces the sparkle. */
  icon?: React.ReactNode
  /** Buttons after the row; Stop shows there while the run works. */
  actions?: React.ReactNode
}

type ChainHeaderLineProps = {
  title?: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
}

/**
 * The header's line: the story in words, its mark and its clock. A hook
 * returning the TraceLine itself, so a trigger holds the line directly.
 */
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
  let tone: ChainHeaderTone = "default"
  let mark: AgentStatus = status
  if (run) {
    const header = getChainHeader(
      headerSteps === run.steps ? run : { ...run, steps: headerSteps! },
      now || undefined
    )
    title = header.title
    description = header.counts ? (
      <ChainCounts counts={header.counts} label={header.description} />
    ) : (
      header.description
    )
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
      <TraceIcon>{icon ?? <ChainIcon />}</TraceIcon>
      <TraceTitle>{titleProp ?? title}</TraceTitle>
      {(descriptionProp ?? description) ? (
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

const sourcesIcon = (
  <IconPlaceholder
    lucide="LinkIcon"
    tabler="IconLink"
    hugeicons="LinkIcon"
    phosphor="LinkIcon"
    remixicon="RiLinksLine"
  />
)

const questionIcon = (
  <IconPlaceholder
    lucide="MessageCircleQuestionIcon"
    tabler="IconMessageQuestion"
    hugeicons="MessageQuestionIcon"
    phosphor="ChatCircleIcon"
    remixicon="RiQuestionLine"
  />
)

const failedIcon = (
  <IconPlaceholder
    lucide="CircleXIcon"
    tabler="IconCircleX"
    hugeicons="CancelCircleIcon"
    phosphor="XCircleIcon"
    remixicon="RiCloseCircleLine"
  />
)

/**
 * The counts as icons and numbers, in Tool Call's icons, so "read 4 files,
 * edited 1 file" reads at a glance. Screen readers get the words; pointers
 * get them on hover.
 */
function ChainCounts({
  counts,
  label,
}: {
  counts: readonly ChainCount[]
  label?: string
}) {
  return (
    <>
      <span
        aria-hidden
        data-slot="chain-of-thought-counts"
        className="cn-chain-of-thought-counts inline-flex items-center"
      >
        {counts.map((count) => (
          <span
            key={count.kind}
            data-slot="chain-of-thought-count"
            data-kind={count.kind}
            title={count.label}
            className="cn-chain-of-thought-count inline-flex items-center"
          >
            {count.kind === "sources" ? (
              sourcesIcon
            ) : count.kind === "question" ? (
              questionIcon
            ) : count.kind === "failed" ? (
              failedIcon
            ) : (
              <ToolCallKindIcon kind={count.kind} />
            )}
            {count.count}
          </span>
        ))}
      </span>
      <span className="sr-only">{label}</span>
    </>
  )
}

/** The line alone, before there is a rail to open. */
function ChainBareLine() {
  return useChainHeaderLine({})
}

/** Stop, while the run works and the app can stop it. */
function ChainStopButton() {
  const { isLive, onStop } = useChainOfThoughtContext()
  if (!onStop || !isLive) return null
  return (
    <button
      type="button"
      data-slot="chain-of-thought-stop"
      aria-label="Stop"
      className={cn(
        buttonVariants({ variant: "ghost", size: "icon-xs" }),
        "cn-chain-of-thought-stop"
      )}
      onClick={onStop}
    >
      <IconPlaceholder
        lucide="CircleStopIcon"
        tabler="IconPlayerStop"
        hugeicons="StopCircleIcon"
        phosphor="StopCircleIcon"
        remixicon="RiStopCircleLine"
      />
    </button>
  )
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

/** The lead spring as the page sets it; null when motion should stay still. */
function getRailTiming(element: Element) {
  if (isMotionReduced()) return null
  const style = getComputedStyle(element)
  return resolveSpringTransition(
    style.getPropertyValue("--motion-spring-lead-duration"),
    style.getPropertyValue("--motion-ease-lead-spring"),
    style.getPropertyValue("--motion-scale")
  )
}

/**
 * The rail glides rather than jumps while the run works. Its height eases
 * to each new height, so what sits below moves with it: a row arriving, a
 * line of narration landing, the "N earlier" row appearing. A row that
 * arrives fades and rises in, and rows the live window moves (one hides
 * behind "N earlier" as another arrives) slide from their old place. All on
 * the lead spring, so the speed switches retime it and Reduce Motion or
 * motion off keep it still; a settled chain, and the first paint, never
 * move. Rows are measured only when they change, never per streamed delta.
 */
function useRailMotion(
  ref: React.RefObject<HTMLElement | null>,
  isLive: boolean,
  rows: string
) {
  const places = React.useRef(new WeakMap<Element, number>())
  const target = React.useRef<number | undefined>(undefined)
  const glide = React.useRef<Animation | null>(null)
  const getBody = React.useCallback(
    () =>
      ref.current?.querySelector<HTMLElement>(
        "[data-slot=trace-collapsible-body]"
      ) ?? null,
    [ref]
  )

  // The rows: arrivals fade in, moved rows slide from where they were.
  React.useLayoutEffect(() => {
    const body = getBody()
    if (!body) return
    const timing = isLive ? getRailTiming(body) : null
    const origin = body.getBoundingClientRect().top
    for (const row of Array.from(body.children)) {
      const top = row.getBoundingClientRect().top - origin
      const before = places.current.get(row)
      places.current.set(row, top)
      if (!timing || target.current === undefined) continue
      if (before === undefined) {
        row.animate(
          [
            { opacity: 0, translate: "0 6px" },
            { opacity: 1, translate: "0 0" },
          ],
          timing
        )
      } else if (Math.abs(before - top) >= 1) {
        row.animate(
          [{ translate: `0 ${before - top}px` }, { translate: "0 0" }],
          timing
        )
      }
    }
  }, [getBody, isLive, rows])

  // The height: content height is the scroll height, which holds even while
  // a glide clips it. A glide toward the same height keeps running, so
  // streaming never restarts its curve.
  const glideTo = React.useCallback(() => {
    const body = getBody()
    if (!body) return
    const next = body.scrollHeight
    const previous = target.current
    target.current = next
    if (previous === undefined || Math.abs(next - previous) < 1) return
    const isGliding = glide.current?.playState === "running"
    const from = isGliding ? body.getBoundingClientRect().height : previous
    glide.current?.cancel()
    glide.current = null
    const timing = isLive ? getRailTiming(body) : null
    if (!timing) return
    glide.current = body.animate(
      [
        { height: `${from}px`, overflow: "clip" },
        { height: `${next}px`, overflow: "clip" },
      ],
      timing
    )
  }, [getBody, isLive])

  // After every render of the rail…
  React.useLayoutEffect(glideTo)

  // …and whenever a row changes size on its own: a step opening or folding,
  // narration streaming in, a diff arriving. Those render inside the row,
  // not the rail, so only an observer sees them. It reports before paint,
  // so the glide starts on the frame the row grew.
  React.useLayoutEffect(() => {
    const body = getBody()
    if (!body || !isLive || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => glideTo())
    for (const row of Array.from(body.children)) observer.observe(row)
    return () => observer.disconnect()
  }, [getBody, glideTo, isLive, rows])
}

/**
 * The rail. With `run` it renders the steps; composed by hand, its children.
 * Either way, while the run works it shows only the newest `liveEdge` of
 * them under an "N earlier steps" row.
 */
function ChainOfThoughtContent({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const { work, isLive, liveEdge, keepMounted } = useChainOfThoughtContext()
  const { isOpen } = useAgentDisclosure()
  const [isExpanded, setExpanded] = React.useState(false)
  // The live window outlasts the run until the fold closes: lifting it as
  // the run settles would stretch the rail to every earlier step just as
  // the fold starts closing over them. Opened again, the rail shows them all.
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
  const contentRef = React.useRef<HTMLDivElement>(null)
  // A folding rail is the panel's to move; gliding it too would fight the fold.
  useRailMotion(
    contentRef,
    isLive && isOpen,
    `${hidden}:${items.map((item) => (React.isValidElement(item) ? item.key : "")).join(",")}`
  )

  return (
    <TraceCollapsibleContent
      ref={contentRef}
      data-slot="chain-of-thought-content"
      keepMounted={keepMounted}
      className={cn("cn-chain-of-thought-content", className)}
      {...props}
    >
      {hidden > 0 ? (
        <button
          type="button"
          data-slot="chain-of-thought-earlier"
          className="cn-chain-of-thought-earlier flex items-center"
          onClick={() => setExpanded(true)}
        >
          <IconPlaceholder
            aria-hidden
            lucide="ChevronsDownIcon"
            tabler="IconChevronsDown"
            hugeicons="ArrowDownDoubleIcon"
            phosphor="CaretDoubleDownIcon"
            remixicon="RiArrowDownDoubleLine"
          />
          <span>
            {hidden} earlier
            <span className="sr-only">{hidden === 1 ? " step" : " steps"}</span>
          </span>
        </button>
      ) : null}
      {hidden > 0 ? items.slice(hidden) : items}
    </TraceCollapsibleContent>
  )
}

// ── Steps ───────────────────────────────────────────────────────────────────

type ChainOfThoughtStepsProps = React.ComponentProps<"div"> & {
  steps: readonly ChainStep[]
  /** The same list the chain got, when no ChatComponents is around both. */
  components?: readonly ChatComponentItem[]
}

/**
 * Steps as components, outside a chain's fold: the pinned plan and media
 * under the chain. Inside a chain, its content renders the steps itself.
 */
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
    <ChainStepPlaceContext.Provider value="pinned">
      <div
        data-slot="chain-of-thought-steps"
        className={cn("cn-chain-of-thought-steps flex flex-col", className)}
        {...props}
      >
        {steps.map((step) => (
          <ChainStepView key={step.id} step={step} />
        ))}
      </div>
    </ChainStepPlaceContext.Provider>
  )
}

/** Where a step draws: on the chain's rail, or pinned under the chain. */
const ChainStepPlaceContext = React.createContext<"rail" | "pinned">("rail")

// A delta changes the step it lands in and its parents, and leaves every
// other step the same object, so the rest of the rail skips the render.
const ChainStepView = React.memo(function ChainStepView({
  step,
}: {
  step: ChainStep
}) {
  const { renderStep } = React.useContext(ChainStepContext)
  const where = React.useContext(ChainStepPlaceContext)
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
      // An app's data renders through `renderStep` or a chat component.
      return null
  }
}

/** Whether a step starts open: by hand first, then while it works. */
function useStepOpen(id: string, isLive: boolean) {
  const { openSteps } = React.useContext(ChainStepContext)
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

/**
 * A tool step's body, open by itself only while it needs the person (an
 * approval, a question) or once it failed. Everything else stays one line
 * while it runs, so the rail never opens and folds back call after call. The
 * person's choice wins, and outlives the live window.
 */
function useToolStepOpen(id: string, wantsOpen: boolean) {
  const { openSteps } = React.useContext(ChainStepContext)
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

function ChainReasoningStep({ step }: { step: ChainReasoningStep }) {
  const isStreaming = step.status === "running"
  // The header carries the thinking's title while it streams, so the step
  // stays one line on the rail until the person opens it.
  const { defaultOpen, onOpenChange } = useStepOpen(step.id, false)
  const text = step.summaries?.join("\n\n") ?? step.text ?? ""
  return (
    <Reasoning
      data-step={step.id}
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
  React.ComponentProps<"div">,
  "children"
> & {
  /** The narration step; or pass the text as children. */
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
    <div
      data-slot="chain-of-thought-message"
      className={cn("cn-chain-of-thought-message", className)}
      {...props}
    >
      <Markdown
        size="sm"
        streaming={step?.status === "running" || revealed.isRevealing}
      >
        {revealed.text}
      </Markdown>
    </div>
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
  const { onApprove, onDeny, onRetry } = React.useContext(ChainStepContext)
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
    // The question comes last, after what the call would do.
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
      data-step={step.id}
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
      {/* A call with nothing to show has no body, so no chevron. */}
      {body.length > 0 ? body : undefined}
    </ToolCall>
  )
}

const getHost = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}

type ChainOfThoughtSourcesProps = React.ComponentProps<"div"> & {
  /** What was searched for, as the line's title. */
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
    <div
      data-slot="chain-of-thought-sources"
      className={cn("cn-chain-of-thought-sources flex flex-col", className)}
      {...props}
    >
      <TraceLine status="success">
        <TraceIcon>
          <IconPlaceholder
            lucide="GlobeIcon"
            tabler="IconWorld"
            hugeicons="Globe02Icon"
            phosphor="GlobeIcon"
            remixicon="RiGlobalLine"
          />
        </TraceIcon>
        <TraceTitle>
          {query ? `Searched for “${query}”` : "Searched the web"}
        </TraceTitle>
        <TraceDescription>
          {count} {count === 1 ? "source" : "sources"}
        </TraceDescription>
      </TraceLine>
      <ul className="cn-chain-of-thought-source-list flex flex-wrap">
        {children}
      </ul>
    </div>
  )
}

type ChainOfThoughtSourceProps = Omit<React.ComponentProps<"a">, "children"> & {
  source: CitationSource
}

/** A source as a favicon chip with its host, opening in a new tab. */
function ChainOfThoughtSource({
  source,
  className,
  ...props
}: ChainOfThoughtSourceProps) {
  const label = source.url ? getHost(source.url) : source.title
  return (
    <li className="flex min-w-0">
      <a
        data-slot="chain-of-thought-source"
        href={source.url}
        target="_blank"
        rel="noreferrer"
        title={source.title}
        className={cn(
          "cn-chain-of-thought-source flex min-w-0 items-center",
          className
        )}
        {...props}
      >
        <CitationFavicon
          source={source}
          className="cn-chain-of-thought-source-icon"
        />
        <span className="truncate">{label}</span>
        <span className="sr-only">: {source.title} (opens in a new tab)</span>
      </a>
    </li>
  )
}

function ChainSourcesStepView({ step }: { step: ChainSourcesStep }) {
  return (
    <ChainOfThoughtSources query={step.query} data-step={step.id}>
      {step.sources.map((source) => (
        <ChainOfThoughtSource key={source.id} source={source} />
      ))}
    </ChainOfThoughtSources>
  )
}

type ChainOfThoughtImageProps = Omit<
  React.ComponentProps<"figure">,
  "children"
> & {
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
    <figure
      data-slot="chain-of-thought-image"
      className={cn("cn-chain-of-thought-image flex flex-col", className)}
      {...props}
    >
      <a
        href={src}
        target="_blank"
        rel="noreferrer"
        className="cn-chain-of-thought-image-link"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- any host, any size */}
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="cn-chain-of-thought-image-media"
        />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
      {caption ? (
        <figcaption className="cn-chain-of-thought-image-caption">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  )
}

function ChainMediaStepView({ step }: { step: ChainMediaStep }) {
  if (!step.mediaType.startsWith("image/")) {
    return (
      <TraceLine
        status="success"
        render={<a href={step.url} target="_blank" rel="noreferrer" />}
      >
        <TraceIcon>
          <IconPlaceholder
            lucide="ImageIcon"
            tabler="IconPhoto"
            hugeicons="ImageIcon"
            phosphor="ImageIcon"
            remixicon="RiImageLine"
          />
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
  React.ComponentProps<"span">,
  "children"
> & {
  severity?: ChainNoticeSeverity
  /** Shows Retry. */
  onRetry?: () => void
  /** When an automatic retry fires: the line counts down to it. */
  retryAt?: number
  /** Still under way, such as compacting: the line shimmers. */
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
    retryAt !== undefined && now > 0
      ? Math.max(0, Math.ceil((retryAt - now) / 1000))
      : undefined
  const isCounting = seconds !== undefined && seconds > 0
  return (
    <div
      data-slot="chain-of-thought-notice"
      data-severity={severity}
      className="cn-chain-of-thought-notice flex min-w-0 items-center"
    >
      <TraceLine
        status={live || isCounting ? "running" : NOTICE_STATUS[severity]}
        className={cn("cn-chain-of-thought-notice-line flex-1", className)}
        {...props}
      >
        <TraceIcon persistent={severity === "info" && !live && !isCounting}>
          {severity === "info" ? (
            <IconPlaceholder
              lucide="InfoIcon"
              tabler="IconInfoCircle"
              hugeicons="InformationCircleIcon"
              phosphor="InfoIcon"
              remixicon="RiInformationLine"
            />
          ) : (
            <IconPlaceholder
              lucide="TriangleAlertIcon"
              tabler="IconAlertTriangle"
              hugeicons="Alert02Icon"
              phosphor="WarningIcon"
              remixicon="RiErrorWarningLine"
            />
          )}
        </TraceIcon>
        <TraceTitle className="cn-chain-of-thought-notice-title">
          {children}
        </TraceTitle>
        {isCounting ? (
          <TraceDescription>Retrying in {seconds}s</TraceDescription>
        ) : null}
      </TraceLine>
      {onRetry ? (
        <button
          type="button"
          data-slot="chain-of-thought-retry"
          className={cn(
            buttonVariants({ variant: "outline", size: "xs" }),
            "cn-chain-of-thought-retry"
          )}
          onClick={onRetry}
        >
          <IconPlaceholder
            data-icon="inline-start"
            lucide="RotateCcwIcon"
            tabler="IconRotate"
            hugeicons="RotateLeft01Icon"
            phosphor="ArrowCounterClockwiseIcon"
            remixicon="RiArrowGoBackLine"
          />
          Retry
        </button>
      ) : null}
    </div>
  )
}

function ChainNoticeStepView({ step }: { step: ChainNoticeStep }) {
  const { onRetry, isLive } = React.useContext(ChainStepContext)
  return (
    <ChainOfThoughtNotice
      data-step={step.id}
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
