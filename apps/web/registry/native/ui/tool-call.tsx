import * as React from "react"
import {
  ArrowDownIcon,
  ArrowLeftRightIcon,
  BotIcon,
  BrainIcon,
  ChevronsDownIcon,
  FilePenLineIcon,
  FileTextIcon,
  GlobeIcon,
  PlugIcon,
  ShieldAlertIcon,
  SquareIcon,
  SquareTerminalIcon,
  TextSearchIcon,
  WrenchIcon,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { AccessibilityInfo, Pressable, ScrollView, View } from "react-native"
import Animated from "react-native-reanimated"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/fabricator/shared/lib/agent-status-model"
import {
  getAnsiLines,
  hasAnsi,
  stripAnsi,
} from "@/registry/fabricator/shared/lib/ansi-model"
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
} from "@/registry/fabricator/shared/lib/tool-call-model"
import {
  AGENT_STATUS_LABELS,
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentDuration,
  useAuxiliaryIconSize,
  useIconSize,
} from "@/registry/native/ui/agent-status"
import { Button } from "@/registry/native/ui/button"
import { usePulse } from "@/registry/native/ui/skeleton"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
} from "@/registry/native/ui/syntax-highlight"
import { Text, TextStyle } from "@/registry/native/ui/text"

// Tool Call: a tool the agent ran, as a sentence in the reply. The line says
// the work in words, pulsing while it runs, then what came of it: "6 passed",
// or one red "failed". Everything else waits behind it: the tool's name and
// time, what it was given and what it printed, nested calls, or a question
// for the person. It stays one line until someone opens it, so a run never
// opens and folds under the reader. Consecutive calls share one line that
// says what they did, and there each call gets its icon.
//
// Pass `title` for the ready-made header, or leave it out and compose
// ToolCallHeader and ToolCallContent from the parts.

// Text classes handed to plain-string children, which the compiler reaches
// only through cva.
const statusTextVariants = cva("cn-agent-line-result", {
  variants: {
    tone: { default: "", error: "cn-tool-call-status-text-error" },
  },
  defaultVariants: { tone: "default" },
})
const sectionLabelVariants = cva("cn-tool-call-section-label")
const approvalTextVariants = cva("cn-tool-call-approval-text-content")
const proseVariants = cva("cn-tool-call-text-content")

const KIND_ICONS: Record<
  ToolCallKind,
  React.ComponentType<{ size?: number }>
> = {
  terminal: SquareTerminalIcon,
  request: ArrowLeftRightIcon,
  read: FileTextIcon,
  edit: FilePenLineIcon,
  search: TextSearchIcon,
  web: GlobeIcon,
  agent: BotIcon,
  mcp: PlugIcon,
  thinking: BrainIcon,
  custom: WrenchIcon,
}

/** A kind's icon alone, as calls draw it: for counts and lists of work. */
function ToolCallKindIcon({
  kind,
  size,
}: {
  kind: ToolCallKind
  size?: number
}) {
  const KindIcon = KIND_ICONS[kind]
  return <KindIcon size={size} />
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
  const context = React.use(ToolCallContext)
  if (!context) throw new Error("Tool Call parts must be inside ToolCall.")
  return context
}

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

/**
 * Plain strings become text, on one line unless they're prose; anything else
 * renders as it is.
 */
function renderText(
  children: React.ReactNode,
  className: string,
  { wraps = false }: { wraps?: boolean } = {}
) {
  return typeof children === "string" || typeof children === "number" ? (
    <Text numberOfLines={wraps ? undefined : 1} className={className}>
      {children}
    </Text>
  ) : (
    children
  )
}

