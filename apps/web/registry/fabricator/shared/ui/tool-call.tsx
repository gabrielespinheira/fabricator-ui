"use client"

// Tool Call: a tool the agent ran, as a sentence in the reply. The line says
// the work in words, shimmering while it runs, then what came of it: "6
// passed", or one red "failed". Everything else waits behind it: the tool's
// name and time, what it was given and what it printed, nested calls, or a
// question for the person. It stays one line until someone opens it, so a run
// never opens and folds under the reader. Consecutive calls share one line
// that says what they did, and there each call gets its icon.
//
// Pass `title` for the ready-made header, or leave it out and compose
// ToolCallHeader and ToolCallContent from the parts.
import * as React from "react"
import { cn } from "cn"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/bases/__base__/lib/agent-status-model"
import {
  getAnsiLines,
  hasAnsi,
  stripAnsi,
} from "@/registry/bases/__base__/lib/ansi-model"
import {
  getToolCallArguments,
  getToolCallGroupSummary,
  getToolCallGroupWindow,
  getToolCallMark,
  getToolCallTarget,
  getToolOutputTail,
  type ToolCallApproval as ToolCallApprovalState,
  type ToolCallKind,
  type ToolCallTargetKind,
} from "@/registry/bases/__base__/lib/tool-call-model"
import {
  AGENT_STATUS_LABELS,
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentDisclosure,
  useAgentDuration,
} from "@/registry/bases/__base__/ui/agent-status"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
} from "@/registry/bases/__base__/ui/syntax-highlight"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// One icon per kind of work, shared by every AI component that names work:
// a list of calls, a composed line, a group's mark. Thinking is a brain, the
// web a globe and a request the exchange.
const TOOL_CALL_ICONS: Record<ToolCallKind, React.ReactNode> = {
  terminal: (
    <IconPlaceholder
      lucide="SquareTerminalIcon"
      tabler="IconTerminal2"
      hugeicons="ComputerTerminal01Icon"
      phosphor="TerminalWindowIcon"
      remixicon="RiTerminalBoxLine"
    />
  ),
  request: (
    <IconPlaceholder
      lucide="ArrowLeftRightIcon"
      tabler="IconArrowsLeftRight"
      hugeicons="ArrowDataTransferHorizontalIcon"
      phosphor="ArrowsLeftRightIcon"
      remixicon="RiArrowLeftRightLine"
    />
  ),
  read: (
    <IconPlaceholder
      lucide="FileTextIcon"
      tabler="IconFileDescription"
      hugeicons="File01Icon"
      phosphor="FileTextIcon"
      remixicon="RiFileTextLine"
    />
  ),
  edit: (
    <IconPlaceholder
      lucide="FilePenLineIcon"
      tabler="IconFilePencil"
      hugeicons="FileEditIcon"
      phosphor="PencilSimpleLineIcon"
      remixicon="RiFileEditLine"
    />
  ),
  search: (
    <IconPlaceholder
      lucide="TextSearchIcon"
      tabler="IconFileSearch"
      hugeicons="FileSearchIcon"
      phosphor="MagnifyingGlassIcon"
      remixicon="RiFileSearchLine"
    />
  ),
  web: (
    <IconPlaceholder
      lucide="GlobeIcon"
      tabler="IconWorld"
      hugeicons="GlobeIcon"
      phosphor="GlobeIcon"
      remixicon="RiGlobalLine"
    />
  ),
  agent: (
    <IconPlaceholder
      lucide="BotIcon"
      tabler="IconRobot"
      hugeicons="RoboticIcon"
      phosphor="RobotIcon"
      remixicon="RiRobot2Line"
    />
  ),
  mcp: (
    <IconPlaceholder
      lucide="PlugIcon"
      tabler="IconPlug"
      hugeicons="PlugSocketIcon"
      phosphor="PlugIcon"
      remixicon="RiPlugLine"
    />
  ),
  thinking: (
    <IconPlaceholder
      lucide="BrainIcon"
      tabler="IconBrain"
      hugeicons="AiBrain01Icon"
      phosphor="BrainIcon"
      remixicon="RiBrainLine"
    />
  ),
  custom: (
    <IconPlaceholder
      lucide="WrenchIcon"
      tabler="IconTool"
      hugeicons="Wrench01Icon"
      phosphor="WrenchIcon"
      remixicon="RiToolsLine"
    />
  ),
}

const approvalIcon = (
  <IconPlaceholder
    lucide="ShieldAlertIcon"
    tabler="IconShieldExclamation"
    hugeicons="SecurityWarningIcon"
    phosphor="ShieldWarningIcon"
    remixicon="RiShieldLine"
  />
)

/** A kind's icon alone, as calls draw it: for counts and lists of work. */
function ToolCallKindIcon({ kind }: { kind: ToolCallKind }) {
  return <>{TOOL_CALL_ICONS[kind]}</>
}

