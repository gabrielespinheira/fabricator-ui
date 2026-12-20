import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"
import Animated from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/fabricator/shared/lib/agent-status-model"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { type RenderProps, renderSlot } from "@/registry/native/lib/render"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentCardRadius,
  useAgentDisclosure,
  useAgentDuration,
} from "@/registry/native/ui/agent-status"
import { DisclosurePanel } from "@/registry/native/ui/collapsible"
import { usePulse } from "@/registry/native/ui/skeleton"
import { Text, TextStyle } from "@/registry/native/ui/text"

// Trace: lines of work. Each line is one 32pt row with a 16pt icon slot, where
// a state mark (a ring, a spinner, a cross) takes the icon's place while the
// state matters, then words that pulse while the work runs, a quieter
// description and a ticking duration. A line can open onto a body, whose lines
// hang from a rail under its icon. Nothing here is AI-specific.

type TraceLineState = {
  status?: AgentStatus
  isLive: boolean
}

const TraceLineContext = React.createContext<TraceLineState>({
  isLive: false,
})
const TraceTriggerStatusContext = React.createContext<AgentStatus | undefined>(
  undefined
)
const TraceInTriggerContext = React.createContext(false)
const TraceCollapsibleStatusContext = React.createContext<
  AgentStatus | undefined
>(undefined)

/** Whether the work is under way, so its words pulse and its clock ticks. */
function isTraceLive(status?: AgentStatus) {
  return status === "running" || status === "pending"
}

/** Whether a status has an outcome, for parts built on Trace. */
function isTraceSettled(status?: AgentStatus) {
  return status === undefined || isAgentStatusSettled(status)
}

function useTraceLine() {
  return React.use(TraceLineContext)
}

/** A column of lines. Name it with `aria-label` when it stands alone. */
function Trace({ className, ...props }: React.ComponentProps<typeof View>) {
  return (
    <View
      role="group"
      data-slot="trace"
      className={cn("cn-trace min-w-0", className)}
      {...props}
    />
  )
}

type TraceLineProps = React.ComponentProps<typeof View> &
  RenderProps & {
    /** Where the work stands; leave it out for a settled, neutral line. */
    status?: AgentStatus
    /** What kind of work it is, for styling and tests: `deploy`, `read`. */
    kind?: string
  }

/** The row. `render` makes it a link or a button of its own. */
function TraceLine({
  status: statusProp,
  kind,
  render,
  asChild,
  className,
  children,
  ...props
}: TraceLineProps) {
  const triggerStatus = React.use(TraceTriggerStatusContext)
  const status = statusProp ?? triggerStatus
  const isLive = isTraceLive(status)
  const state = React.useMemo(() => ({ status, isLive }), [status, isLive])
  const corners = useAgentCardRadius()
  // In a fold's trigger the button is the row, so the line drops its own
  // padding and fills it.
  const isInTrigger = React.use(TraceInTriggerContext)
  const shared = {
    "data-slot": "trace-line",
    "data-status": status,
    "data-live": isLive,
    "data-kind": kind,
    "data-in-trigger": isInTrigger,
    className: cn("cn-trace-line min-w-0 flex-row items-center", className),
    style: { borderRadius: corners.row },
    ...props,
  }
  const slotted = renderSlot({ render, asChild }, shared, children)
  return (
    <TraceLineContext value={state}>
      {slotted ?? <View {...shared}>{children}</View>}
    </TraceLineContext>
  )
}

type TraceIconProps = React.ComponentProps<typeof View> & {
  /** Keeps the icon even while the state would show its mark. */
  persistent?: boolean
}

