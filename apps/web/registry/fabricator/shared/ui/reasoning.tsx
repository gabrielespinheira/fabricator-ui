"use client"

// Reasoning: one block of a model's thinking, as a Trace line with a body.
// While it streams the line reads "Thinking" (or the newest summary's title),
// shimmers and ticks, and the body streams the text through Markdown. Once it
// settles the line reads "Thought for 8s" and folds. Hidden thinking keeps
// its line and says so in one quiet sentence. A person's open or close choice
// wins over every automatic open and fold.
import * as React from "react"
import { cn } from "cn"

import type { AgentStatus } from "@/registry/bases/__base__/lib/agent-status-model"
import { useStreamingText } from "@/registry/bases/__base__/lib/markdown-stream"
import {
  getReasoningLabel,
  getReasoningSummaryTitle,
  hasReasoningBody,
  REASONING_HIDDEN_TEXT,
  type ReasoningVisibility,
} from "@/registry/bases/__base__/lib/reasoning-model"
import { useControllable } from "@/registry/bases/__base__/ui/agent-status"
import { Markdown } from "@/registry/bases/__base__/ui/markdown"
import {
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

type ReasoningContextValue = {
  status: AgentStatus
  streaming: boolean
  visibility: ReasoningVisibility
  label: string
  text?: string
  isCollapsible: boolean
  isOpen: boolean
  setOpen: (open: boolean) => void
  startedAt?: number
  endedAt?: number
}

const ReasoningContext = React.createContext<ReasoningContextValue | null>(null)
// ReasoningContent reports its text up, so the line can read the summary's
// title and know whether there is a body. Reading children's types instead
// would miss parts passed in from a Server Component, which arrive lazy.
const ReasoningTextContext = React.createContext<
  ((text: string | undefined) => void) | null
>(null)

/** Status, label and open state, for a custom trigger. */
function useReasoning() {
  const context = React.useContext(ReasoningContext)
  if (!context) throw new Error("Reasoning parts must be inside Reasoning.")
  return context
}

type ReasoningProps = Omit<React.ComponentProps<"div">, "onToggle"> & {
  /** The model is thinking now: the line shimmers and the body opens. */
  streaming?: boolean
  /** Ends the block in a state other than done: `error`, `cancelled`. */
  status?: AgentStatus
  /** When the thinking started, in epoch milliseconds. */
  startedAt?: number
  /** When it ended. */
  endedAt?: number
  /** A stored length in milliseconds, for a thread loaded without times. */
  duration?: number
  /** How much of the thinking the provider shows. */
  visibility?: ReasoningVisibility
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function Reasoning({
  streaming = false,
  status: statusProp,
  startedAt,
  endedAt,
  duration,
  visibility = "full",
  open,
  defaultOpen,
  onOpenChange,
  className,
  children,
  ...props
}: ReasoningProps) {
  const status: AgentStatus = streaming ? "running" : (statusProp ?? "success")
  const [text, setText] = React.useState<string | undefined>()
  const hasChildren = React.Children.count(children) > 0
  // A body to open: text, or text still on its way. Hidden thinking that
  // turned out empty is a line alone, with no chevron.
  const isKnownEmpty = text !== undefined && !hasReasoningBody(text)
  const isCollapsible =
    (hasChildren && !(isKnownEmpty && !streaming)) ||
    (streaming && visibility !== "hidden")
  const summaryTitle =
    visibility === "hidden" ? undefined : getReasoningSummaryTitle(text)
  const label = getReasoningLabel({
    status,
    visibility,
    startedAt,
    endedAt,
    duration,
    summaryTitle,
  })

  // Opens while streaming and folds after, until the person chooses: from
  // then on only they open or close it.
  const [isOpen, setOpenValue] = useControllable(
    open,
    defaultOpen ?? streaming,
    onOpenChange
  )
  const [isChosen, setChosen] = React.useState(false)
  const wasStreamingRef = React.useRef(streaming)
  React.useLayoutEffect(() => {
    const wasStreaming = wasStreamingRef.current
    wasStreamingRef.current = streaming
    if (isChosen || wasStreaming === streaming) return
    if (streaming && !isOpen) setOpenValue(true)
    // An error keeps the thinking in view.
    if (!streaming && isOpen && status !== "error") setOpenValue(false)
  }, [streaming, isChosen, isOpen, status, setOpenValue])

  const setOpen = React.useCallback(
    (next: boolean) => {
      setChosen(true)
      setOpenValue(next)
    },
    [setOpenValue]
  )

  const context = React.useMemo(
    () => ({
      status,
      streaming,
      visibility,
      label,
      text,
      isCollapsible,
      isOpen,
      setOpen,
      startedAt,
      endedAt,
    }),
    [
      status,
      streaming,
      visibility,
      label,
      text,
      isCollapsible,
      isOpen,
      setOpen,
      startedAt,
      endedAt,
    ]
  )

  return (
    <ReasoningContext.Provider value={context}>
      <ReasoningTextContext.Provider value={setText}>
        {isCollapsible ? (
          <TraceCollapsible
            data-slot="reasoning"
            data-visibility={visibility}
            status={status}
            open={isOpen}
            onOpenChange={setOpen}
            className={cn("cn-reasoning", className)}
            {...props}
          >
            {hasChildren ? children : <ReasoningTrigger />}
          </TraceCollapsible>
        ) : (
          // Nothing to open: the line alone, with no chevron. The parts
          // stay mounted (and draw nothing) so the text can still arrive.
          <div
            data-slot="reasoning"
            data-visibility={visibility}
            data-status={status}
            className={cn("cn-reasoning flex min-w-0 flex-col", className)}
            {...props}
          >
            <TraceLine status={status} kind="reasoning">
              <ReasoningLineParts />
            </TraceLine>
            {children}
          </div>
        )}
      </ReasoningTextContext.Provider>
    </ReasoningContext.Provider>
  )
}

const brainIcon = (
  <IconPlaceholder
    lucide="BrainIcon"
    tabler="IconBrain"
    hugeicons="AiBrain01Icon"
    phosphor="BrainIcon"
    remixicon="RiBrainLine"
  />
)

/** The line's parts: the icon, the label, and the clock while it thinks. */
function ReasoningLineParts({ children }: { children?: React.ReactNode }) {
  const { label, visibility, text, streaming, startedAt, endedAt } =
    useReasoning()
  const isHiddenSentence = label === REASONING_HIDDEN_TEXT
  return (
    <>
      <TraceIcon>{brainIcon}</TraceIcon>
      {children ?? (
        <>
          <TraceTitle data-slot="reasoning-label">{label}</TraceTitle>
          {visibility === "hidden" &&
          !hasReasoningBody(text) &&
          !isHiddenSentence &&
          !streaming ? (
            <TraceDescription data-slot="reasoning-hidden">
              {REASONING_HIDDEN_TEXT}
            </TraceDescription>
          ) : null}
          {streaming ? (
            <TraceDuration startedAt={startedAt} endedAt={endedAt} />
          ) : null}
        </>
      )}
    </>
  )
}

/** The line, as the fold's button. Children replace its words. */
function ReasoningTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<"button">) {
  const { status, isCollapsible } = useReasoning()
  if (!isCollapsible) return null
  return (
    <TraceCollapsibleTrigger
      data-slot="reasoning-trigger"
      className={cn("cn-reasoning-trigger", className)}
      {...props}
    >
      <TraceLine status={status} kind="reasoning">
        <ReasoningLineParts>{children}</ReasoningLineParts>
      </TraceLine>
    </TraceCollapsibleTrigger>
  )
}

type ReasoningContentProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The thinking, as Markdown. */
  children?: string
}

/** The thinking, streamed through Markdown. Hidden thinking renders none. */
function ReasoningContent({
  className,
  children,
  ...props
}: ReasoningContentProps) {
  const { streaming, isCollapsible } = useReasoning()
  const setText = React.useContext(ReasoningTextContext)
  const text = children ?? ""
  React.useLayoutEffect(() => {
    setText?.(text)
  }, [setText, text])
  React.useLayoutEffect(() => () => setText?.(undefined), [setText])
  // Words flow out at a steady pace rather than in the bursts they arrive in.
  const revealed = useStreamingText(text, streaming)
  if (!isCollapsible) return null
  return (
    <TraceCollapsibleContent>
      <div
        data-slot="reasoning-content"
        className={cn("cn-reasoning-content min-w-0", className)}
        {...props}
      >
        <Markdown size="sm" streaming={streaming || revealed.isRevealing}>
          {revealed.text}
        </Markdown>
      </div>
    </TraceCollapsibleContent>
  )
}

export { Reasoning, ReasoningContent, ReasoningTrigger, useReasoning }