type ToolCallProps = Omit<React.ComponentProps<typeof View>, "children"> & {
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
  children?: React.ReactNode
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
  const isInGroup = React.use(ToolCallGroupContext)
  const isComposed = title === undefined
  const isCollapsible = isComposed
    ? hasChildOfType(children, ToolCallContent)
    : React.Children.count(children) > 0
  const label = typeof title === "string" ? title : undefined

  React.useEffect(() => {
    if (!isAgentStatusSettled(status)) return
    AccessibilityInfo.announceForAccessibility(
      label
        ? `${label}: ${AGENT_STATUS_LABELS[status]}`
        : AGENT_STATUS_LABELS[status]
    )
  }, [status, label])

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
      data-in-group={isInGroup}
      status={status}
      // A question for the person stays in view until it's answered.
      collapseOnComplete={collapseOnComplete && approval !== "requested"}
      openWhen={approval === "requested"}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      className={cn("cn-tool-call", className)}
      {...props}
    >
      <ToolCallContext value={context}>
        {isComposed ? (
          children
        ) : (
          <>
            <ToolCallHeader accessibilityLabel={label}>
              {isInGroup ? <ToolCallIcon persistent /> : null}
              {React.isValidElement(title) &&
              (title.type === ToolCallPhrase ||
                title.type === ToolCallTitle) ? (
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
      </ToolCallContext>
    </AgentDisclosure>
  )
}

type ToolCallHeaderProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** Buttons after the row, outside its fold button. */
  actions?: React.ReactNode
  accessibilityLabel?: string
  children?: React.ReactNode
}

/**
 * The line. With a body it is the fold's button, only as wide as its words,
 * and its chevron follows them. Stop comes after it while the call runs.
 */
function ToolCallHeader({
  actions,
  accessibilityLabel,
  accessibilityActions,
  onAccessibilityAction,
  className,
  children,
  ...props
}: ToolCallHeaderProps) {
  const { status, isCollapsible, onStop } = useToolCall()
  const isInGroup = React.use(ToolCallGroupContext)
  const isRunning = status === "running" || status === "pending"
  return (
    <View
      data-slot="tool-call-header"
      data-collapsible={isCollapsible}
      className={cn(
        "cn-tool-call-header min-w-0 flex-row items-center",
        className
      )}
      {...props}
    >
      {isCollapsible ? (
        <AgentDisclosureTrigger
          accessibilityLabel={accessibilityLabel}
          accessibilityActions={accessibilityActions}
          onAccessibilityAction={onAccessibilityAction}
          data-in-group={isInGroup}
          className="cn-agent-line cn-tool-call-trigger shrink"
        >
          {children}
          <AgentDisclosureChevron direction="end" />
        </AgentDisclosureTrigger>
      ) : (
        <View
          data-in-group={isInGroup}
          className="cn-agent-line cn-tool-call-trigger min-w-0 shrink flex-row items-center"
        >
          {children}
        </View>
      )}
      {onStop ? (
        // Its room stays once the call settles, so nothing beside it moves.
        <Button
          data-slot="tool-call-stop"
          data-shown={isRunning}
          variant="ghost"
          size="icon-xs"
          disabled={!isRunning}
          accessibilityLabel="Stop"
          accessibilityElementsHidden={!isRunning}
          importantForAccessibility={isRunning ? "auto" : "no-hide-descendants"}
          className="cn-tool-call-stop shrink-0"
          onPress={onStop}
        >
          <SquareIcon />
        </Button>
      ) : null}
      {actions}
    </View>
  )
}

type ToolCallIconProps = React.ComponentProps<typeof View> & {
  /** Keeps the kind's icon whatever the state, for a list of calls. */
  persistent?: boolean
}

/**
 * The leading 16pt slot: the kind's icon, or while it matters the state
 * (waiting, running, failed, asking).
 */
function ToolCallIcon({
  persistent = false,
  className,
  children,
  ...props
}: ToolCallIconProps) {
  const { status, approval, kind, icon, server } = useToolCall()
  const size = useIconSize()
  const mark = persistent ? "kind" : getToolCallMark(status, approval)
  if (mark === "approval") {
    return (
      <View
        key="approval"
        data-slot="tool-call-icon"
        data-mark="approval"
        accessibilityRole="image"
        accessibilityLabel="Needs approval"
        className={cn("cn-tool-call-icon shrink-0", className)}
        {...props}
      >
        <TextStyle className="cn-tool-call-icon-text cn-tool-call-icon-text-approval">
          <ShieldAlertIcon size={size} />
        </TextStyle>
      </View>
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
  const KindIcon = KIND_ICONS[kind]
  return (
    <View
      key="kind"
      aria-hidden
      data-slot="tool-call-icon"
      data-mark="kind"
      className={cn("cn-tool-call-icon shrink-0", className)}
      {...props}
    >
      <TextStyle className="cn-tool-call-icon-text">
        {children ??
          icon ??
          (kind === "mcp" && server ? (
            <View className="cn-tool-call-monogram items-center justify-center">
              <Text className="cn-tool-call-monogram-text">
                {server.charAt(0).toUpperCase()}
              </Text>
            </View>
          ) : (
            <KindIcon size={size} />
          ))}
      </TextStyle>
    </View>
  )
}

/** The work in words. It pulses while the call works, unless it asks. */
function ToolCallTitle({
  mark,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Text>, "children"> & {
  /** Who did it, before the words: a face can't sit inside a line of text. */
  mark?: React.ReactNode
  children?: React.ReactNode
}) {
  const { status, approval } = useToolCall()
  const isLive = isToolCallLive(status, approval)
  const pulseStyle = usePulse(isLive)
  return (
    <Animated.View
      className="cn-tool-call-title-row min-w-0 shrink flex-row items-center"
      style={pulseStyle}
    >
      {mark}
      <Text
        data-slot="tool-call-title"
        data-status={status}
        data-live={isLive}
        numberOfLines={1}
        className={cn(
          "cn-agent-line-text cn-tool-call-title shrink",
          className
        )}
        {...props}
      >
        {children}
      </Text>
    </Animated.View>
  )
}

type ToolCallPhraseProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** What it does, in the tense of its status: "Reading", "Read". */
  verb: React.ReactNode
  /** What it did it to, usually a ToolCallTarget. */
  target?: React.ReactNode
  /** A short aside after the target: "+12 −3", "12 results". */
  suffix?: React.ReactNode
}

/**
 * The work as a sentence: a quiet verb, then what it touched set the way
 * that thing reads best. Only the verb pulses, so the target stays legible.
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
  const pulseStyle = usePulse(isLive)
  return (
    <View
      data-slot="tool-call-phrase"
      data-status={status}
      className={cn(
        "cn-tool-call-phrase min-w-0 shrink flex-row items-center",
        className
      )}
      {...props}
    >
      <Animated.View className="shrink-0" style={pulseStyle}>
        <Text
          data-slot="tool-call-verb"
          data-live={isLive}
          numberOfLines={1}
          className="cn-agent-line-text cn-tool-call-verb"
        >
          {verb}
        </Text>
      </Animated.View>
      {target}
      {suffix ? (
        <Text
          data-slot="tool-call-suffix"
          numberOfLines={1}
          className="cn-tool-call-suffix shrink"
        >
          {suffix}
        </Text>
      ) : null}
    </View>
  )
}

type ToolCallTargetProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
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
  // On a phone a file's folder and a URL's path give way; a command keeps
  // its arguments.
  const showsSecondary = secondary !== "" && kind === "code"
  return (
    <View
      data-slot="tool-call-target"
      data-kind={kind}
      accessibilityLabel={value}
      className={cn(
        "cn-tool-call-target min-w-0 shrink flex-row items-center",
        className
      )}
      {...props}
    >
      <Text
        numberOfLines={1}
        data-kind={kind}
        // A command's program stays whole; its arguments give way.
        className={cn(
          "cn-tool-call-target-primary",
          showsSecondary ? "shrink-0" : "shrink"
        )}
      >
        {primary}
      </Text>
      {showsSecondary ? (
        <Text
          numberOfLines={1}
          data-kind={kind}
          className="cn-tool-call-target-secondary shrink"
        >
          {secondary}
        </Text>
      ) : null}
    </View>
  )
}

/** The tool's own name, in monospace. */
function ToolCallTool({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Text>, "children"> & {
  children?: React.ReactNode
}) {
  return (
    <Text
      data-slot="tool-call-tool"
      numberOfLines={1}
      className={cn("cn-tool-call-tool shrink-[50]", className)}
      {...props}
    >
      {children}
    </Text>
  )
}

/** The MCP server a call went through. */
function ToolCallServer({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Text>, "children"> & {
  children?: React.ReactNode
}) {
  return (
    <Text
      data-slot="tool-call-server"
      numberOfLines={1}
      className={cn("cn-tool-call-server shrink-[50]", className)}
      {...props}
    >
      {children}
    </Text>
  )
}

/** What a long call reports while it runs; it gives way first. */
function ToolCallProgress({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Text>, "children"> & {
  children?: React.ReactNode
}) {
  const { status } = useToolCall()
  if (status !== "running") return null
  return (
    <Text
      data-slot="tool-call-progress"
      numberOfLines={1}
      className={cn("cn-tool-call-progress min-w-0 shrink-[3]", className)}
      {...props}
    >
      {children}
    </Text>
  )
}

type ToolCallStatusProps = React.ComponentProps<typeof View> & {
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
    approval === "requested" || approval === "denied" ? (
      <Text
        key="approval"
        data-approval={approval}
        className="cn-tool-call-approval-label"
      >
        {approval === "requested" ? "Needs approval" : "Denied"}
      </Text>
    ) : null,
    children ? (
      <React.Fragment key="children">{children}</React.Fragment>
    ) : null,
    outcome ? (
      <React.Fragment key="result">
        {renderText(
          outcome,
          statusTextVariants({ tone: status === "error" ? "error" : "default" })
        )}
      </React.Fragment>
    ) : null,
    duration ? (
      <Text key="duration" className="cn-tool-call-duration">
        {duration}
      </Text>
    ) : null,
  ].filter(Boolean)
  if (items.length === 0) return null
  return (
    <View
      data-slot="tool-call-status"
      data-status={status}
      data-approval={approval}
      className={cn(
        "cn-tool-call-status shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      <TextStyle
        className={statusTextVariants({
          tone: status === "error" ? "error" : "default",
        })}
      >
        {items}
      </TextStyle>
    </View>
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
      <View
        key="meta"
        data-slot="tool-call-meta"
        className="cn-tool-call-meta min-w-0 shrink flex-row items-center"
      >
        {meta}
      </View>
    ) : null,
    duration ? (
      <Text key="duration" className="cn-tool-call-duration">
        {duration}
      </Text>
    ) : null,
  ].filter(Boolean)
  if (items.length === 0) return null
  return (
    <View
      data-slot="tool-call-details"
      className="cn-tool-call-details min-w-0 flex-row flex-wrap items-center"
    >
      {items.map((item, index) => (
        <React.Fragment key={index}>
          {index > 0 ? (
            <Text aria-hidden className="cn-tool-call-dot">
              ·
            </Text>
          ) : null}
          {item}
        </React.Fragment>
      ))}
    </View>
  )
}

type ToolCallResultProps = Omit<
  React.ComponentProps<typeof Text>,
  "children" | "tone"
> & {
  /** Colours the text, never the row: "3 failed", "destructive". */
  tone?: "default" | "success" | "warning" | "error"
  children?: React.ReactNode
}

/** A short outcome for the end of the row: "12 passed", "+12 −3". */
function ToolCallResult({
  tone = "default",
  className,
  ...props
}: ToolCallResultProps) {
  return (
    <Text
      data-slot="tool-call-result"
      data-tone={tone}
      className={cn("cn-tool-call-result", className)}
      {...props}
    />
  )
}

/** The body, under the title. Retry follows it once the call failed. */
function ToolCallContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { status, onRetry } = useToolCall()
  const isInGroup = React.use(ToolCallGroupContext)
  return (
    <AgentDisclosurePanel className="cn-agent-line-panel">
      <View
        data-slot="tool-call-body"
        data-in-group={isInGroup}
        className={cn("cn-tool-call-body", className)}
        {...props}
      >
        {children}
        {onRetry && status === "error" ? (
          <View className="cn-tool-call-actions flex-row flex-wrap items-center">
            <Button
              data-slot="tool-call-retry"
              variant="ghost"
              size="xs"
              className="cn-tool-call-show-all"
              onPress={onRetry}
            >
              Run again
            </Button>
          </View>
        ) : null}
      </View>
    </AgentDisclosurePanel>
  )
}

type ToolCallOutputProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** Everything the tool printed so far. */
  output: string
  /** A language for the colours. Shell output by default. */
  language?: string
  /** Shows only the last lines, with a button that shows the rest. */
  maxLines?: number
  /** Draws a caret where the next output lands. While the call runs by default. */
  streaming?: boolean
  /** Says the output was cut before it reached you: true, or your own words. */
  truncated?: boolean | React.ReactNode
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
  const toolCall = React.use(ToolCallContext)
  const isStreaming = streaming ?? toolCall?.status === "running"
  const [isExpanded, setIsExpanded] = React.useState(false)
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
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
  const waitingPulse = usePulse(isEmpty && isStreaming)
  return (
    <View
      data-slot="tool-call-output"
      className={cn("cn-tool-call-output", className)}
      {...props}
    >
      {isEmpty && isStreaming ? (
        <View
          data-slot="tool-call-output-waiting"
          className="cn-tool-call-output-waiting flex-row items-center"
        >
          <View aria-hidden className="cn-tool-call-caret" />
          <Animated.View style={waitingPulse}>
            <Text className="cn-tool-call-output-waiting-text">
              Waiting for output
            </Text>
          </Animated.View>
        </View>
      ) : (
        <View>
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
            <ScrollView
              ref={scrollRef}
              nestedScrollEnabled
              accessibilityLabel="Output"
              className="cn-tool-call-output-scroll"
              onScroll={(event) => {
                const { contentOffset, contentSize, layoutMeasurement } =
                  event.nativeEvent
                isFollowingRef.current =
                  contentSize.height -
                    contentOffset.y -
                    layoutMeasurement.height <
                  8
              }}
              scrollEventThrottle={64}
              onContentSizeChange={() => {
                if (isFollowingRef.current) {
                  scrollRef.current?.scrollToEnd({ animated: false })
                }
              }}
            >
              <SyntaxHighlightContent wrap streaming={isStreaming} />
            </ScrollView>
            <SyntaxHighlightCopy
              value={text}
              accessibilityLabel="Copy output"
            />
          </SyntaxHighlight>
        </View>
      )}
      {tail.hiddenLines > 0 ? (
        <Button
          data-slot="tool-call-show-all"
          variant="ghost"
          size="xs"
          className="cn-tool-call-show-all self-start"
          onPress={() => setIsExpanded(true)}
        >
          Show all {tail.totalLines} lines
        </Button>
      ) : null}
      {truncated ? (
        <Text data-slot="tool-call-truncated" className="cn-tool-call-note">
          {truncated === true
            ? "The output was longer than the tool keeps, so it's cut."
            : truncated}
        </Text>
      ) : null}
    </View>
  )
}

function ToolCallCode({
  value,
  streaming = false,
}: {
  value: unknown
  streaming?: boolean
}) {
  const code =
    typeof value === "string" ? value : JSON.stringify(value, null, 2)
  return (
    <SyntaxHighlight
      variant="well"
      code={code}
      language={typeof value === "string" ? "text" : "json"}
    >
      <SyntaxHighlightContent
        wrap
        streaming={streaming}
        className="cn-tool-call-output-content"
      />
    </SyntaxHighlight>
  )
}

type ToolCallSectionProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** A caption above the content: "Input", "Brief", "Result". */
  label?: React.ReactNode
  children?: React.ReactNode
}

/** A labelled part of the body. */
function ToolCallSection({
  label,
  className,
  children,
  ...props
}: ToolCallSectionProps) {
  return (
    <View
      data-slot="tool-call-section"
      className={cn("cn-tool-call-section", className)}
      {...props}
    >
      {label ? renderText(label, sectionLabelVariants()) : null}
      {children}
    </View>
  )
}

type ToolCallInputProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** The arguments the tool was called with; objects print as JSON. */
  input: unknown
  /** Replaces "Input". */
  label?: React.ReactNode
  /** The arguments are still arriving, so a caret sits at their end. */
  streaming?: boolean
}

function ToolCallInput({
  input,
  label = "Input",
  streaming = false,
  className,
  ...props
}: ToolCallInputProps) {
  return (
    <ToolCallSection
      data-slot="tool-call-input"
      label={label}
      className={className}
      {...props}
    >
      <ToolCallCode value={input} streaming={streaming} />
    </ToolCallSection>
  )
}

type ToolCallArgumentsProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** The arguments by name. */
  args: unknown
  /** Replaces "Arguments". */
  label?: React.ReactNode
}

/** The arguments as label and value rows; each value drops under its label. */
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
      <View className="cn-tool-call-arguments">
        {rows.map((row) => (
          <View key={row.key} className="cn-tool-call-argument">
            <Text className="cn-tool-call-argument-label">{row.label}</Text>
            <Text numberOfLines={4} className="cn-tool-call-argument-value">
              {row.value}
            </Text>
          </View>
        ))}
      </View>
    </ToolCallSection>
  )
}

