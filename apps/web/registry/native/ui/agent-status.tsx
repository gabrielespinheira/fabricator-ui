import * as React from "react"
import {
  BanIcon,
  ChevronDownIcon,
  CircleCheckIcon,
  CircleXIcon,
  SkipForwardIcon,
  TriangleAlertIcon,
} from "@fabricator-ui/icons-react-native"
import { useControllableState } from "@rn-primitives/hooks"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  type AgentStatus,
  formatAgentDuration,
  isAgentStatusSettled,
  shouldFoldOnSettle,
} from "@/registry/fabricator/shared/lib/agent-status-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import { DisclosurePanel } from "@/registry/native/ui/collapsible"
import { Spinner } from "@/registry/native/ui/spinner"
import { TextStyle } from "@/registry/native/ui/text"

// What every agent part shares: the status mark (a ring while waiting, a
// spinner while running, then a check, triangle, cross or ban), one ticking
// clock for live durations, and the fold: a header that opens a body and
// closes it when the work finishes cleanly. Tool Call builds on these.

const AGENT_STATUS_LABELS: Record<AgentStatus, string> = {
  pending: "Waiting",
  running: "Running",
  success: "Done",
  warning: "Done with warnings",
  error: "Failed",
  cancelled: "Cancelled",
  skipped: "Skipped",
}

function parseSize(value: unknown, fallback: number) {
  const parsed =
    typeof value === "number" ? value : Number.parseFloat(String(value))
  return Number.isFinite(parsed) ? parsed : fallback
}

function useIconSize() {
  const [iconToken] = useCSSVariable(["--density-icon-16"])
  return parseSize(iconToken, 16)
}

/**
 * An auxiliary icon's size: the small step beside a label (14) or in a
 * caption-size header or row (12).
 */
function useAuxiliaryIconSize(step: 12 | 14) {
  const [iconToken] = useCSSVariable([`--density-icon-${step}`])
  return parseSize(iconToken, step)
}

/**
 * The corners an agent card (File Diff, Test Results, Todo List, Tool Call)
 * takes. Folded, the card is its 40pt header, and a corner past half of that
 * would shrink as the fold closes, so the card corner stops there: one radius
 * open, folding and closed, in every shape. The header's row sits 4pt inside
 * it, on the concentric corner. The website's `--agent-card-radius` and
 * `--agent-card-row-radius`; React Native has no min().
 */
function useAgentCardRadius() {
  const [card, header, inset] = useCSSVariable([
    "--radius-card",
    "--density-40",
    "--density-4",
  ])
  const radius = Math.min(parseSize(card, 16), parseSize(header, 40) / 2)
  return { card: radius, row: Math.max(0, radius - parseSize(inset, 4)) }
}

type AgentStatusIconProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  status: AgentStatus
  /** Names the status for screen readers; defaults to "Running", "Done"… */
  label?: string
}

/** The status as a mark; colour never carries it alone. */
function AgentStatusIcon({
  status,
  label = AGENT_STATUS_LABELS[status],
  className,
  ...props
}: AgentStatusIconProps) {
  const size = useIconSize()
  return (
    <View
      data-slot="agent-status-icon"
      data-status={status}
      // An empty label marks the icon as decoration beside its own words.
      accessibilityRole={label ? "image" : undefined}
      accessibilityLabel={label || undefined}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? "auto" : "no-hide-descendants"}
      className={cn(
        "cn-agent-status-icon shrink-0 items-center justify-center",
        className
      )}
      {...props}
    >
      <TextStyle className="cn-agent-status-icon-text" data-status={status}>
        {status === "pending" ? (
          <View className="cn-agent-status-ring" />
        ) : status === "running" ? (
          <Spinner variant="ring" aria-hidden />
        ) : status === "success" ? (
          <CircleCheckIcon size={size} />
        ) : status === "warning" ? (
          <TriangleAlertIcon size={size} />
        ) : status === "error" ? (
          <CircleXIcon size={size} />
        ) : status === "cancelled" ? (
          <BanIcon size={size} />
        ) : (
          <SkipForwardIcon size={size} />
        )}
      </TextStyle>
    </View>
  )
}

// One clock for every live duration on screen, off a single interval.
const tickListeners = new Set<() => void>()
let tickTimer: ReturnType<typeof setInterval> | undefined

function subscribeToTick(listener: () => void) {
  tickListeners.add(listener)
  tickTimer ??= setInterval(() => {
    for (const tickListener of tickListeners) tickListener()
  }, 1000)
  return () => {
    tickListeners.delete(listener)
    if (tickListeners.size > 0) return
    clearInterval(tickTimer)
    tickTimer = undefined
  }
}

function subscribeToNothing() {
  return () => {}
}

const SECOND = 1000

function getTickSnapshot() {
  return Math.floor(Date.now() / SECOND) * SECOND
}

/**
 * How long the work has taken, written short ("3m 12s"). Ticks once a second
 * while `endedAt` is missing; nothing without `startedAt`.
 */