type ToolCallContextValue = {
  /** The header is composed from the parts, so each shows where it's put. */
  isComposed: boolean
  status: AgentStatus
  approval?: ToolCallApprovalState
  kind: ToolCallKind
  icon?: React.ReactNode
  server?: string
  startedAt?: number
  endedAt?: number
  isCollapsible: boolean
  onStop?: () => void
  onRetry?: () => void
}

const ToolCallContext = React.createContext<ToolCallContextValue | null>(null)
const ToolCallGroupContext = React.createContext(false)

function useToolCall() {
  const context = React.useContext(ToolCallContext)
  if (!context) throw new Error("Tool Call parts must be inside ToolCall.")
  return context
}

/** Whether the call's words should shimmer: it works, and nobody is asked. */
function isToolCallLive(status: AgentStatus, approval?: ToolCallApprovalState) {
  return (
    (status === "running" || status === "pending") && approval !== "requested"
  )
}

function hasChildOfType(children: React.ReactNode, type: unknown) {
  return React.Children.toArray(children).some(
    (child) => React.isValidElement(child) && child.type === type
  )
}

type ToolCallProps = Omit<React.ComponentProps<"div">, "title"> & {
  status: AgentStatus
  /**
   * What the call does, in words: "Running accessibility tests", or a
   * ToolCallPhrase. Leave it out to compose the header from the parts.
   */
  title?: React.ReactNode
  /** Sets the leading icon and the words in a group. */
  kind?: ToolCallKind
  /** Replaces the kind's icon. */
  icon?: React.ReactNode
  /** The tool's own name, in monospace, in the body: `terminal.run`, `grep`. */
  tool?: string
  /** The MCP server the call went through, in the body: "GitHub". */
  server?: string
  /** More about the call, in the body, such as a method and a path. */
  meta?: React.ReactNode
  /** What came of it, after the words: "6 passed", "Exit 1", "200". */
  result?: React.ReactNode
  /** What a long call reports while it runs: "Uploading 3 of 5". */
  progress?: React.ReactNode
  /** Where the person's permission stands, for a call that needs it. */
  approval?: ToolCallApprovalState
  /** When the call started, in epoch milliseconds; the duration ticks from it. */
  startedAt?: number
  /** When the call settled; stops the duration. */
  endedAt?: number
  /** Shows Stop while the call runs. */
  onStop?: () => void
  /** Shows Retry once the call failed. */
  onRetry?: () => void
  /** Folds the body once the call succeeds, unless it was opened by hand. */
  collapseOnComplete?: boolean
  open?: boolean
  /** Closed unless set, or while the call asks for permission. */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function ToolCall({
  status,
  title,
  kind = "custom",
  icon,
  tool,
  server,
  meta,
  result,
  progress,
  approval,
  startedAt,
  endedAt,
  onStop,
  onRetry,
  collapseOnComplete = true,
  open,
  defaultOpen = approval === "requested",
  onOpenChange,
  className,
  children,
  ...props
}: ToolCallProps) {
  const isInGroup = React.useContext(ToolCallGroupContext)
  const isComposed = title === undefined
  const isCollapsible = isComposed
    ? hasChildOfType(children, ToolCallContent)
    : React.Children.count(children) > 0

  const context = React.useMemo(
    () => ({
      isComposed,
      status,
      approval,
      kind,
      icon,
      server,
      startedAt,
      endedAt,
      isCollapsible,
      onStop,
      onRetry,
    }),
    [
      isComposed,
      status,
      approval,
      kind,
      icon,
      server,
      startedAt,
      endedAt,
      isCollapsible,
      onStop,
      onRetry,
    ]
  )

  return (
    <AgentDisclosure
      data-slot="tool-call"
      data-kind={kind}
      data-approval={approval}
      data-in-group={isInGroup ? "" : undefined}
      status={status}
      // A question for the person stays in view until it's answered.
      collapseOnComplete={collapseOnComplete && approval !== "requested"}
      openWhen={approval === "requested"}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      className={cn("cn-tool-call @container/tool-call", className)}
      {...props}
    >
      <ToolCallContext.Provider value={context}>
        {isComposed ? (
          children
        ) : (
          <>
            <ToolCallHeader>
              {isInGroup ? <ToolCallIcon persistent /> : null}
              {React.isValidElement(title) && title.type === ToolCallPhrase ? (
                title
              ) : (
                <ToolCallTitle>{title}</ToolCallTitle>
              )}
              {progress ? (
                <ToolCallProgress>{progress}</ToolCallProgress>
              ) : null}
              <ToolCallStatus result={result} />
            </ToolCallHeader>
            {isCollapsible ? (
              <ToolCallContent>
                <ToolCallDetails tool={tool} server={server} meta={meta} />
                {children}
              </ToolCallContent>
            ) : null}
          </>
        )}
        <span className="sr-only" aria-live="polite">
          {isAgentStatusSettled(status) ? AGENT_STATUS_LABELS[status] : ""}
        </span>
      </ToolCallContext.Provider>
    </AgentDisclosure>
  )
}

type ToolCallHeaderProps = React.ComponentProps<"div"> & {
  /**
   * The words hold links of their own, so the fold's button lies under them
   * instead of around them. This names it.
   */
  linkedLabel?: string
  /** Buttons after the row, outside its fold button. */
  actions?: React.ReactNode
}

/**
 * The line. With a body it is the fold's button, only as wide as its words,
 * and its chevron follows them. Stop comes after it while the call runs.
 */
function ToolCallHeader({
  linkedLabel,
  actions,
  className,
  children,
  ...props
}: ToolCallHeaderProps) {
  const { status, isCollapsible, onStop } = useToolCall()
  const { isOpen } = useAgentDisclosure()
  const isRunning = status === "running" || status === "pending"
  return (
    <div
      data-slot="tool-call-header"
      data-collapsible={isCollapsible ? "" : undefined}
      className={cn("cn-tool-call-header flex min-w-0 items-center", className)}
      {...props}
    >
      {isCollapsible && linkedLabel !== undefined ? (
        <div className="cn-agent-line cn-tool-call-trigger cn-tool-call-linked relative flex min-w-0 items-center">
          <AgentDisclosureTrigger
            aria-label={linkedLabel}
            className="cn-tool-call-linked-trigger absolute inset-0"
          />
          {children}
          <AgentDisclosureChevron
            direction="end"
            data-open={isOpen ? "" : undefined}
            className="cn-tool-call-linked-chevron"
          />
        </div>
      ) : isCollapsible ? (
        <AgentDisclosureTrigger className="cn-agent-line cn-tool-call-trigger">
          {children}
          <AgentDisclosureChevron direction="end" />
        </AgentDisclosureTrigger>
      ) : (
        <div className="cn-agent-line cn-tool-call-trigger flex min-w-0 items-center">
          {children}
        </div>
      )}
      {onStop ? (
        <button
          type="button"
          data-slot="tool-call-stop"
          data-shown={isRunning ? "" : undefined}
          aria-label="Stop"
          inert={!isRunning}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon-xs" }),
            "cn-tool-call-stop shrink-0"
          )}
          onClick={onStop}
        >
          <IconPlaceholder
            lucide="SquareIcon"
            tabler="IconPlayerStopFilled"
            hugeicons="StopIcon"
            phosphor="StopIcon"
            remixicon="RiStopFill"
          />
        </button>
      ) : null}
      {actions}
    </div>
  )
}