type ToolCallTextProps = React.ComponentProps<typeof View> & {
  /** The text is still arriving: only its last lines show. */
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
    <View
      data-slot="tool-call-text"
      data-streaming={streaming}
      className={cn("cn-tool-call-text", className)}
      {...props}
    >
      <TextStyle className={proseVariants()}>
        {renderText(children, proseVariants(), { wraps: true })}
      </TextStyle>
    </View>
  )
}

/**
 * Calls made inside this one, a sub-agent's or a group's: a list with an icon
 * each.
 */
function ToolCallChildren({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="tool-call-children"
      className={cn("cn-tool-call-children min-w-0", className)}
      {...props}
    >
      <ToolCallGroupContext value>{children}</ToolCallGroupContext>
    </View>
  )
}

type ToolCallApprovalProps = React.ComponentProps<typeof View> & {
  onApprove?: () => void
  onDeny?: () => void
  /** Shows Always allow. */
  onAlwaysAllow?: () => void
  /** Points to where the question is answered instead of answering here. */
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
  return (
    <View
      role="group"
      accessibilityLabel={typeof children === "string" ? children : "Approval"}
      data-slot="tool-call-approval"
      className={cn("cn-tool-call-approval", className)}
      {...props}
    >
      {children ? (
        <View className="cn-tool-call-approval-text">
          {renderText(children, approvalTextVariants(), { wraps: true })}
        </View>
      ) : null}
      <View className="cn-tool-call-approval-actions flex-row flex-wrap items-center">
        {onReview ? (
          <Button data-slot="tool-call-review" size="sm" onPress={onReview}>
            {reviewLabel}
            <ArrowDownIcon />
          </Button>
        ) : null}
        {onApprove ? (
          <Button data-slot="tool-call-approve" size="sm" onPress={onApprove}>
            {approveLabel}
          </Button>
        ) : null}
        {onAlwaysAllow ? (
          <Button
            data-slot="tool-call-always-allow"
            variant="secondary"
            size="sm"
            onPress={onAlwaysAllow}
          >
            {alwaysAllowLabel}
          </Button>
        ) : null}
        {onDeny ? (
          <Button
            data-slot="tool-call-deny"
            variant="ghost"
            size="sm"
            className="cn-tool-call-deny"
            onPress={onDeny}
          >
            {denyLabel}
          </Button>
        ) : null}
      </View>
    </View>
  )
}

