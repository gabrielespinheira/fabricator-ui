import * as React from "react"
import {
  CircleStopIcon,
  GlobeIcon,
  RotateCcwIcon,
  SquareTerminalIcon,
  WrenchIcon,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { AccessibilityInfo, ScrollView, View } from "react-native"
import Animated from "react-native-reanimated"

import {
  isAgentStatusSettled,
  type AgentStatus,
} from "@/registry/fabricator/shared/lib/agent-status-model"
import {
  getToolCallGroupStatus,
  getToolOutputTail,
} from "@/registry/fabricator/shared/lib/tool-call-model"
import {
  AGENT_STATUS_LABELS,
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentDuration,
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

// Tool Call: a tool the agent ran, as a line in the reply rather than a card.
// The header names the work (pulsing while it runs) with the tool, its status
// and a live duration; the body holds the output in a muted well and folds
// away once the call succeeds. Failures stay open with Retry. Consecutive
// calls fold under one "Ran 4 tools" line.

// The code's text size, which a view can't pass down to React Native text.
const outputTextVariants = cva("cn-tool-call-output-text")

type ToolCallKind = "terminal" | "request" | "custom"

const ToolCallGroupContext = React.createContext(false)

function ToolCallLeading({
  kind,
  icon,
}: {
  kind: ToolCallKind
  icon?: React.ReactNode
}) {
  const size = useIconSize()
  return (
    <View aria-hidden className="cn-tool-call-icon shrink-0">
      <TextStyle className="cn-tool-call-icon-text">
        {kind === "terminal" ? (
          <SquareTerminalIcon size={size} />
        ) : kind === "request" ? (
          <GlobeIcon size={size} />
        ) : (
          (icon ?? <WrenchIcon size={size} />)
        )}
      </TextStyle>
    </View>
  )
}

type ToolCallProps = Omit<React.ComponentProps<typeof View>, "children"> & {
  status: AgentStatus
  /** What the call does, in words: "Running accessibility tests". */
  title: string
  /** Sets the leading icon: a terminal, a globe, or `icon` for anything else. */
  kind?: ToolCallKind
  /** The leading icon of a `custom` call. A wrench when left out. */
  icon?: React.ReactNode
  /** The tool's own name, in monospace: `terminal.run`, `grep`. */
  tool?: string
  /** Extra detail after the tool name, such as a method and a path. */
  meta?: React.ReactNode
  /** Beside the duration once it settles: "Exit 1", "200". */
  result?: string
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
  children?: React.ReactNode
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
  const isInGroup = React.use(ToolCallGroupContext)
  const duration = useAgentDuration(startedAt, endedAt)
  const hasBody = React.Children.count(children) > 0
  const isRunning = status === "running" || status === "pending"
  const pulseStyle = usePulse(isRunning)

  React.useEffect(() => {
    if (!isAgentStatusSettled(status)) return
    AccessibilityInfo.announceForAccessibility(
      `${title}: ${AGENT_STATUS_LABELS[status]}`
    )
  }, [status, title])

  const row = (
    <>
      <ToolCallLeading kind={kind} icon={icon} />
      <Animated.View className="min-w-0 shrink" style={pulseStyle}>
        <Text
          data-slot="tool-call-title"
          data-status={status}
          numberOfLines={1}
          className="cn-tool-call-title"
        >
          {title}
        </Text>
      </Animated.View>
      {tool ? (
        <Text
          data-slot="tool-call-tool"
          numberOfLines={1}
          className="cn-tool-call-tool shrink"
        >
          {tool}
        </Text>
      ) : null}
      {meta ? (
        <View
          data-slot="tool-call-meta"
          className="cn-tool-call-meta min-w-0 shrink flex-row items-center"
        >
          {meta}
        </View>
      ) : null}
      <View
        data-slot="tool-call-status"
        className="cn-tool-call-status ms-auto shrink-0 flex-row items-center"
      >
        <AgentStatusIcon status={status} />
        {result ? (
          <Text className="cn-tool-call-status-text" data-status={status}>
            {result}
          </Text>
        ) : null}
        {duration ? (
          <Text className="cn-tool-call-duration" data-status={status}>
            {result ? "· " : ""}
            {status === "cancelled" ? `after ${duration}` : duration}
          </Text>
        ) : null}
      </View>
    </>
  )

  return (
    <AgentDisclosure
      data-slot="tool-call"
      data-kind={kind}
      data-in-group={isInGroup}
      status={status}
      collapseOnComplete={collapseOnComplete}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      className={cn("cn-tool-call", className)}
      {...props}
    >
      <View
        data-slot="tool-call-header"
        className="cn-tool-call-header min-w-0 flex-row items-center"
      >
        {hasBody ? (
          <AgentDisclosureTrigger
            accessibilityLabel={title}
            className="cn-tool-call-trigger flex-1"
          >
            {row}
            <AgentDisclosureChevron />
          </AgentDisclosureTrigger>
        ) : (
          <View className="cn-tool-call-trigger min-w-0 flex-1 flex-row items-center">
            {row}
          </View>
        )}
        {onStop && isRunning ? (
          <Button
            data-slot="tool-call-stop"
            variant="ghost"
            size="icon-xs"
            accessibilityLabel="Stop"
            className="cn-tool-call-action"
            onPress={onStop}
          >
            <CircleStopIcon />
          </Button>
        ) : null}
      </View>
      {hasBody ? (
        <AgentDisclosurePanel>
          <View data-slot="tool-call-body" className="cn-tool-call-body">
            {children}
            {onRetry && status === "error" ? (
              <View className="cn-tool-call-actions flex-row flex-wrap items-center">
                <Button
                  data-slot="tool-call-retry"
                  variant="outline"
                  size="sm"
                  onPress={onRetry}
                >
                  <RotateCcwIcon />
                  Retry
                </Button>
              </View>
            ) : null}
          </View>
        </AgentDisclosurePanel>
      ) : null}
    </AgentDisclosure>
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
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const isFollowingRef = React.useRef(true)
  const tail = getToolOutputTail(output, isExpanded ? undefined : maxLines)
  return (
    <View
      data-slot="tool-call-output"
      className={cn("cn-tool-call-output", className)}
      {...props}
    >
      <SyntaxHighlight
        code={tail.text}
        language={language}
        className="cn-tool-call-output-code relative"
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
              contentSize.height - contentOffset.y - layoutMeasurement.height <
              8
          }}
          scrollEventThrottle={64}
          onContentSizeChange={() => {
            if (isFollowingRef.current) {
              scrollRef.current?.scrollToEnd({ animated: false })
            }
          }}
        >
          <SyntaxHighlightContent
            wrap
            className="cn-tool-call-output-content cn-tool-call-output-content-copy"
            textClassName={outputTextVariants()}
          />
        </ScrollView>
        <SyntaxHighlightCopy
          value={output}
          accessibilityLabel="Copy output"
          className="cn-tool-call-copy absolute"
        />
      </SyntaxHighlight>
      {tail.hiddenLines > 0 ? (
        <Button
          data-slot="tool-call-show-all"
          variant="ghost"
          size="sm"
          className="cn-tool-call-show-all self-start"
          onPress={() => setIsExpanded(true)}
        >
          Show all {tail.totalLines} lines
        </Button>
      ) : null}
    </View>
  )
}

function ToolCallCode({ value }: { value: unknown }) {
  const code =
    typeof value === "string" ? value : JSON.stringify(value, null, 2)
  return (
    <SyntaxHighlight
      code={code}
      language={typeof value === "string" ? "text" : "json"}
      className="cn-tool-call-output-code"
    >
      <SyntaxHighlightContent
        wrap
        className="cn-tool-call-output-content"
        textClassName={outputTextVariants()}
      />
    </SyntaxHighlight>
  )
}

type ToolCallInputProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** The arguments the tool was called with; objects print as JSON. */
  input: unknown
}

