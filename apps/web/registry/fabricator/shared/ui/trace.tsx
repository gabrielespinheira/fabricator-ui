"use client"

// Trace: lines of work. Each line is one 32px row with a 16px icon slot, where
// a state mark (a ring, a spinner, a cross) takes the icon's place while the
// state matters, then words that shimmer while the work runs, a quieter
// description and a ticking duration. A line can open onto a body, whose lines
// hang from a rail under its icon. Nothing here is AI-specific: deploy steps,
// CI jobs, an import and an agent's turn all read as lines.
//
// A bare line is text. Inside TraceCollapsibleTrigger it is a disclosure
// button (WAI-ARIA Disclosure); rendered as a link through `render`, a link.
import * as React from "react"
import { cn } from "cn"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/bases/__base__/lib/agent-status-model"
import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentDisclosure,
  useAgentDuration,
} from "@/registry/bases/__base__/ui/agent-status"

type TraceLineState = {
  status?: AgentStatus
  isLive: boolean
}

const TraceLineContext = React.createContext<TraceLineState>({
  isLive: false,
})
// A collapsible lends its status to the line in its trigger, so a fold and
// its header never disagree.
const TraceTriggerStatusContext = React.createContext<AgentStatus | undefined>(
  undefined
)
const TraceCollapsibleStatusContext = React.createContext<
  AgentStatus | undefined
>(undefined)

/** Whether the work is under way, so its words shimmer and its clock ticks. */
function isTraceLive(status?: AgentStatus) {
  return status === "running" || status === "pending"
}

function useTraceLine() {
  return React.useContext(TraceLineContext)
}

/** A column of lines. Name it with `aria-label` when it stands alone. */
function Trace({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="group"
      data-slot="trace"
      className={cn("cn-trace flex min-w-0 flex-col", className)}
      {...props}
    />
  )
}

type TraceLineProps = useRender.ComponentProps<"span"> & {
  /** Where the work stands; leave it out for a settled, neutral line. */
  status?: AgentStatus
  /** What kind of work it is, for styling and tests: `deploy`, `read`. */
  kind?: string
}

/**
 * The row. It renders a `span`, so it can sit inside a button; `render` makes
 * it a link or a button of its own. A link that opens a new tab says so to
 * screen readers.
 */
function TraceLine({
  status: statusProp,
  kind,
  render,
  className,
  children,
  ...props
}: TraceLineProps) {
  const triggerStatus = React.useContext(TraceTriggerStatusContext)
  const status = statusProp ?? triggerStatus
  const isLive = isTraceLive(status)
  const state = React.useMemo(() => ({ status, isLive }), [status, isLive])

  const element = useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">(
      {
        className: cn(
          "cn-trace-line flex min-w-0 items-center outline-none",
          className
        ),
        // A link to a new tab says so through its style map, where the
        // server and the client always agree on it.
        children,
      },
      props
    ),
    state: {
      slot: "trace-line",
      status,
      live: isLive,
      kind,
    },
  })

  return (
    <TraceLineContext.Provider value={state}>
      {element}
    </TraceLineContext.Provider>
  )
}

type TraceIconProps = React.ComponentProps<"span"> & {
  /** Keeps the icon even while the state would show its mark. */
  persistent?: boolean
}

/**
 * The 16px slot. While the work waits, runs, warns or fails its mark takes
 * the icon's place; each mark is its own element, so a change pops in.
 * Hidden from assistive tech: the line's words carry the state.
 */
function TraceIcon({
  persistent = false,
  className,
  children,
  ...props
}: TraceIconProps) {
  const { status } = useTraceLine()
  const showsMark =
    !persistent &&
    status !== undefined &&
    (status === "pending" ||
      status === "running" ||
      status === "warning" ||
      status === "error" ||
      children === undefined)
  if (showsMark && status) {
    return (
      <span
        key={status}
        aria-hidden
        data-slot="trace-icon"
        data-mark="status"
        className={cn("cn-trace-icon flex shrink-0", className)}
        {...props}
      >
        <AgentStatusIcon status={status} label="" />
      </span>
    )
  }
  return (
    <span
      key="icon"
      aria-hidden
      data-slot="trace-icon"
      data-mark="icon"
      className={cn("cn-trace-icon flex shrink-0", className)}
      {...props}
    >
      {children}
    </span>
  )
}

/** The work in words. It shimmers while live; cancelled work is struck. */
function TraceTitle({ className, ...props }: React.ComponentProps<"span">) {
  const { status, isLive } = useTraceLine()
  return (
    <span
      data-slot="trace-title"
      data-status={status}
      data-live={isLive ? "" : undefined}
      className={cn(
        "cn-trace-title min-w-0 truncate",
        isLive && "motion-shimmer",
        className
      )}
      {...props}
    />
  )
}

/**
 * Quieter words after the title: counts, a result, a target. On a narrow line
 * they give way before the title does.
 */
function TraceDescription({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="trace-description"
      className={cn("cn-trace-description min-w-0 truncate", className)}
      {...props}
    />
  )
}