/**
 * The 16pt slot. While the work waits, runs, warns or fails its mark takes the
 * icon's place. Hidden from assistive tech: the line's words carry the state.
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
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      data-slot="trace-icon"
      data-mark={showsMark ? "status" : "icon"}
      className={cn("cn-trace-icon shrink-0", className)}
      {...props}
    >
      {showsMark && status ? (
        <AgentStatusIcon key={status} status={status} label="" />
      ) : (
        <TextStyle className="cn-trace-icon-text">{children}</TextStyle>
      )}
    </View>
  )
}

/** The work in words. It pulses while live; cancelled work is struck. */
function TraceTitle({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Text>, "children"> & {
  children?: React.ReactNode
}) {
  const { status, isLive } = useTraceLine()
  const pulseStyle = usePulse(isLive)
  return (
    <Animated.View className="min-w-0 shrink" style={pulseStyle}>
      <Text
        data-slot="trace-title"
        data-status={status}
        data-live={isLive}
        numberOfLines={1}
        className={cn("cn-trace-title", className)}
        {...props}
      >
        {children}
      </Text>
    </Animated.View>
  )
}

/** Quieter words after the title; they give way before the title does. */
function TraceDescription({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Text>, "children"> & {
  children?: React.ReactNode
}) {
  return (
    <Text
      data-slot="trace-description"
      numberOfLines={1}
      className={cn("cn-trace-description min-w-0", className)}
      {...props}
    >
      {children}
    </Text>
  )
}

type TraceDurationProps = Omit<
  React.ComponentProps<typeof Text>,
  "children"
> & {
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
    <Text
      data-slot="trace-duration"
      data-live={endedAt === undefined && startedAt !== undefined}
      className={cn("cn-trace-duration shrink-0", className)}
      {...props}
    >
      {text}
    </Text>
  )
}

type TraceCollapsibleProps = React.ComponentProps<typeof View> & {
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
      status={status ?? "success"}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      collapseOnComplete={collapseOnComplete}
      className={cn("cn-trace-collapsible", className)}
      {...props}
    >
      <TraceCollapsibleStatusContext value={status}>
        {children}
      </TraceCollapsibleStatusContext>
    </AgentDisclosure>
  )
}

type TraceCollapsibleTriggerProps = Omit<
  React.ComponentProps<typeof AgentDisclosureTrigger>,
  "children"
> & {
  /** Buttons after the row, outside the fold button: Stop, Open. */
  actions?: React.ReactNode
  children?: React.ReactNode
}

/** The fold's button around a TraceLine, ending in the chevron. */
function TraceCollapsibleTrigger({
  actions,
  className,
  children,
  ...props
}: TraceCollapsibleTriggerProps) {
  const status = React.use(TraceCollapsibleStatusContext)
  const corners = useAgentCardRadius()
  return (
    <View
      data-slot="trace-collapsible-header"
      className="cn-trace-collapsible-header relative min-w-0 flex-row items-center"
    >
      <AgentDisclosureTrigger
        data-slot="trace-collapsible-trigger"
        className={cn("cn-trace-collapsible-trigger flex-1", className)}
        style={{ borderRadius: corners.row }}
        {...props}
      >
        <TraceTriggerStatusContext value={status}>
          <TraceInTriggerContext value>
            {React.isValidElement(children) && children.type === TraceLine ? (
              children
            ) : (
              <TraceLine status={status}>{children}</TraceLine>
            )}
          </TraceInTriggerContext>
        </TraceTriggerStatusContext>
        <AgentDisclosureChevron />
      </AgentDisclosureTrigger>
      {actions}
    </View>
  )
}

type TraceCollapsibleContentProps = React.ComponentProps<typeof View> & {
  /** Keeps the body mounted while folded; off, it unmounts after the fold. */
  keepMounted?: boolean
}

/**
 * The body. Its lines hang from a rail under the trigger's icon; the reach
 * back to the icon comes from the density tokens, because a negative
 * arbitrary margin doesn't reach React Native.
 */
function TraceCollapsibleContent({
  keepMounted = false,
  className,
  children,
  ...props
}: TraceCollapsibleContentProps) {
  const { isOpen } = useAgentDisclosure()
  const [iconToken] = useCSSVariable(["--density-icon-16"])
  const icon = parseNumber(iconToken, 16)
  return (
    <DisclosurePanel
      data-slot="trace-collapsible-content"
      isOpen={isOpen}
      keepMounted={keepMounted}
      className="cn-trace-collapsible-content"
    >
      <View
        data-slot="trace-collapsible-body"
        className={cn("cn-trace-collapsible-body relative min-w-0", className)}
        {...props}
      >
        <View
          aria-hidden
          className="cn-trace-rail absolute"
          style={{ start: icon / 2 }}
        />
        {children}
      </View>
    </DisclosurePanel>
  )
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