function ToolCallInput({ input, className, ...props }: ToolCallInputProps) {
  return (
    <View
      data-slot="tool-call-input"
      className={cn("cn-tool-call-section", className)}
      {...props}
    >
      <Text className="cn-tool-call-section-label">Input</Text>
      <ToolCallCode value={input} />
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
  /** Replaces "Ran 4 tools". */
  title?: string
  /** Detail after the title: "read 3 files, 1 search". */
  summary?: string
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
  const label =
    title ??
    (status === "running" || status === "pending"
      ? `Running ${count} ${noun}`
      : `Ran ${count} ${noun}`)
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
      <View
        data-slot="tool-call-header"
        className="cn-tool-call-header min-w-0 flex-row items-center"
      >
        <AgentDisclosureTrigger
          accessibilityLabel={label}
          className="cn-tool-call-trigger flex-1"
        >
          <ToolCallLeading kind="custom" />
          <Text numberOfLines={1} className="cn-tool-call-title shrink">
            {label}
          </Text>
          {summary ? (
            <Text numberOfLines={1} className="cn-tool-call-summary shrink">
              {summary}
            </Text>
          ) : null}
          <View className="cn-tool-call-status ms-auto shrink-0 flex-row items-center">
            <AgentStatusIcon status={status} />
          </View>
          <AgentDisclosureChevron />
        </AgentDisclosureTrigger>
      </View>
      <AgentDisclosurePanel>
        <View
          data-slot="tool-call-group-body"
          className="cn-tool-call-group-body"
        >
          <ToolCallGroupContext value>{children}</ToolCallGroupContext>
        </View>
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
