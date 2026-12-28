import * as React from "react"
import {
  CheckIcon,
  ExternalLinkIcon,
  FlaskConicalIcon,
  RotateCcwIcon,
  SkipForwardIcon,
  SparklesIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import {
  AccessibilityInfo,
  type LayoutChangeEvent,
  Pressable,
  View,
} from "react-native"
import Animated from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  type AgentStatus,
  formatAgentDuration,
} from "@/registry/fabricator/shared/lib/agent-status-model"
import {
  filterTestSuites,
  getDefaultTestFilter,
  getTestCounts,
  getTestCountsSummary,
  getTestFailures,
  getTestLocationLabel,
  getTestRunCounts,
  getTestStatus,
  getTestSuiteStatus,
  getTestSummaryStatuses,
  sortTestSuites,
  type TestCase,
  type TestCounts,
  type TestLocation,
  type TestResultsFilter,
  type TestSuite as TestSuiteData,
} from "@/registry/fabricator/shared/lib/test-results-model"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentCardRadius,
  useAuxiliaryIconSize,
  useControllable,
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

// Test Results: a test run the agent started. The header counts passed,
// failed and skipped with a word beside each dot, a bar shows the shares in
// status colours, and a filter shows all, failed or skipped tests (failed by
// default when anything failed). Suites open with failures first; each
// failure keeps its message, its stack and the line it broke on. A run that
// passes folds to one line.
//
// In a chat, `variant="line"` is a step of the reply: "Ran `bun test` 10
// passed", with the count going up in place. It opens onto the failures
// alone, each with its message and where it broke.

type TestResultsStatus = "running" | "complete" | "error"

const RUN_STATUS: Record<TestResultsStatus, AgentStatus> = {
  running: "running",
  complete: "success",
  error: "error",
}