type ToolCallIconProps = React.ComponentProps<"span"> & {
  /** Keeps the kind's icon whatever the state, for a list of calls. */
  persistent?: boolean
}

/**
 * The leading 16px slot: the kind's icon, or while it matters the state
 * (waiting, running, failed, asking). Each mark is its own element, so a
 * change pops in rather than swapping in place.
 */
function ToolCallIcon({
  persistent = false,
  className,
  children,
  ...props
}: ToolCallIconProps) {
  const { status, approval, kind, icon, server } = useToolCall()
  const mark = persistent ? "kind" : getToolCallMark(status, approval)
  if (mark === "approval") {
    return (
      <span
        key="approval"
        role="img"
        aria-label="Needs approval"
        data-slot="tool-call-icon"
        data-mark="approval"
        className={cn("cn-tool-call-icon flex shrink-0", className)}
        {...props}
      >
        {approvalIcon}
      </span>
    )
  }
  if (mark !== "kind") {
    return (
      <AgentStatusIcon
        key={mark}
        status={mark}
        data-mark="status"
        className={cn("cn-tool-call-icon", className)}
      />
    )
  }
  return (
    <span
      key="kind"
      aria-hidden
      data-slot="tool-call-icon"
      data-mark="kind"
      className={cn("cn-tool-call-icon flex shrink-0", className)}
      {...props}
    >
      {children ??
        icon ??
        (kind === "mcp" && server ? (
          <span className="cn-tool-call-monogram flex items-center justify-center">
            {server.charAt(0).toUpperCase()}
          </span>
        ) : (
          TOOL_CALL_ICONS[kind]
        ))}
    </span>
  )
}

/** The work in words. It shimmers while the call works, unless it asks. */
function ToolCallTitle({ className, ...props }: React.ComponentProps<"span">) {
  const { status, approval } = useToolCall()
  return (
    <span
      data-slot="tool-call-title"
      data-status={status}
      data-live={isToolCallLive(status, approval) ? "" : undefined}
      className={cn(
        "cn-agent-line-text cn-tool-call-title min-w-0 truncate",
        isToolCallLive(status, approval) && "motion-shimmer",
        className
      )}
      {...props}
    />
  )
}

