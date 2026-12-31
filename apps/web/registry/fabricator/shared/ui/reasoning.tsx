"use client"

// Reasoning: one block of a model's thinking, as a line in the reply. While
// it streams the line reads "Thinking" (or the newest summary's title) and
// shimmers; once it settles it reads "Thought for 8s". The thinking itself
// waits behind the line, streaming through Markdown when it is opened, so a
// reply never opens and folds under the reader. Hidden thinking keeps its
// line, says so in one quiet sentence, and has nothing to open.
import * as React from "react"
import { cn } from "cn"

import type { AgentStatus } from "@/registry/bases/__base__/lib/agent-status-model"
import { useLiveText } from "@/registry/bases/__base__/lib/live-text"
import { useStreamingText } from "@/registry/bases/__base__/lib/markdown-stream"
import { useMotionPolicy } from "@/registry/bases/__base__/lib/motion-policy"
import {
  getReasoningLabel,
  getReasoningSummaryTitle,
  hasReasoningBody,
  REASONING_HIDDEN_NOTE,
  REASONING_HIDDEN_TEXT,
  type ReasoningVisibility,
} from "@/registry/bases/__base__/lib/reasoning-model"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  useControllable,
} from "@/registry/bases/__base__/ui/agent-status"
import { Markdown } from "@/registry/bases/__base__/ui/markdown"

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
  /** The model is thinking now: the line shimmers. */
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

  // Only the person opens it: thinking that opened and folded by itself
  // would move everything under it twice.
  const [isOpen, setOpen] = useControllable(
    open,
    defaultOpen ?? false,
    onOpenChange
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
          <AgentDisclosure
            data-slot="reasoning"
            data-visibility={visibility}
            status={status}
            open={isOpen}
            onOpenChange={setOpen}
            className={cn("cn-reasoning", className)}
            {...props}
          >
            {hasChildren ? children : <ReasoningTrigger />}
          </AgentDisclosure>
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
            <span className="cn-agent-line flex min-w-0 items-center">
              <ReasoningLineParts />
            </span>
            {children}
          </div>
        )}
      </ReasoningTextContext.Provider>
    </ReasoningContext.Provider>
  )
}

/** The line's words: the label, and that the thinking is hidden when it is. */
function ReasoningLineParts({ children }: { children?: React.ReactNode }) {
  const { label, visibility, text, streaming } = useReasoning()
  const { isWhole } = useLiveText(false)
  if (children) return <>{children}</>
  const hasNote =
    visibility === "hidden" &&
    !hasReasoningBody(text) &&
    label !== REASONING_HIDDEN_TEXT &&
    !streaming
  return (
    <>
      <span
        data-slot="reasoning-label"
        data-live={streaming ? "" : undefined}
        className={cn(
          "cn-agent-line-text min-w-0 truncate",
          // The note gives way first, so the time stays whole.
          hasNote && "shrink-0",
          streaming && !isWhole && "motion-shimmer"
        )}
      >
        {label}
      </span>
      {hasNote ? (
        <span
          data-slot="reasoning-hidden"
          className="cn-reasoning-hidden min-w-0 truncate"
        >
          {REASONING_HIDDEN_NOTE}
        </span>
      ) : null}
    </>
  )
}

/** The line, as the fold's button. Children replace its words. */
function ReasoningTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<"button">) {
  const { isCollapsible } = useReasoning()
  if (!isCollapsible) return null
  return (
    <AgentDisclosureTrigger
      data-slot="reasoning-trigger"
      className={cn("cn-agent-line cn-reasoning-trigger self-start", className)}
      {...props}
    >
      <ReasoningLineParts>{children}</ReasoningLineParts>
      <AgentDisclosureChevron direction="end" />
    </AgentDisclosureTrigger>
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
  const { streaming, isCollapsible, isOpen } = useReasoning()
  const setText = React.useContext(ReasoningTextContext)
  const text = children ?? ""
  React.useLayoutEffect(() => {
    setText?.(text)
  }, [setText, text])
  React.useLayoutEffect(() => () => setText?.(undefined), [setText])
  // Words flow out at a steady pace rather than in the bursts they arrive in.
  const { isStill, isWhole } = useLiveText(useMotionPolicy().still)
  const revealed = useStreamingText(text, streaming, isStill)
  const isStreaming = streaming || revealed.isRevealing
  if (!isCollapsible) return null
  return (
    <AgentDisclosurePanel className="cn-agent-line-panel">
      <div
        data-slot="reasoning-content"
        className={cn("cn-reasoning-content min-w-0", className)}
        {...props}
      >
        {isOpen ? (
          <Markdown
            size="sm"
            streaming={isStreaming && isWhole ? "whole" : isStreaming}
          >
            {revealed.text}
          </Markdown>
        ) : null}
      </div>
    </AgentDisclosurePanel>
  )
}

export { Reasoning, ReasoningContent, ReasoningTrigger, useReasoning }