type TraceDurationProps = Omit<React.ComponentProps<"span">, "children"> & {
  /** When the work started, in epoch milliseconds; the clock ticks from it. */
  startedAt?: number
  /** When it settled; stops the clock. */
  endedAt?: number
  /** Replaces the clock's text, such as a stored "8s". */
  children?: React.ReactNode
}

/** How long the work took, ticking on the shared clock while it runs. */
function TraceDuration({
  startedAt,
  endedAt,
  className,
  children,
  ...props
}: TraceDurationProps) {
  const duration = useAgentDuration(startedAt, endedAt)
  const text = children ?? duration
  if (text === undefined || text === null) return null
  return (
    <span
      data-slot="trace-duration"
      data-live={
        endedAt === undefined && startedAt !== undefined ? "" : undefined
      }
      className={cn("cn-trace-duration shrink-0 whitespace-nowrap", className)}
      {...props}
    >
      {text}
    </span>
  )
}

type TraceCollapsibleProps = React.ComponentProps<"div"> & {
  /** Where the work stands; its line in the trigger follows it. */
  status?: AgentStatus
  open?: boolean
  /** Starts closed unless set. */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Folds the body once the work settles cleanly, unless opened by hand. */
  collapseOnComplete?: boolean
}

/** A line that opens onto a body. */
function TraceCollapsible({
  status,
  open,
  defaultOpen = false,
  onOpenChange,
  collapseOnComplete = false,
  className,
  children,
  ...props
}: TraceCollapsibleProps) {
  return (
    <AgentDisclosure
      data-slot="trace-collapsible"
      // A collapsible with no status is settled work: it never folds itself.
      status={status ?? "success"}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      collapseOnComplete={collapseOnComplete}
      className={cn("cn-trace-collapsible", className)}
      {...props}
    >
      <TraceCollapsibleStatusContext.Provider value={status}>
        {children}
      </TraceCollapsibleStatusContext.Provider>
    </AgentDisclosure>
  )
}

type TraceCollapsibleTriggerProps = React.ComponentProps<"button"> & {
  /** Buttons after the row, outside the fold button: Stop, Open. */
  actions?: React.ReactNode
}

/** The fold's button around a TraceLine, ending in the chevron. */
function TraceCollapsibleTrigger({
  actions,
  className,
  children,
  ...props
}: TraceCollapsibleTriggerProps) {
  const status = React.useContext(TraceCollapsibleStatusContext)
  return (
    <div
      data-slot="trace-collapsible-header"
      className="cn-trace-collapsible-header relative flex min-w-0 items-center"
    >
      <AgentDisclosureTrigger
        data-slot="trace-collapsible-trigger"
        className={cn("cn-trace-collapsible-trigger flex-1", className)}
        {...props}
      >
        <TraceTriggerStatusContext.Provider value={status}>
          {/* A trigger always holds one line, so its parts get the state. */}
          {React.isValidElement(children) && children.type === TraceLine ? (
            children
          ) : (
            <TraceLine>{children}</TraceLine>
          )}
        </TraceTriggerStatusContext.Provider>
        <AgentDisclosureChevron />
      </AgentDisclosureTrigger>
      {actions}
    </div>
  )
}

type TraceCollapsibleContentProps = React.ComponentProps<"div"> & {
  /** Keeps the body in the DOM while folded; off, it unmounts after the fold. */
  keepMounted?: boolean
}

/**
 * The body. Its lines hang from a rail under the trigger's icon. Folded, it
 * unmounts once the fold has played, so long runs keep the DOM small.
 */
function TraceCollapsibleContent({
  keepMounted = false,
  className,
  children,
  ...props
}: TraceCollapsibleContentProps) {
  const { isOpen, panelRef } = useAgentDisclosure()
  const [isMounted, setMounted] = React.useState(isOpen)

  if (isOpen && !isMounted) setMounted(true)

  React.useEffect(() => {
    if (isOpen || !isMounted || keepMounted) return
    const panel = panelRef.current
    // No transition (reduced motion, motion off): unmount at once.
    const seconds = panel
      ? Math.max(
          ...getComputedStyle(panel)
            .transitionDuration.split(",")
            .map((value) => Number.parseFloat(value) || 0)
        )
      : 0
    const timer = setTimeout(() => setMounted(false), seconds * 1000 + 50)
    return () => clearTimeout(timer)
  }, [isOpen, isMounted, keepMounted, panelRef])

  return (
    <AgentDisclosurePanel
      data-slot="trace-collapsible-content"
      className={cn("cn-trace-collapsible-content", className)}
      {...props}
    >
      <div
        data-slot="trace-collapsible-body"
        className="cn-trace-collapsible-body relative flex min-w-0 flex-col"
      >
        {isMounted || keepMounted ? children : null}
      </div>
    </AgentDisclosurePanel>
  )
}

/** Whether a status has an outcome, for parts built on Trace. */
function isTraceSettled(status?: AgentStatus) {
  return status === undefined || isAgentStatusSettled(status)
}

export {
  isTraceLive,
  isTraceSettled,
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceDuration,
  TraceIcon,
  TraceLine,
  TraceTitle,
  useTraceLine,
}