/** A method and path for a request call's `meta`: `GET /api/deployments`. */
function ToolCallMethod({
  method,
  path,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  method: string
  path?: string
}) {
  return (
    <View
      data-slot="tool-call-method"
      className={cn(
        "cn-tool-call-method-row min-w-0 flex-row items-center",
        className
      )}
      {...props}
    >
      <View className="cn-tool-call-method shrink-0">
        <Text className="cn-tool-call-method-text">{method}</Text>
      </View>
      {path ? (
        <Text numberOfLines={1} className="cn-tool-call-path shrink">
          {path}
        </Text>
      ) : null}
    </View>
  )
}

type ToolCallRequestProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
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
  return (
    <View
      data-slot="tool-call-request"
      className={cn("cn-tool-call-section", className)}
      {...props}
    >
      {hasBoth ? (
        <View
          role="group"
          accessibilityLabel="Body"
          className="cn-tool-call-switch flex-row items-center"
        >
          {(["response", "request"] as const).map((value) => (
            <Button
              key={value}
              aria-pressed={shown === value}
              variant={shown === value ? "secondary" : "ghost"}
              size="xs"
              onPress={() => setShown(value)}
            >
              {value === "response" ? "Response" : "Request"}
            </Button>
          ))}
        </View>
      ) : null}
      <ToolCallCode value={shown === "response" ? response : request} />
    </View>
  )
}

type ToolCallGroupProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** Replaces the title in words: "Read 3 files, ran 1 command". */
  title?: string
  /** Detail after the title: "in registry/". */
  summary?: string
  /** An icon before the words, where the group is itself in a list. */
  icon?: React.ReactNode
  /** While the group runs, shows only this many of its newest calls. */
  liveEdge?: number
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children?: React.ReactNode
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
  const isInGroup = React.use(ToolCallGroupContext)
  const earlierIconSize = useAuxiliaryIconSize(12)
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
  const label = title ?? group.title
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
      className={cn("cn-tool-call", className)}
      {...props}
    >
      <ToolCallContext value={context}>
        <ToolCallHeader accessibilityLabel={label}>
          {icon || isInGroup ? <ToolCallIcon persistent /> : null}
          <ToolCallTitle>{label}</ToolCallTitle>
          {summary ? (
            <Text numberOfLines={1} className="cn-tool-call-summary shrink">
              {summary}
            </Text>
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
          <View
            data-slot="tool-call-group-body"
            data-in-group={isInGroup}
            className="cn-tool-call-group-body"
          >
            <ToolCallChildren>
              {hidden > 0 ? (
                <Pressable
                  data-slot="tool-call-earlier"
                  accessibilityRole="button"
                  accessibilityLabel={`Show ${hidden} earlier ${hidden === 1 ? "call" : "calls"}`}
                  className="cn-tool-call-earlier flex-row items-center"
                  onPress={() => setIsExpanded(true)}
                >
                  <View className="cn-tool-call-earlier-icon items-center justify-center">
                    <TextStyle className="cn-tool-call-earlier-text">
                      <ChevronsDownIcon size={earlierIconSize} />
                    </TextStyle>
                  </View>
                  <Text className="cn-tool-call-earlier-text">
                    {hidden} earlier
                  </Text>
                </Pressable>
              ) : null}
              {hidden > 0 ? items.slice(hidden) : children}
            </ToolCallChildren>
          </View>
        </AgentDisclosurePanel>
      </ToolCallContext>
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