type ToolCallPhraseProps = Omit<React.ComponentProps<"span">, "children"> & {
  /** What it does, in the tense of its status: "Reading", "Read". */
  verb: React.ReactNode
  /** What it did it to, usually a ToolCallTarget. */
  target?: React.ReactNode
  /** A short aside after the target: "+12 −3", "12 results". */
  suffix?: React.ReactNode
}

/**
 * The work as a sentence: a quiet verb, then what it touched set the way
 * that thing reads best. Only the verb shimmers, so the target stays legible.
 */
function ToolCallPhrase({
  verb,
  target,
  suffix,
  className,
  ...props
}: ToolCallPhraseProps) {
  const { status, approval } = useToolCall()
  const isLive = isToolCallLive(status, approval)
  return (
    <span
      data-slot="tool-call-phrase"
      data-status={status}
      className={cn("cn-tool-call-phrase flex min-w-0 items-center", className)}
      {...props}
    >
      <span
        data-slot="tool-call-verb"
        data-live={isLive ? "" : undefined}
        className={cn(
          "cn-agent-line-text cn-tool-call-verb shrink-0",
          isLive && "motion-shimmer"
        )}
      >
        {verb}
      </span>
      {target}
      {suffix ? (
        <span
          data-slot="tool-call-suffix"
          className="cn-tool-call-suffix min-w-0 truncate"
        >
          {suffix}
        </span>
      ) : null}
    </span>
  )
}

type ToolCallTargetProps = Omit<React.ComponentProps<"span">, "children"> & {
  /** How it reads: a file by name then folder, a command, a URL, a quote. */
  kind?: ToolCallTargetKind
  value: string
}

/** What a call acted on: the part that names it first, the rest quieter. */
function ToolCallTarget({
  kind = "text",
  value,
  className,
  ...props
}: ToolCallTargetProps) {
  const { primary, secondary } = getToolCallTarget(kind, value)
  return (
    <span
      data-slot="tool-call-target"
      data-kind={kind}
      title={value}
      className={cn("cn-tool-call-target flex min-w-0 items-center", className)}
      {...props}
    >
      <span className="cn-tool-call-target-primary min-w-0 truncate">
        {primary}
      </span>
      {secondary ? (
        <span className="cn-tool-call-target-secondary min-w-0 truncate">
          {secondary}
        </span>
      ) : null}
    </span>
  )
}

/** The tool's own name, in monospace. It gives way first on a narrow line. */
function ToolCallTool({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="tool-call-tool"
      className={cn(
        "cn-tool-call-tool min-w-0 shrink-[50] truncate",
        className
      )}
      {...props}
    />
  )
}

/** The MCP server a call went through. */
function ToolCallServer({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="tool-call-server"
      className={cn("cn-tool-call-server shrink-0", className)}
      {...props}
    />
  )
}

/** What a long call reports while it runs; it gives way first. */
function ToolCallProgress({
  className,
  ...props
}: React.ComponentProps<"span">) {
  const { status } = useToolCall()
  if (status !== "running") return null
  return (
    <span
      data-slot="tool-call-progress"
      className={cn(
        "cn-tool-call-progress min-w-0 shrink-[3] truncate",
        className
      )}
      {...props}
    />
  )
}

type ToolCallStatusProps = React.ComponentProps<"span"> & {
  /** Beside the duration: "Exit 1", "200", "12 passed". */
  result?: React.ReactNode
}

/**
 * What came of the call, after its words: the approval it waits on, any
 * counts, its result, and "failed" in red when it has none. A composed
 * header's shows the live duration too; a ready-made one keeps it in the body.
 */
function ToolCallStatus({
  result,
  className,
  children,
  ...props
}: ToolCallStatusProps) {
  const { isComposed, status, approval, startedAt, endedAt } = useToolCall()
  const duration = useAgentDuration(isComposed ? startedAt : undefined, endedAt)
  const outcome = result ?? (status === "error" && !children ? "failed" : null)
  const items = [
    approval === "requested" ? (
      <span key="approval" className="cn-tool-call-approval-label">
        Needs approval
      </span>
    ) : approval === "denied" ? (
      <span key="approval" className="cn-tool-call-approval-label">
        Denied
      </span>
    ) : null,
    children ? (
      <React.Fragment key="children">{children}</React.Fragment>
    ) : null,
    outcome ? <span key="result">{outcome}</span> : null,
    duration ? (
      <span key="duration" className="cn-tool-call-duration">
        {duration}
      </span>
    ) : null,
  ].filter(Boolean)
  const isSettled = isAgentStatusSettled(status)
  if (items.length === 0) {
    // Nothing to see, so nothing that takes a gap in the row.
    return isSettled && status !== "error" ? (
      <span data-slot="tool-call-status" className="sr-only">
        {AGENT_STATUS_LABELS[status]}
      </span>
    ) : null
  }
  return (
    <span
      data-slot="tool-call-status"
      data-status={status}
      data-approval={approval}
      className={cn(
        "cn-agent-line-result cn-tool-call-status flex shrink-0 items-center",
        className
      )}
      {...props}
    >
      {isSettled && status !== "error" ? (
        <span className="sr-only">{AGENT_STATUS_LABELS[status]}</span>
      ) : null}
      {items}
    </span>
  )
}