function useAgentDuration(startedAt?: number, endedAt?: number) {
  const isLive = startedAt !== undefined && endedAt === undefined
  const now = React.useSyncExternalStore(
    isLive ? subscribeToTick : subscribeToNothing,
    getTickSnapshot
  )
  if (startedAt === undefined) return undefined
  if (endedAt !== undefined) {
    return formatAgentDuration(Math.max(0, endedAt - startedAt))
  }
  // A live clock counts whole seconds, so it never flickers through
  // milliseconds and tenths while it ticks.
  const elapsed = Math.max(0, now - startedAt)
  if (elapsed < SECOND) return "0s"
  return formatAgentDuration(Math.floor(elapsed / SECOND) * SECOND)
}

/** A value the parent may control, with the website's signature. */
function useControllable<T>(
  controlled: T | undefined,
  defaultValue: T,
  onChange?: (value: T) => void
) {
  const [value = defaultValue, setValue] = useControllableState({
    prop: controlled,
    defaultProp: defaultValue,
    onChange,
  })
  return [value, setValue] as const
}

type AgentDisclosureContextValue = {
  isOpen: boolean
  toggle: () => void
}

const AgentDisclosureContext =
  React.createContext<AgentDisclosureContextValue | null>(null)

function useAgentDisclosure() {
  const context = React.use(AgentDisclosureContext)
  if (!context) {
    throw new Error("Agent disclosure parts must be inside AgentDisclosure.")
  }
  return context
}

type AgentDisclosureProps = React.ComponentProps<typeof View> & {
  status: AgentStatus
  /** Folds the body once the work finishes cleanly, unless opened by hand. */
  collapseOnComplete?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function AgentDisclosure({
  status,
  collapseOnComplete = false,
  open,
  defaultOpen = true,
  onOpenChange,
  className,
  ...props
}: AgentDisclosureProps) {
  const [isOpen = false, setOpen] = useControllableState({
    prop: open,
    defaultProp: defaultOpen,
    onChange: onOpenChange,
  })
  const [isOpenedByHand, setOpenedByHand] = React.useState(false)
  const previousStatusRef = React.useRef(status)

  React.useEffect(() => {
    const previous = previousStatusRef.current
    previousStatusRef.current = status
    if (!isOpen) return
    if (
      shouldFoldOnSettle({
        previous,
        next: status,
        collapseOnComplete,
        isOpenedByHand,
      })
    ) {
      setOpen(false)
    }
  }, [status, isOpen, collapseOnComplete, isOpenedByHand, setOpen])

  const toggle = React.useCallback(() => {
    if (!isOpen) setOpenedByHand(true)
    setOpen(!isOpen)
  }, [isOpen, setOpen])

  const context = React.useMemo(() => ({ isOpen, toggle }), [isOpen, toggle])

  return (
    <AgentDisclosureContext value={context}>
      <View
        data-status={status}
        data-state={isOpen ? "open" : "closed"}
        data-settled={isAgentStatusSettled(status)}
        className={cn("cn-agent-disclosure", className)}
        {...props}
      />
    </AgentDisclosureContext>
  )
}

function AgentDisclosureTrigger({
  className,
  onPress,
  ...props
}: React.ComponentProps<typeof Pressable>) {
  const { isOpen, toggle } = useAgentDisclosure()
  const feedback = useFeedback()
  return (
    <Pressable
      role="button"
      aria-expanded={isOpen}
      className={cn(
        "cn-agent-disclosure-trigger min-w-0 flex-row items-center",
        className
      )}
      onPress={(event) => {
        feedback(isOpen ? "collapse" : "expand")
        onPress?.(event)
        toggle()
      }}
      {...props}
    />
  )
}

/** The chevron that turns with the fold. */
function AgentDisclosureChevron({ className }: { className?: string }) {
  const { isOpen } = useAgentDisclosure()
  const size = useAuxiliaryIconSize(12)
  return (
    <View
      aria-hidden
      data-state={isOpen ? "open" : "closed"}
      className={cn("cn-agent-disclosure-chevron shrink-0", className)}
    >
      <TextStyle className="cn-agent-disclosure-chevron-text">
        <ChevronDownIcon size={size} />
      </TextStyle>
    </View>
  )
}

function AgentDisclosurePanel({
  className,
  children,
}: {
  className?: string
  children?: React.ReactNode
}) {
  const { isOpen } = useAgentDisclosure()
  return (
    <DisclosurePanel
      data-slot="agent-disclosure-panel"
      isOpen={isOpen}
      className={cn("cn-agent-disclosure-panel", className)}
    >
      <View className="cn-agent-disclosure-panel-inner">{children}</View>
    </DisclosurePanel>
  )
}

export {
  AGENT_STATUS_LABELS,
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentCardRadius,
  useAgentDisclosure,
  useAgentDuration,
  useAuxiliaryIconSize,
  useControllable,
  useIconSize,
}
