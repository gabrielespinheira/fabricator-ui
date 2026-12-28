"use client"

// What every agent part shares: the status mark (a ring while waiting, a
// spinner while running, then a check, triangle, cross or ban), one ticking
// clock for live durations, and the fold: a header that opens a body and
// closes it when the work finishes cleanly. Tool Call, Todo List, File Diff
// and Test Results build on these and expose their own names.
import * as React from "react"
import { cn } from "cn"

import {
  type AgentStatus,
  formatAgentDuration,
  isAgentStatusSettled,
  shouldFoldOnSettle,
} from "@/registry/bases/__base__/lib/agent-status-model"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const AGENT_STATUS_LABELS: Record<AgentStatus, string> = {
  pending: "Waiting",
  running: "Running",
  success: "Done",
  warning: "Done with warnings",
  error: "Failed",
  cancelled: "Cancelled",
  skipped: "Skipped",
}

const AGENT_STATUS_ICONS: Record<
  Exclude<AgentStatus, "pending" | "running">,
  React.ReactNode
> = {
  success: (
    <IconPlaceholder
      lucide="CircleCheckIcon"
      tabler="IconCircleCheckFilled"
      hugeicons="CheckmarkCircle01Icon"
      phosphor="CheckCircleIcon"
      remixicon="RiCheckboxCircleFill"
    />
  ),
  warning: (
    <IconPlaceholder
      lucide="TriangleAlertIcon"
      tabler="IconAlertTriangle"
      hugeicons="Alert02Icon"
      phosphor="WarningIcon"
      remixicon="RiErrorWarningLine"
    />
  ),
  error: (
    <IconPlaceholder
      lucide="CircleXIcon"
      tabler="IconCircleX"
      hugeicons="CancelCircleIcon"
      phosphor="XCircleIcon"
      remixicon="RiCloseCircleLine"
    />
  ),
  cancelled: (
    <IconPlaceholder
      lucide="BanIcon"
      tabler="IconBan"
      hugeicons="UnavailableIcon"
      phosphor="ProhibitIcon"
      remixicon="RiForbidLine"
    />
  ),
  skipped: (
    <IconPlaceholder
      lucide="SkipForwardIcon"
      tabler="IconPlayerSkipForward"
      hugeicons="NextIcon"
      phosphor="SkipForwardIcon"
      remixicon="RiSkipForwardLine"
    />
  ),
}

type AgentStatusIconProps = Omit<React.ComponentProps<"span">, "children"> & {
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
  return (
    <span
      data-slot="agent-status-icon"
      data-status={status}
      // An empty label marks the icon as decoration beside its own words.
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={cn(
        "cn-agent-status-icon flex shrink-0 items-center justify-center",
        className
      )}
      {...props}
    >
      {status === "pending" ? (
        <span aria-hidden className="cn-agent-status-ring" />
      ) : status === "running" ? (
        <Spinner variant="ring" aria-hidden />
      ) : (
        AGENT_STATUS_ICONS[status]
      )}
    </span>
  )
}

// One clock for every live duration on the page, so ten running tools tick
// together off a single interval.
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

const SECOND = 1000

function subscribeToNothing() {
  return () => {}
}

function getTickSnapshot() {
  return Math.floor(Date.now() / 1000) * 1000
}

function getServerTickSnapshot() {
  return 0
}

/**
 * How long the work has taken, written short ("3m 12s"). Ticks once a second
 * while `endedAt` is missing; nothing without `startedAt`.
 */
function useAgentDuration(startedAt?: number, endedAt?: number) {
  const isLive = startedAt !== undefined && endedAt === undefined
  const now = React.useSyncExternalStore(
    isLive ? subscribeToTick : subscribeToNothing,
    getTickSnapshot,
    getServerTickSnapshot
  )
  if (startedAt === undefined) return undefined
  if (endedAt !== undefined) {
    return formatAgentDuration(Math.max(0, endedAt - startedAt))
  }
  if (now === 0) return undefined
  // A live clock counts whole seconds, so it never flickers through
  // milliseconds and tenths while it ticks.
  const elapsed = Math.max(0, now - startedAt)
  if (elapsed < SECOND) return "0s"
  return formatAgentDuration(Math.floor(elapsed / SECOND) * SECOND)
}

function useControllable<T>(
  controlled: T | undefined,
  defaultValue: T,
  onChange?: (value: T) => void
) {
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue)
  const isControlled = controlled !== undefined
  const value = isControlled ? controlled : uncontrolled
  const setValue = React.useCallback(
    (next: T) => {
      if (!isControlled) setUncontrolled(next)
      onChange?.(next)
    },
    [isControlled, onChange]
  )
  return [value, setValue] as const
}

type AgentDisclosureContextValue = {
  isOpen: boolean
  toggle: () => void
  triggerId: string
  panelId: string
  triggerRef: React.RefObject<HTMLButtonElement | null>
  panelRef: React.RefObject<HTMLDivElement | null>
}

const AgentDisclosureContext =
  React.createContext<AgentDisclosureContextValue | null>(null)