/**
 * The call's particulars, first in its body: the tool's name, the server it
 * went through, what else the app says about it and how long it took.
 */
function ToolCallDetails({
  tool,
  server,
  meta,
}: {
  tool?: string
  server?: string
  meta?: React.ReactNode
}) {
  const { startedAt, endedAt } = useToolCall()
  const duration = useAgentDuration(startedAt, endedAt)
  const items = [
    tool ? <ToolCallTool key="tool">{tool}</ToolCallTool> : null,
    server ? <ToolCallServer key="server">{server}</ToolCallServer> : null,
    meta ? (
      <span
        key="meta"
        data-slot="tool-call-meta"
        className="cn-tool-call-meta flex min-w-0 items-center"
      >
        {meta}
      </span>
    ) : null,
    duration ? (
      <span key="duration" className="cn-tool-call-duration">
        {duration}
      </span>
    ) : null,
  ].filter(Boolean)
  if (items.length === 0) return null
  return (
    <div
      data-slot="tool-call-details"
      className="cn-tool-call-details flex min-w-0 flex-wrap items-center"
    >
      {items}
    </div>
  )
}

type ToolCallResultProps = React.ComponentProps<"span"> & {
  /** Colours the text, never the row: "3 failed", "destructive". */
  tone?: "default" | "success" | "warning" | "error"
}

/** A short outcome for the end of the row: "12 passed", "+12 −3". */
function ToolCallResult({
  tone = "default",
  className,
  ...props
}: ToolCallResultProps) {
  return (
    <span
      data-slot="tool-call-result"
      data-tone={tone}
      className={cn("cn-tool-call-result", className)}
      {...props}
    />
  )
}

/**
 * Whether a folded body keeps its children: until the fold has played, then
 * not, so a long chain of folded calls holds no DOM for its bodies. The same
 * rule as TraceCollapsibleContent.
 */
function useBodyMounted() {
  const { isOpen, panelRef } = useAgentDisclosure()
  const [isMounted, setMounted] = React.useState(isOpen)

  if (isOpen && !isMounted) setMounted(true)

  React.useEffect(() => {
    if (isOpen || !isMounted) return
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
  }, [isOpen, isMounted, panelRef])

  return isMounted
}

/** The body, under the title. Retry follows it once the call failed. */
function ToolCallContent({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const { status, onRetry } = useToolCall()
  const isMounted = useBodyMounted()
  return (
    <AgentDisclosurePanel className="cn-agent-line-panel">
      <div
        data-slot="tool-call-body"
        className={cn("cn-tool-call-body flex flex-col", className)}
        {...props}
      >
        {isMounted ? children : null}
        {isMounted && onRetry && status === "error" ? (
          <div className="cn-tool-call-actions flex flex-wrap items-center">
            <button
              type="button"
              data-slot="tool-call-retry"
              className={cn(
                buttonVariants({ variant: "ghost", size: "xs" }),
                "cn-tool-call-show-all"
              )}
              onClick={onRetry}
            >
              Run again
            </button>
          </div>
        ) : null}
      </div>
    </AgentDisclosurePanel>
  )
}

type ToolCallOutputProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Everything the tool printed so far. */
  output: string
  /** A language for the colours. Shell output by default. */
  language?: string
  /** Shows only the last lines, with a button that shows the rest. */
  maxLines?: number
  /** Draws a caret where the next output lands. While the call runs by default. */
  streaming?: boolean
  /** Says the output was cut before it reached you: true, or your own words. */
  truncated?: React.ReactNode
}