type TestResultsProps = Omit<React.ComponentProps<typeof View>, "children"> & {
  suites: readonly TestSuiteData[]
  /** `line` in a chat's reply; the card with its filter and tree elsewhere. */
  variant?: "card" | "line"
  /** What ran, for the line: `bun test`. */
  command?: string
  status?: TestResultsStatus
  /** The run's length in milliseconds. */
  duration?: number
  /** While running: the test going now, "handles expired tokens". */
  currentTest?: string
  /** Why the run crashed before it had results. */
  error?: string
  /** Says what matched nothing: "The filter tests/a11y/** matched no files." */
  emptyMessage?: string
  filter?: TestResultsFilter
  defaultFilter?: TestResultsFilter
  onFilterChange?: (filter: TestResultsFilter) => void
  /** Adds "Fix failures", the one primary action, when anything failed. */
  onFixFailures?: () => void
  /** Adds "Run again" to a crashed run, and to a line's failures. */
  onRunAgain?: () => void
  /** Adds "Open at line 45" to each failure with a location. */
  onOpenLocation?: (location: TestLocation) => void
  /** Folds to one line once every test passes, unless opened by hand. */
  collapseOnComplete?: boolean
  open?: boolean
  /** The card starts open; a line starts closed. */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

const TestResultsContext = React.createContext<{
  onOpenLocation?: (location: TestLocation) => void
  isNarrow?: boolean
}>({})

// Under this width the counts trade their words for glyphs, as the website's
// container query does.
const NARROW_WIDTH = 384

function TestResults({ variant = "card", ...props }: TestResultsProps) {
  return variant === "line" ? (
    <TestResultsLine {...props} />
  ) : (
    <TestResultsCard {...props} />
  )
}

/** One line of the reply that counts up in place, then says how it went. */
function TestResultsLine({
  suites,
  command,
  status = "complete",
  duration,
  currentTest: _currentTest,
  error,
  emptyMessage,
  filter: _filter,
  defaultFilter: _defaultFilter,
  onFilterChange: _onFilterChange,
  onFixFailures,
  onRunAgain,
  onOpenLocation,
  collapseOnComplete = false,
  open,
  defaultOpen = false,
  onOpenChange,
  className,
  ...props
}: Omit<TestResultsProps, "variant">) {
  const counts = React.useMemo(() => getTestRunCounts(suites), [suites])
  const failures = React.useMemo(() => getTestFailures(suites), [suites])
  const context = React.useMemo(() => ({ onOpenLocation }), [onOpenLocation])
  const isRunning = status === "running"
  const isCrashed = status === "error"
  const isEmpty = status === "complete" && counts.total === 0
  const finished = counts.passed + counts.failed + counts.skipped
  const agentStatus: AgentStatus =
    status === "complete" && counts.failed > 0 ? "error" : RUN_STATUS[status]
  const pulseStyle = usePulse(isRunning)
  const result = isRunning
    ? `${finished} of ${counts.total}`
    : isCrashed
      ? "crashed"
      : isEmpty
        ? "no tests matched"
        : counts.failed > 0
          ? `${counts.failed} of ${counts.total} failed`
          : `${counts.passed} passed`
  const settledMessage = isRunning
    ? undefined
    : isCrashed
      ? "The test run crashed"
      : getTestCountsSummary(counts)

  React.useEffect(() => {
    if (settledMessage) {
      AccessibilityInfo.announceForAccessibility(settledMessage)
    }
  }, [settledMessage])

  return (
    <TestResultsContext value={context}>
      <AgentDisclosure
        data-slot="test-results"
        data-variant="line"
        status={agentStatus}
        collapseOnComplete={collapseOnComplete}
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
        className={cn("cn-test-results-line", className)}
        {...props}
      >
        <AgentDisclosureTrigger className="cn-agent-line">
          <Animated.View className="min-w-0 shrink" style={pulseStyle}>
            <Text numberOfLines={1} className="cn-agent-line-text">
              {isRunning ? "Running" : "Ran"}{" "}
              {command ? (
                <Text className="cn-agent-line-code">{command}</Text>
              ) : (
                "the tests"
              )}
            </Text>
          </Animated.View>
          <Text
            data-status={agentStatus}
            className="cn-agent-line-result shrink-0"
          >
            {result}
          </Text>
          <AgentDisclosureChevron direction="end" />
        </AgentDisclosureTrigger>
        <AgentDisclosurePanel className="cn-agent-line-panel">
          <View
            data-slot="test-results-body"
            className="cn-test-results-line-body"
          >
            {isCrashed ? (
              error ? (
                <SyntaxHighlight variant="well" code={error} language="text">
                  <SyntaxHighlightContent
                    wrap
                    accessibilityLabel="Crash output"
                    className="cn-test-results-crash-content"
                  />
                  <SyntaxHighlightCopy accessibilityLabel="Copy error" />
                </SyntaxHighlight>
              ) : null
            ) : isEmpty ? (
              <Text className="cn-test-results-empty-message">
                {emptyMessage ?? "The filter matched no files."}
              </Text>
            ) : failures.length > 0 ? (
              <View role="list" className="cn-test-results-failures">
                {failures.map(({ suite, test }, index) => (
                  <TestFailureItem
                    key={test.id ?? `${suite.name}-${test.name}-${index}`}
                    test={test}
                  />
                ))}
              </View>
            ) : (
              <View role="list" className="cn-test-results-passed">
                {suites.map((suite) => (
                  <Text
                    key={suite.id ?? `${suite.file}-${suite.name}`}
                    className="cn-test-results-passed-text"
                  >
                    <Text className="cn-test-suite-name">{suite.name}</Text>{" "}
                    {getTestCountsSummary(getTestCounts(suite.tests))}
                  </Text>
                ))}
                {duration === undefined ? null : (
                  <Text className="cn-test-results-passed-text">
                    Took {formatAgentDuration(duration)}
                  </Text>
                )}
              </View>
            )}
            {!isRunning &&
            ((onFixFailures && failures.length > 0) ||
              (onRunAgain && (isCrashed || failures.length > 0))) ? (
              <View className="cn-test-results-actions flex-row flex-wrap items-center">
                {onFixFailures && failures.length > 0 ? (
                  <Button
                    data-slot="test-results-fix"
                    size="sm"
                    onPress={onFixFailures}
                  >
                    {failures.length === 1
                      ? "Fix it"
                      : failures.length === 2
                        ? "Fix both"
                        : `Fix all ${failures.length}`}
                  </Button>
                ) : null}
                {onRunAgain ? (
                  <Button
                    data-slot="test-results-run-again"
                    variant="ghost"
                    size="sm"
                    onPress={onRunAgain}
                  >
                    Run again
                  </Button>
                ) : null}
              </View>
            ) : null}
          </View>
        </AgentDisclosurePanel>
      </AgentDisclosure>
    </TestResultsContext>
  )
}

/** A failed test by name, where it broke, and what it said. */
function TestFailureItem({ test }: { test: TestCase }) {
  const { onOpenLocation } = React.use(TestResultsContext)
  const location = test.error?.location
  const label = location ? getTestLocationLabel(location) : undefined
  return (
    <View data-slot="test" data-test="failed" className="cn-test-failure">
      <View className="cn-test-failure-name min-w-0">
        <Text numberOfLines={2} className="cn-test-failure-name-text">
          {test.name}
        </Text>
        {!location ? null : onOpenLocation ? (
          <Pressable
            data-slot="test-error-open"
            role="button"
            accessibilityLabel={`Open ${label}`}
            hitSlop={8}
            className="self-start active:opacity-70"
            onPress={() => onOpenLocation(location)}
          >
            <Text numberOfLines={1} className="cn-test-failure-location">
              {label}
            </Text>
          </Pressable>
        ) : (
          <Text numberOfLines={1} className="cn-test-failure-location">
            {label}
          </Text>
        )}
      </View>
      {test.error ? (
        <SyntaxHighlight
          variant="well"
          code={test.error.message}
          language="text"
        >
          <SyntaxHighlightContent
            wrap
            accessibilityLabel="Failure"
            className="cn-test-results-crash-content"
          />
          <SyntaxHighlightCopy
            value={[test.error.message, test.error.stack]
              .filter(Boolean)
              .join("\n")}
            accessibilityLabel="Copy error"
          />
        </SyntaxHighlight>
      ) : null}
    </View>
  )
}

/** The card: counts, the bar, a filter and every suite. */
function TestResultsCard({
  suites,
  command: _command,
  status = "complete",
  duration,
  currentTest,
  error,
  emptyMessage,
  filter: filterProp,
  defaultFilter,
  onFilterChange,
  onFixFailures,
  onRunAgain,
  onOpenLocation,
  collapseOnComplete = true,
  open,
  defaultOpen = true,
  onOpenChange,
  className,
  style,
  onLayout,
  ...props
}: Omit<TestResultsProps, "variant">) {
  const iconSize = useIconSize()
  const corners = useAgentCardRadius()
  // Phones first: a card starts narrow until it measures wider.
  const [isNarrow, setNarrow] = React.useState(true)
  const handleLayout = (event: LayoutChangeEvent) => {
    onLayout?.(event)
    setNarrow(event.nativeEvent.layout.width < NARROW_WIDTH)
  }
  const counts = React.useMemo(() => getTestRunCounts(suites), [suites])
  const finished = counts.passed + counts.failed + counts.skipped
  const [chosenFilter, setChosenFilter] = useControllable<
    TestResultsFilter | undefined
  >(filterProp, defaultFilter, (next) => {
    if (next) onFilterChange?.(next)
  })
  const filter =
    chosenFilter ??
    (status === "running" ? "all" : getDefaultTestFilter(counts))
  const shownSuites = React.useMemo(
    () => sortTestSuites(filterTestSuites(suites, filter)),
    [suites, filter]
  )
  const context = React.useMemo(
    () => ({ onOpenLocation, isNarrow }),
    [onOpenLocation, isNarrow]
  )
  const isAllPassed =
    status === "complete" && counts.total > 0 && counts.failed === 0
  const agentStatus: AgentStatus =
    status === "complete" && counts.failed > 0 ? "error" : RUN_STATUS[status]
  const pulseStyle = usePulse(status === "running")
  const settledMessage =
    status === "complete"
      ? getTestCountsSummary(counts)
      : status === "error"
        ? "The test run crashed"
        : undefined

  React.useEffect(() => {
    if (settledMessage) {
      AccessibilityInfo.announceForAccessibility(settledMessage)
    }
  }, [settledMessage])

  if (status === "error") {
    return (
      <View
        data-slot="test-results"
        data-status="error"
        className={cn(
          "cn-agent-disclosure cn-test-results cn-test-results-crashed",
          className
        )}
        style={[{ borderRadius: corners.card }, style]}
        onLayout={onLayout}
        {...props}
      >
        <View className="cn-test-results-crash-title flex-row items-center">
          <AgentStatusIcon status="error" label="" />
          <Text className="cn-test-results-crash-title-text">
            The test run crashed
          </Text>
        </View>
        {error ? (
          <SyntaxHighlight variant="well" code={error} language="text">
            <SyntaxHighlightContent
              wrap
              accessibilityLabel="Crash output"
              className="cn-test-results-crash-content"
            />
            <SyntaxHighlightCopy accessibilityLabel="Copy error" />
          </SyntaxHighlight>
        ) : null}
        {onRunAgain ? (
          <Button
            data-slot="test-results-run-again"
            variant="outline"
            size="sm"
            className="self-start"
            onPress={onRunAgain}
          >
            <RotateCcwIcon />
            Run again
          </Button>
        ) : null}
      </View>
    )
  }

  if (status === "complete" && counts.total === 0) {
    return (
      <View
        data-slot="test-results"
        data-status="empty"
        className={cn(
          "cn-agent-disclosure cn-test-results cn-test-results-empty items-center",
          className
        )}
        style={[{ borderRadius: corners.card }, style]}
        onLayout={onLayout}
        {...props}
      >
        <TextStyle className="cn-test-results-empty-icon">
          <FlaskConicalIcon size={iconSize + 4} />
        </TextStyle>
        <Text className="cn-test-results-empty-title">No tests matched</Text>
        {emptyMessage ? (
          <Text className="cn-test-results-empty-message text-center">
            {emptyMessage}
          </Text>
        ) : null}
      </View>
    )
  }

  return (
    <TestResultsContext value={context}>
      <AgentDisclosure
        data-slot="test-results"
        status={isAllPassed ? "success" : agentStatus}
        collapseOnComplete={collapseOnComplete}
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
        className={cn("cn-test-results", className)}
        style={[{ borderRadius: corners.card }, style]}
        onLayout={handleLayout}
        {...props}
      >
        <View
          data-slot="test-results-header"
          className="cn-test-results-header min-w-0 flex-row items-center"
        >
          <AgentDisclosureTrigger
            className="cn-test-results-trigger flex-1"
            style={{ borderRadius: corners.row }}
          >
            <AgentStatusIcon
              status={isAllPassed ? "success" : agentStatus}
              label=""
            />
            {isAllPassed ? (
              <Text numberOfLines={1} className="cn-test-results-title shrink">
                {counts.total} {counts.total === 1 ? "test" : "tests"} passed
              </Text>
            ) : (
              <TestResultsSummary counts={counts} isNarrow={isNarrow} />
            )}
            <View
              data-slot="test-results-meta"
              className="cn-test-results-meta ms-auto shrink-0 flex-row items-center"
            >
              <Text className="cn-test-results-meta-text tabular-nums">
                {status === "running"
                  ? `${finished} of ${counts.total}`
                  : [
                      isAllPassed || isNarrow
                        ? undefined
                        : `${counts.total} tests`,
                      duration === undefined
                        ? undefined
                        : formatAgentDuration(duration),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
              </Text>
            </View>
            <AgentDisclosureChevron />
          </AgentDisclosureTrigger>
        </View>
        <AgentDisclosurePanel>
          <View data-slot="test-results-body" className="cn-test-results-body">
            <TestResultsBar counts={counts} />
            {status === "running" ? (
              <View
                data-slot="test-results-current"
                className="cn-test-results-current flex-row items-center"
              >
                <AgentStatusIcon status="running" label="" />
                <Animated.View className="min-w-0 shrink" style={pulseStyle}>
                  <Text
                    numberOfLines={1}
                    className="cn-test-results-current-text"
                  >
                    {currentTest ?? "Running tests"}
                  </Text>
                </Animated.View>
              </View>
            ) : (
              <View className="cn-test-results-toolbar flex-row flex-wrap items-center">
                <TestResultsFilterGroup
                  value={filter}
                  counts={counts}
                  onValueChange={setChosenFilter}
                />
                {onFixFailures && counts.failed > 0 ? (
                  <Button
                    data-slot="test-results-fix"
                    variant="outline"
                    size="sm"
                    className="ms-auto"
                    onPress={onFixFailures}
                  >
                    <SparklesIcon />
                    Fix failures
                  </Button>
                ) : null}
              </View>
            )}
            <View
              data-slot="test-results-suites"
              className="cn-test-results-suites"
            >
              {shownSuites.map((suite) => (
                <TestSuite
                  key={suite.id ?? `${suite.file}-${suite.name}`}
                  suite={suite}
                />
              ))}
            </View>
          </View>
        </AgentDisclosurePanel>
      </AgentDisclosure>
    </TestResultsContext>
  )
}

const SUMMARY_STATUSES = ["passed", "failed", "skipped"] as const

const SUMMARY_ICONS = {
  passed: CheckIcon,
  failed: XIcon,
  skipped: SkipForwardIcon,
}

/** "12 passed 2 failed 1 skipped", a dot beside each count; a glyph in a
 * narrow card, the word kept for screen readers. */
function TestResultsSummary({
  counts,
  isNarrow = false,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  counts: TestCounts
  /** Glyphs in place of the words, so the counts keep to one line. */
  isNarrow?: boolean
}) {
  const glyphSize = useAuxiliaryIconSize(12)
  return (
    <View
      data-slot="test-results-summary"
      className={cn(
        "cn-test-results-summary min-w-0 shrink flex-row items-center overflow-hidden",
        className
      )}
      {...props}
    >
      {getTestSummaryStatuses(counts).map((status) => {
        const Glyph = SUMMARY_ICONS[status]
        return (
          <View
            key={status}
            accessible
            accessibilityLabel={`${counts[status]} ${status}`}
            className="cn-test-results-count shrink-0 flex-row items-center"
          >
            {isNarrow ? (
              <TextStyle
                data-test={status}
                className="cn-test-results-count-icon"
              >
                <Glyph size={glyphSize} />
              </TextStyle>
            ) : (
              <View data-test={status} className="cn-test-results-dot" />
            )}
            <Text className="cn-test-results-count-text">
              <Text className="cn-test-results-count-value tabular-nums">
                {counts[status]}
              </Text>
              {isNarrow ? null : (
                <Text className="cn-test-results-count-label">{` ${status}`}</Text>
              )}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

/** Passed, failed and skipped as shares of every test; what's left is empty. */
function TestResultsBar({
  counts,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  counts: TestCounts
}) {
  const finished = counts.passed + counts.failed + counts.skipped
  return (
    <View
      data-slot="test-results-bar"
      role="progressbar"
      accessibilityLabel="Tests finished"
      accessibilityValue={{
        min: 0,
        max: counts.total,
        now: finished,
        text: getTestCountsSummary(counts) || "None yet",
      }}
      className={cn("cn-test-results-bar flex-row overflow-hidden", className)}
      {...props}
    >
      {SUMMARY_STATUSES.map((status) =>
        counts[status] > 0 ? (
          <View
            key={status}
            data-test={status}
            className="cn-test-results-segment h-full"
            style={{
              width: `${(counts[status] / Math.max(1, counts.total)) * 100}%`,
            }}
          />
        ) : null
      )}
    </View>
  )
}

const FILTERS: { value: TestResultsFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "failed", label: "Failed" },
  { value: "skipped", label: "Skipped" },
]

function TestResultsFilterGroup({
  value,
  counts,
  onValueChange,
}: {
  value: TestResultsFilter
  counts: TestCounts
  onValueChange: (value: TestResultsFilter) => void
}) {
  return (
    <View
      role="group"
      accessibilityLabel="Show tests"
      data-slot="test-results-filter"
      className="cn-test-results-filter flex-row items-center"
    >
      {FILTERS.filter(
        (filter) => filter.value === "all" || counts[filter.value] > 0
      ).map((filter) => {
        const isPressed = value === filter.value
        return (
          <Pressable
            key={filter.value}
            role="button"
            accessibilityState={{ selected: isPressed }}
            data-pressed={isPressed}
            className="cn-test-results-filter-item flex-row items-center"
            onPress={() => onValueChange(filter.value)}
          >
            <Text
              data-pressed={isPressed}
              className="cn-test-results-filter-text"
            >
              {filter.label}
              {filter.value === "all" ? null : (
                <Text className="cn-test-results-filter-count">
                  {` ${counts[filter.value]}`}
                </Text>
              )}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** A suite that opens to its tests; failing suites start open. */
function TestSuite({
  suite,
  defaultOpen,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  suite: TestSuiteData
  defaultOpen?: boolean
}) {
  const corners = useAgentCardRadius()
  const counts = getTestCounts(suite.tests)
  const status = getTestSuiteStatus(suite)
  const hasFailure = counts.failed > 0
  const [isOpen, setIsOpen] = React.useState(defaultOpen ?? hasFailure)
  const [wasFailing, setWasFailing] = React.useState(hasFailure)
  // A suite opens when its first failure lands mid-run.
  if (hasFailure !== wasFailing) {
    setWasFailing(hasFailure)
    if (hasFailure) setIsOpen(true)
  }
  return (
    <AgentDisclosure
      data-slot="test-suite"
      status={status}
      open={isOpen}
      onOpenChange={setIsOpen}
      className={cn("cn-test-suite", className)}
      {...props}
    >
      <AgentDisclosureTrigger
        accessibilityLabel={`${suite.name}, ${getTestCountsSummary(counts)}`}
        className="cn-test-suite-header"
        style={{ borderRadius: corners.row }}
      >
        <AgentStatusIcon status={status} />
        <Text numberOfLines={1} className="cn-test-suite-name shrink">
          {suite.name}
        </Text>
        <Text numberOfLines={1} className="cn-test-suite-summary shrink">
          {getTestCountsSummary(counts)}
        </Text>
        <View className="flex-1" />
        <AgentDisclosureChevron />
      </AgentDisclosureTrigger>
      <AgentDisclosurePanel>
        <View className="cn-test-suite-tests">
          {suite.tests.map((test, index) => (
            <Test key={test.id ?? `${test.name}-${index}`} test={test} />
          ))}
        </View>
      </AgentDisclosurePanel>
    </AgentDisclosure>
  )
}

function Test({
  test,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & { test: TestCase }) {
  const status = getTestStatus(test.status)
  const pulseStyle = usePulse(test.status === "running")
  return (
    <View
      data-slot="test"
      data-test={test.status}
      className={cn("cn-test", className)}
      {...props}
    >
      <View className="cn-test-row flex-row items-start">
        <View className="cn-test-icon justify-center">
          <AgentStatusIcon
            status={status}
            label={test.status === "passed" ? "Passed" : undefined}
          />
        </View>
        <Animated.View className="min-w-0 flex-1" style={pulseStyle}>
          <Text
            numberOfLines={2}
            data-test={test.status}
            className="cn-test-name"
          >
            {test.name}
          </Text>
        </Animated.View>
        {test.duration === undefined ? null : (
          <Text className="cn-test-duration shrink-0 tabular-nums">
            {formatAgentDuration(test.duration)}
          </Text>
        )}
      </View>
      {test.error ? <TestError error={test.error} /> : null}
    </View>
  )
}

/** The message in the destructive colour, the stack and where it broke. */
function TestError({
  error,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  error: NonNullable<TestCase["error"]>
}) {
  const { onOpenLocation, isNarrow } = React.use(TestResultsContext)
  const { location } = error
  // In a narrow card the stack takes the test's icon column back. Set here
  // because a negative arbitrary margin doesn't reach React Native.
  const iconSize = useIconSize()
  const [gapToken] = useCSSVariable(["--density-8"])
  const reach = isNarrow ? iconSize + parseNumber(gapToken, 8) : 0
  return (
    <View
      data-slot="test-error"
      className={cn("cn-test-error", className)}
      {...props}
    >
      <Text className="cn-test-error-message">{error.message}</Text>
      {error.stack ? (
        <SyntaxHighlight
          variant="well"
          code={error.stack}
          language="text"
          data-narrow={isNarrow}
          // In a narrow card the stack takes the test's icon column back, a
          // margin set here: a negative arbitrary one doesn't reach React
          // Native.
          style={reach ? { marginStart: -reach } : undefined}
        >
          <SyntaxHighlightContent
            wrap
            accessibilityLabel="Stack trace"
            className="cn-test-error-stack-content"
          />
          <SyntaxHighlightCopy
            value={`${error.message}\n${error.stack}`}
            accessibilityLabel="Copy error"
          />
        </SyntaxHighlight>
      ) : null}
      {location && onOpenLocation ? (
        <Button
          data-slot="test-error-open"
          variant="ghost"
          size="xs"
          className="cn-test-error-open self-start"
          onPress={() => onOpenLocation(location)}
        >
          <ExternalLinkIcon />
          {location.line === undefined
            ? `Open ${location.file.split("/").pop()}`
            : `Open at line ${location.line}`}
        </Button>
      ) : null}
    </View>
  )
}

export {
  Test,
  TestError,
  TestResults,
  TestResultsBar,
  TestResultsSummary,
  TestSuite,
  type TestCase,
  type TestLocation,
  type TestResultsFilter,
  type TestResultsStatus,
  type TestSuiteData,
}
