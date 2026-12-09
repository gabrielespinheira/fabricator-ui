"use client"

// Tool Call: a tool the agent ran, as a line in the reply rather than a card.
// The header names the work (shimmering while it runs) with the tool, its
// status and a live duration; the body streams the output in a muted well
// and folds away once the call succeeds. Failures stay open with the tail of
// the output and Retry. Consecutive calls fold under one "Ran 4 tools" line.
import * as React from "react"
import { cn } from "cn"

import {
  isAgentStatusSettled,
  type AgentStatus,
} from "@/registry/bases/__base__/lib/agent-status-model"
import {
  getToolCallGroupStatus,
  getToolOutputTail,
} from "@/registry/bases/__base__/lib/tool-call-model"
import {
  AGENT_STATUS_LABELS,
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentDuration,
} from "@/registry/bases/__base__/ui/agent-status"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
} from "@/registry/bases/__base__/ui/syntax-highlight"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type ToolCallKind = "terminal" | "request" | "custom"

const TOOL_CALL_ICONS: Record<
  Exclude<ToolCallKind, "custom">,
  React.ReactNode
> = {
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
      lucide="GlobeIcon"
      tabler="IconWorld"
      hugeicons="Globe02Icon"
      phosphor="GlobeIcon"
      remixicon="RiGlobalLine"
    />
  ),
}

const customIcon = (
  <IconPlaceholder
    lucide="WrenchIcon"
    tabler="IconTool"
    hugeicons="Wrench01Icon"
    phosphor="WrenchIcon"
    remixicon="RiToolsLine"
  />
)

const ToolCallGroupContext = React.createContext(false)

type ToolCallProps = Omit<React.ComponentProps<"div">, "title"> & {
  status: AgentStatus
  /** What the call does, in words: "Running accessibility tests". */
  title: React.ReactNode
  /** Sets the leading icon: a terminal, a globe, or `icon` for anything else. */
  kind?: ToolCallKind
  /** The leading icon of a `custom` call. A wrench when left out. */
  icon?: React.ReactNode
  /** The tool's own name, in monospace: `terminal.run`, `grep`. */
  tool?: string
  /** Extra detail after the tool name, such as a method and a path. */
  meta?: React.ReactNode
  /** Beside the duration once it settles: "Exit 1", "200". */
  result?: React.ReactNode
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
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function ToolCall({
  status,
  title,
  kind = "custom",
  icon,
  tool,
  meta,
  result,
  startedAt,
  endedAt,
  onStop,
  onRetry,
  collapseOnComplete = true,
  open,
  defaultOpen = true,
  onOpenChange,
  className,
  children,
  ...props
}: ToolCallProps) {
  const isInGroup = React.useContext(ToolCallGroupContext)
  const duration = useAgentDuration(startedAt, endedAt)
  const hasBody = React.Children.count(children) > 0
  const isRunning = status === "running" || status === "pending"
  const leading =
    kind === "custom" ? (icon ?? customIcon) : TOOL_CALL_ICONS[kind]

  const heading = (
    <>
      <span aria-hidden className="cn-tool-call-icon flex shrink-0">
        {leading}
      </span>
      <span
        data-slot="tool-call-title"
        data-status={status}
        className={cn(
          "cn-tool-call-title min-w-0 truncate",
          isRunning && "shimmer"
        )}
      >
        {title}
      </span>
      {tool ? (
        <span data-slot="tool-call-tool" className="cn-tool-call-tool shrink-0">
          {tool}
        </span>
      ) : null}
      {meta ? (
        <span
          data-slot="tool-call-meta"
          className="cn-tool-call-meta flex min-w-0 items-center"
        >
          {meta}
        </span>
      ) : null}
    </>
  )

  const end = (
    <span
      data-slot="tool-call-status"
      data-status={status}
      className="cn-tool-call-status ms-auto flex shrink-0 items-center"
    >
      <AgentStatusIcon status={status} />
      {result ? <span>{result}</span> : null}
      {result && duration ? <span aria-hidden>·</span> : null}
      {duration ? (
        <span className="cn-tool-call-duration tabular-nums">
          {status === "cancelled" ? `after ${duration}` : duration}
        </span>
      ) : null}
    </span>
  )

  const stop =
    onStop && isRunning ? (
      <button
        type="button"
        data-slot="tool-call-stop"
        aria-label="Stop"
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon-xs" }),
          "cn-tool-call-action"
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
    ) : null

  return (
    <AgentDisclosure
      data-slot="tool-call"
      data-kind={kind}
      data-in-group={isInGroup ? "" : undefined}
      status={status}
      collapseOnComplete={collapseOnComplete}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      className={cn("cn-tool-call @container/tool-call", className)}
      {...props}
    >
      <div
        data-slot="tool-call-header"
        className="cn-tool-call-header flex min-w-0 items-center"
      >
        {hasBody ? (
          <AgentDisclosureTrigger className="cn-tool-call-trigger flex-1">
            {heading}
            {end}
            <AgentDisclosureChevron />
          </AgentDisclosureTrigger>
        ) : (
          <div className="cn-tool-call-trigger flex min-w-0 flex-1 items-center">
            {heading}
            {end}
          </div>
        )}
        {stop}
      </div>
      {hasBody ? (
        <AgentDisclosurePanel>
          <div
            data-slot="tool-call-body"
            className="cn-tool-call-body flex flex-col"
          >
            {children}
            {onRetry && status === "error" ? (
              <div className="cn-tool-call-actions flex flex-wrap items-center">
                <button
                  type="button"
                  data-slot="tool-call-retry"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" })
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
              </div>
            ) : null}
          </div>
        </AgentDisclosurePanel>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {isAgentStatusSettled(status) ? AGENT_STATUS_LABELS[status] : ""}
      </span>
    </AgentDisclosure>
  )
}

type ToolCallOutputProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Everything the tool printed so far. */
  output: string
  /** A language for the colours. Shell output by default. */
  language?: string
  /** Shows only the last lines, with a button that shows the rest. */
  maxLines?: number
}

/** The output as it streams: follows the end unless the person scrolled up. */
function ToolCallOutput({
  output,
  language = "bash",
  maxLines,
  className,
  ...props
}: ToolCallOutputProps) {
  const [isExpanded, setIsExpanded] = React.useState(false)
  const contentRef = React.useRef<HTMLPreElement>(null)
  const isFollowingRef = React.useRef(true)
  const tail = getToolOutputTail(output, isExpanded ? undefined : maxLines)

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
      <SyntaxHighlight
        code={tail.text}
        language={language}
        className="cn-tool-call-output-code relative"
      >
        <SyntaxHighlightContent
          ref={contentRef}
          role="log"
          aria-live="off"
          aria-label="Output"
          wrap
          className="cn-tool-call-output-content"
          onScroll={(event) => {
            const content = event.currentTarget
            isFollowingRef.current =
              content.scrollHeight - content.scrollTop - content.clientHeight <
              8
          }}
        />
        <SyntaxHighlightCopy
          value={output}
          aria-label="Copy output"
          className="cn-tool-call-copy absolute"
        />
      </SyntaxHighlight>
      {tail.hiddenLines > 0 ? (
        <button
          type="button"
          data-slot="tool-call-show-all"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "cn-tool-call-show-all self-start"
          )}
          onClick={() => setIsExpanded(true)}
        >
          Show all {tail.totalLines} lines
        </button>
      ) : null}
    </div>
  )
}

type ToolCallInputProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The arguments the tool was called with; objects print as JSON. */
  input: unknown
}

function ToolCallInput({ input, className, ...props }: ToolCallInputProps) {
  const code =
    typeof input === "string" ? input : JSON.stringify(input, null, 2)
  return (
    <div
      data-slot="tool-call-input"
      className={cn("cn-tool-call-section flex flex-col", className)}
      {...props}
    >
      <span className="cn-tool-call-section-label">Input</span>
      <SyntaxHighlight
        code={code}
        language={typeof input === "string" ? "text" : "json"}
        className="cn-tool-call-output-code"
      >
        <SyntaxHighlightContent wrap className="cn-tool-call-output-content" />
      </SyntaxHighlight>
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
        code={code}
        language={typeof body === "string" ? "text" : "json"}
        className="cn-tool-call-output-code"
      >
        <SyntaxHighlightContent wrap className="cn-tool-call-output-content" />
      </SyntaxHighlight>
    </div>
  )
}

type ToolCallGroupProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Replaces "Ran 4 tools". */
  title?: React.ReactNode
  /** Detail after the title: "read 3 files, 1 search". */
  summary?: React.ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function isToolCallElement(
  child: React.ReactNode
): child is React.ReactElement<ToolCallProps> {
  return React.isValidElement(child) && child.type === ToolCall
}

/** Consecutive calls under one line; its status is the most urgent call's. */
function ToolCallGroup({
  title,
  summary,
  open,
  defaultOpen = false,
  onOpenChange,
  className,
  children,
  ...props
}: ToolCallGroupProps) {
  const calls = React.Children.toArray(children).filter(isToolCallElement)
  const status = getToolCallGroupStatus(calls.map((call) => call.props.status))
  const count = calls.length
  const noun = count === 1 ? "tool" : "tools"
  const defaultTitle =
    status === "running" || status === "pending"
      ? `Running ${count} ${noun}`
      : `Ran ${count} ${noun}`
  return (
    <AgentDisclosure
      data-slot="tool-call-group"
      status={status}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      className={cn("cn-tool-call", className)}
      {...props}
    >
      <div
        data-slot="tool-call-header"
        className="cn-tool-call-header flex min-w-0 items-center"
      >
        <AgentDisclosureTrigger className="cn-tool-call-trigger flex-1">
          <span aria-hidden className="cn-tool-call-icon flex shrink-0">
            {customIcon}
          </span>
          <span className="cn-tool-call-title min-w-0 truncate">
            {title ?? defaultTitle}
          </span>
          {summary ? (
            <span className="cn-tool-call-summary min-w-0 truncate">
              {summary}
            </span>
          ) : null}
          <span className="cn-tool-call-status ms-auto flex shrink-0 items-center">
            <AgentStatusIcon status={status} />
          </span>
          <AgentDisclosureChevron />
        </AgentDisclosureTrigger>
      </div>
      <AgentDisclosurePanel>
        <div
          data-slot="tool-call-group-body"
          className="cn-tool-call-group-body flex flex-col"
        >
          <ToolCallGroupContext.Provider value>
            {children}
          </ToolCallGroupContext.Provider>
        </div>
      </AgentDisclosurePanel>
    </AgentDisclosure>
  )
}

export {
  ToolCall,
  ToolCallGroup,
  ToolCallInput,
  ToolCallMethod,
  ToolCallOutput,
  ToolCallRequest,
  type ToolCallKind,
}