/** The output as it streams: follows the end unless the person scrolled up. */
function ToolCallOutput({
  output,
  language = "bash",
  maxLines,
  streaming,
  truncated,
  className,
  ...props
}: ToolCallOutputProps) {
  const toolCall = React.useContext(ToolCallContext)
  const isStreaming = streaming ?? toolCall?.status === "running"
  const [isExpanded, setIsExpanded] = React.useState(false)
  const contentRef = React.useRef<HTMLPreElement>(null)
  const isFollowingRef = React.useRef(true)
  // A terminal's own colours win over the ones Bash would give its words.
  const terminal = React.useMemo(
    () =>
      hasAnsi(output)
        ? { text: stripAnsi(output), lines: getAnsiLines(output) }
        : undefined,
    [output]
  )
  const text = terminal?.text ?? output
  const tail = getToolOutputTail(text, isExpanded ? undefined : maxLines)
  const isEmpty = text.trim() === ""
  React.useLayoutEffect(() => {
    const content = contentRef.current
    if (!content || !isFollowingRef.current) return
    content.scrollTop = content.scrollHeight
  }, [tail.text])

  return (
    <div
      data-slot="tool-call-output"
      className={cn("cn-tool-call-output flex flex-col", className)}
      {...props}
    >
      {isEmpty && isStreaming ? (
        <p
          data-slot="tool-call-output-waiting"
          className="cn-tool-call-output-waiting flex items-center"
        >
          <span aria-hidden className="cn-tool-call-caret" />
          <span className="motion-shimmer">Waiting for output</span>
        </p>
      ) : (
        <SyntaxHighlight
          variant="well"
          code={tail.text}
          tokenizedLines={
            tail.hiddenLines > 0
              ? terminal?.lines.slice(tail.hiddenLines)
              : terminal?.lines
          }
          language={language}
        >
          <SyntaxHighlightContent
            ref={contentRef}
            role="log"
            aria-live="off"
            aria-label="Output"
            wrap
            streaming={isStreaming}
            className="cn-tool-call-output-content"
            onScroll={(event) => {
              const content = event.currentTarget
              isFollowingRef.current =
                content.scrollHeight -
                  content.scrollTop -
                  content.clientHeight <
                8
            }}
          />
          <SyntaxHighlightCopy value={text} aria-label="Copy output" />
        </SyntaxHighlight>
      )}
      {tail.hiddenLines > 0 ? (
        <button
          type="button"
          data-slot="tool-call-show-all"
          className={cn(
            buttonVariants({ variant: "ghost", size: "xs" }),
            "cn-tool-call-show-all self-start"
          )}
          onClick={() => setIsExpanded(true)}
        >
          Show all {tail.totalLines} lines
        </button>
      ) : null}
      {truncated ? (
        <p data-slot="tool-call-truncated" className="cn-tool-call-note">
          {truncated === true
            ? "The output was longer than the tool keeps, so it's cut."
            : truncated}
        </p>
      ) : null}
    </div>
  )
}

type ToolCallSectionProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** A caption above the content: "Input", "Brief", "Result". */
  label?: React.ReactNode
}

/** A labelled part of the body. */
function ToolCallSection({
  label,
  className,
  children,
  ...props
}: ToolCallSectionProps) {
  return (
    <div
      data-slot="tool-call-section"
      className={cn("cn-tool-call-section flex flex-col", className)}
      {...props}
    >
      {label ? (
        <span className="cn-tool-call-section-label">{label}</span>
      ) : null}
      {children}
    </div>
  )
}

type ToolCallInputProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The arguments the tool was called with; objects print as JSON. */
  input: unknown
  /** Replaces "Input". */
  label?: React.ReactNode
  /**
   * The arguments are still arriving (the AI SDK's `input-streaming`), so a
   * string prints as it comes, with a caret at its end.
   */
  streaming?: boolean
}

function ToolCallInput({
  input,
  label = "Input",
  streaming = false,
  className,
  ...props
}: ToolCallInputProps) {
  const code =
    typeof input === "string" ? input : JSON.stringify(input, null, 2)
  return (
    <ToolCallSection
      data-slot="tool-call-input"
      label={label}
      className={className}
      {...props}
    >
      <SyntaxHighlight
        variant="well"
        code={code}
        language={typeof input === "string" ? "text" : "json"}
      >
        <SyntaxHighlightContent
          wrap
          streaming={streaming}
          className="cn-tool-call-output-content"
        />
      </SyntaxHighlight>
    </ToolCallSection>
  )
}

type ToolCallArgumentsProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The arguments by name. */
  args: unknown
  /** Replaces "Arguments". */
  label?: React.ReactNode
}