function useAgentDisclosure() {
  const context = React.useContext(AgentDisclosureContext)
  if (!context) {
    throw new Error("Agent disclosure parts must be inside AgentDisclosure.")
  }
  return context
}

type AgentDisclosureProps = React.ComponentProps<"div"> & {
  status: AgentStatus
  /** Folds the body once the work finishes cleanly, unless opened by hand. */
  collapseOnComplete?: boolean
  /** Opens the body when it turns true: the work needs the person. */
  openWhen?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function AgentDisclosure({
  status,
  collapseOnComplete = false,
  openWhen = false,
  open,
  defaultOpen = true,
  onOpenChange,
  className,
  ...props
}: AgentDisclosureProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [isOpenedByHand, setOpenedByHand] = React.useState(false)
  const previousStatusRef = React.useRef(status)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const panelRef = React.useRef<HTMLDivElement>(null)
  const triggerId = React.useId()
  const panelId = React.useId()

  // Fold before paint when the status settles, so the closed frame is the
  // first one shown after the work finishes.
  React.useLayoutEffect(() => {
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

  const wantedOpenRef = React.useRef(openWhen)
  React.useLayoutEffect(() => {
    const wanted = wantedOpenRef.current
    wantedOpenRef.current = openWhen
    if (openWhen && !wanted && !isOpen) setOpen(true)
  }, [openWhen, isOpen, setOpen])

  // Focus inside a body that folds moves to its header, never to the page.
  React.useLayoutEffect(() => {
    if (isOpen) return
    if (!panelRef.current?.contains(document.activeElement)) return
    triggerRef.current?.focus()
  }, [isOpen])

  const toggle = React.useCallback(() => {
    if (!isOpen) setOpenedByHand(true)
    setOpen(!isOpen)
  }, [isOpen, setOpen])

  const context = React.useMemo(
    () => ({ isOpen, toggle, triggerId, panelId, triggerRef, panelRef }),
    [isOpen, toggle, triggerId, panelId]
  )

  return (
    <AgentDisclosureContext.Provider value={context}>
      <div
        data-status={status}
        data-open={isOpen ? "" : undefined}
        data-settled={isAgentStatusSettled(status) ? "" : undefined}
        className={cn("cn-agent-disclosure flex flex-col", className)}
        {...props}
      />
    </AgentDisclosureContext.Provider>
  )
}

function AgentDisclosureTrigger({
  className,
  onClick,
  ...props
}: React.ComponentProps<"button">) {
  const { isOpen, toggle, triggerId, panelId, triggerRef } =
    useAgentDisclosure()
  return (
    <button
      ref={triggerRef}
      id={triggerId}
      type="button"
      aria-expanded={isOpen}
      aria-controls={panelId}
      className={cn(
        "cn-agent-disclosure-trigger flex min-w-0 items-center text-start",
        className
      )}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) toggle()
      }}
      {...props}
    />
  )
}

/**
 * The chevron that turns with the fold. A card's points down from its far
 * end; a line's (`direction="end"`) follows its words and points on.
 */
function AgentDisclosureChevron({
  direction = "down",
  className,
  ...props
}: React.ComponentProps<"svg"> & { direction?: "down" | "end" }) {
  if (direction === "end") {
    return (
      <IconPlaceholder
        aria-hidden
        className={cn(
          "cn-agent-disclosure-chevron cn-agent-disclosure-chevron-end shrink-0",
          className
        )}
        lucide="ChevronRightIcon"
        tabler="IconChevronRight"
        hugeicons="ArrowRight01Icon"
        phosphor="CaretRightIcon"
        remixicon="RiArrowRightSLine"
        {...props}
      />
    )
  }
  return (
    <IconPlaceholder
      aria-hidden
      className={cn("cn-agent-disclosure-chevron shrink-0", className)}
      lucide="ChevronDownIcon"
      tabler="IconChevronDown"
      hugeicons="ArrowDown01Icon"
      phosphor="CaretDownIcon"
      remixicon="RiArrowDownSLine"
      {...props}
    />
  )
}

function AgentDisclosurePanel({
  className,
  children,
  ref,
  ...props
}: React.ComponentProps<"div">) {
  const { isOpen, triggerId, panelId, panelRef } = useAgentDisclosure()
  // The disclosure keeps its own ref to the panel (the fold's timing and
  // focus read it) alongside any ref a part built on it passes.
  const setRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      panelRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [panelRef, ref]
  )
  return (
    <div
      ref={setRef}
      id={panelId}
      role="region"
      aria-labelledby={triggerId}
      inert={!isOpen}
      data-open={isOpen ? "" : undefined}
      className={cn("cn-agent-disclosure-panel grid", className)}
      {...props}
    >
      <div className="cn-agent-disclosure-panel-inner min-h-0 overflow-hidden">
        {children}
      </div>
    </div>
  )
}

export {
  AGENT_STATUS_LABELS,
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentDisclosure,
  useAgentDuration,
  useControllable,
}