/** The arguments as label and value rows, the way an MCP call reads best. */
function ToolCallArguments({
  args,
  label = "Arguments",
  className,
  ...props
}: ToolCallArgumentsProps) {
  const rows = getToolCallArguments(args)
  if (rows.length === 0) return null
  return (
    <ToolCallSection
      data-slot="tool-call-arguments"
      label={label}
      className={className}
      {...props}
    >
      <dl className="cn-tool-call-arguments grid">
        {rows.map((row) => (
          <div key={row.key} className="cn-tool-call-argument grid">
            <dt className="cn-tool-call-argument-label">{row.label}</dt>
            <dd
              data-text={row.isText ? "" : undefined}
              className="cn-tool-call-argument-value min-w-0"
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </ToolCallSection>
  )
}

type ToolCallTextProps = React.ComponentProps<"div"> & {
  /**
   * The text is still arriving: only its last lines show, the older ones
   * fading out above them.
   */
  streaming?: boolean
}

/** Prose in the body: a sub-agent's brief or reply, or the model's thinking. */
function ToolCallText({
  streaming = false,
  className,
  children,
  ...props
}: ToolCallTextProps) {
  return (
    <div
      data-slot="tool-call-text"
      data-streaming={streaming ? "" : undefined}
      className={cn("cn-tool-call-text flex flex-col", className)}
      {...props}
    >
      <div className="cn-tool-call-text-content">{children}</div>
    </div>
  )
}

/**
 * Calls made inside this one, a sub-agent's or a group's: a list with an icon
 * each, which scrolls inside itself once it's long.
 */
function ToolCallChildren({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="tool-call-children"
      className={cn("cn-tool-call-children relative flex flex-col", className)}
      {...props}
    >
      <ToolCallGroupContext.Provider value>
        {children}
      </ToolCallGroupContext.Provider>
    </div>
  )
}

type ToolCallApprovalProps = React.ComponentProps<"div"> & {
  onApprove?: () => void
  onDeny?: () => void
  /** Shows Always allow. */
  onAlwaysAllow?: () => void
  /**
   * Points to where the question is answered (a Tool Approval in the
   * composer's place) instead of answering here.
   */
  onReview?: () => void
  approveLabel?: React.ReactNode
  alwaysAllowLabel?: React.ReactNode
  denyLabel?: React.ReactNode
  reviewLabel?: React.ReactNode
}

/**
 * The question in the body of a call that waits on the person: what it asks
 * (children), then Allow once, Always allow and Deny. With `onReview` it
 * points to the dock that answers it instead.
 */
function ToolCallApproval({
  onApprove,
  onDeny,
  onAlwaysAllow,
  onReview,
  approveLabel = "Allow once",
  alwaysAllowLabel = "Always allow",
  denyLabel = "Deny",
  reviewLabel = "Review",
  className,
  children,
  ...props
}: ToolCallApprovalProps) {
  const labelId = React.useId()
  return (
    <div
      role="group"
      aria-labelledby={children ? labelId : undefined}
      aria-label={children ? undefined : "Approval"}
      data-slot="tool-call-approval"
      className={cn("cn-tool-call-approval flex flex-col", className)}
      {...props}
    >
      {children ? (
        <div id={labelId} className="cn-tool-call-approval-text min-w-0">
          {children}
        </div>
      ) : null}
      <div className="cn-tool-call-approval-actions flex flex-wrap items-center">
        {onReview ? (
          <button
            type="button"
            data-slot="tool-call-review"
            className={cn(buttonVariants({ size: "sm" }))}
            onClick={onReview}
          >
            {reviewLabel}
            <IconPlaceholder
              data-icon="inline-end"
              lucide="ArrowDownIcon"
              tabler="IconArrowDown"
              hugeicons="ArrowDown02Icon"
              phosphor="ArrowDownIcon"
              remixicon="RiArrowDownLine"
            />
          </button>
        ) : null}
        {onApprove ? (
          <button
            type="button"
            data-slot="tool-call-approve"
            className={cn(buttonVariants({ size: "sm" }))}
            onClick={onApprove}
          >
            {approveLabel}
          </button>
        ) : null}
        {onAlwaysAllow ? (
          <button
            type="button"
            data-slot="tool-call-always-allow"
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
            onClick={onAlwaysAllow}
          >
            {alwaysAllowLabel}
          </button>
        ) : null}
        {onDeny ? (
          <button
            type="button"
            data-slot="tool-call-deny"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "cn-tool-call-deny"
            )}
            onClick={onDeny}
          >
            {denyLabel}
          </button>
        ) : null}
      </div>
    </div>
  )
}

/** A method and path for a request call's `meta`: `GET /api/deployments`. */
function ToolCallMethod({
  method,
  path,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & {
  method: string
  path?: string
}) {
  return (
    <span
      data-slot="tool-call-method"
      className={cn(
        "cn-tool-call-method-row flex min-w-0 items-center",
        className
      )}
      {...props}
    >
      <span className="cn-tool-call-method shrink-0">{method}</span>
      {path ? <span className="cn-tool-call-path truncate">{path}</span> : null}
    </span>
  )
}

type ToolCallRequestProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The body sent; objects print as JSON. */
  request?: unknown
  /** The body that came back; objects print as JSON. */
  response?: unknown
}

/** A request's bodies; a switch picks between them when there are both. */
function ToolCallRequest({
  request,
  response,
  className,
  ...props
}: ToolCallRequestProps) {
  const hasBoth = request !== undefined && response !== undefined
  const [shown, setShown] = React.useState<"response" | "request">(
    response === undefined ? "request" : "response"
  )
  const body = shown === "response" ? response : request
  const code = typeof body === "string" ? body : JSON.stringify(body, null, 2)
  return (
    <div
      data-slot="tool-call-request"
      className={cn("cn-tool-call-section flex flex-col", className)}
      {...props}
    >
      {hasBoth ? (
        <div
          role="group"
          aria-label="Body"
          className="cn-tool-call-switch flex items-center"
        >
          {(["response", "request"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={shown === value}
              className={cn(
                buttonVariants({
                  variant: shown === value ? "secondary" : "ghost",
                  size: "xs",
                })
              )}
              onClick={() => setShown(value)}
            >
              {value === "response" ? "Response" : "Request"}
            </button>
          ))}
        </div>
      ) : null}
      <SyntaxHighlight
        variant="well"
        code={code}
        language={typeof body === "string" ? "text" : "json"}
      >
        <SyntaxHighlightContent wrap className="cn-tool-call-output-content" />
      </SyntaxHighlight>
    </div>
  )
}

type ToolCallGroupProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Replaces the title in words: "Read 3 files, ran 1 command". */
  title?: React.ReactNode
  /** Detail after the title: "in registry/". */
  summary?: React.ReactNode
  /** An icon before the words, where the group is itself in a list. */
  icon?: React.ReactNode
  /**
   * While the group runs, shows only this many of its newest calls under an
   * "N earlier" counter, so a long run keeps the reply's height steady.
   */
  liveEdge?: number
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function isToolCallElement(
  child: React.ReactNode
): child is React.ReactElement<ToolCallProps> {
  return React.isValidElement(child) && child.type === ToolCall
}

/**
 * Consecutive calls under one line that says what they did; pressed, it lists
 * them. Its status is its most urgent call's, and failures show after it.
 */
function ToolCallGroup({
  title,
  summary,
  icon,
  liveEdge,
  open,
  defaultOpen = false,
  onOpenChange,
  className,
  children,
  ...props
}: ToolCallGroupProps) {
  const [isExpanded, setIsExpanded] = React.useState(false)
  const items = React.Children.toArray(children)
  const calls = items.filter(isToolCallElement)
  const group = getToolCallGroupSummary(calls.map((call) => call.props))
  const isRunning = group.status === "running" || group.status === "pending"
  const { hidden } = getToolCallGroupWindow({
    total: items.length,
    liveEdge,
    isRunning,
    isExpanded,
  })
  const isInGroup = React.useContext(ToolCallGroupContext)
  const context = React.useMemo(
    () => ({
      isComposed: false,
      status: group.status,
      approval: group.approval,
      kind: group.kind,
      icon,
      startedAt: group.startedAt,
      endedAt: group.endedAt,
      isCollapsible: true,
    }),
    [
      group.status,
      group.approval,
      group.kind,
      icon,
      group.startedAt,
      group.endedAt,
    ]
  )
  return (
    <AgentDisclosure
      data-slot="tool-call-group"
      status={group.status}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      className={cn("cn-tool-call @container/tool-call", className)}
      {...props}
    >
      <ToolCallContext.Provider value={context}>
        <ToolCallHeader>
          {icon || isInGroup ? <ToolCallIcon persistent /> : null}
          <ToolCallTitle>{title ?? group.title}</ToolCallTitle>
          {summary ? (
            <span className="cn-tool-call-summary min-w-0 truncate">
              {summary}
            </span>
          ) : null}
          <ToolCallStatus>
            {group.failed > 0 ? (
              <ToolCallResult tone="error">
                {group.failed} failed
              </ToolCallResult>
            ) : null}
          </ToolCallStatus>
        </ToolCallHeader>
        <AgentDisclosurePanel className="cn-agent-line-panel">
          <div
            data-slot="tool-call-group-body"
            className="cn-tool-call-group-body flex flex-col"
          >
            <ToolCallChildren>
              {hidden > 0 ? (
                <button
                  type="button"
                  data-slot="tool-call-earlier"
                  className="cn-tool-call-earlier flex items-center"
                  onClick={() => setIsExpanded(true)}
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
                    <span className="sr-only">
                      {hidden === 1 ? " call" : " calls"}
                    </span>
                  </span>
                </button>
              ) : null}
              {hidden > 0 ? items.slice(hidden) : children}
            </ToolCallChildren>
          </div>
        </AgentDisclosurePanel>
      </ToolCallContext.Provider>
    </AgentDisclosure>
  )
}

export {
  ToolCall,
  ToolCallApproval,
  ToolCallArguments,
  ToolCallChildren,
  ToolCallContent,
  ToolCallGroup,
  ToolCallHeader,
  ToolCallIcon,
  ToolCallInput,
  ToolCallKindIcon,
  ToolCallMethod,
  ToolCallOutput,
  ToolCallPhrase,
  ToolCallProgress,
  ToolCallRequest,
  ToolCallResult,
  ToolCallSection,
  ToolCallServer,
  ToolCallStatus,
  ToolCallTarget,
  ToolCallText,
  ToolCallTitle,
  ToolCallTool,
  type ToolCallApprovalState,
  type ToolCallKind,
}
