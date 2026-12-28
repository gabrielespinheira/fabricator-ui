"use client"

// Test Results: a test run the agent started. The header counts passed,
// failed and skipped with a word beside each dot, a bar shows the shares in
// status colours, and a filter shows all, failed or skipped tests (failed by
// default when anything failed). Suites open with failures first; each
// failure keeps its message, its stack and the line it broke on, ready to
// hand back to the agent. A run that passes folds to one line.
//
// In a chat, `variant="line"` is a step of the reply: "Ran `bun test` 10
// passed", with the count going up in place. It opens onto the failures
// alone, each with its message and where it broke.
import * as React from "react"
import { cn } from "cn"

import {
  type AgentStatus,
  formatAgentDuration,
} from "@/registry/bases/__base__/lib/agent-status-model"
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
} from "@/registry/bases/__base__/lib/test-results-model"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useControllable,
} from "@/registry/bases/__base__/ui/agent-status"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
} from "@/registry/bases/__base__/ui/syntax-highlight"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type TestResultsStatus = "running" | "complete" | "error"

const RUN_STATUS: Record<TestResultsStatus, AgentStatus> = {
  running: "running",
  complete: "success",
  error: "error",
}

type TestResultsProps = Omit<React.ComponentProps<"div">, "title"> & {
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
  error?: React.ReactNode
  /** Says what matched nothing: "The filter tests/a11y/** matched no files." */
  emptyMessage?: React.ReactNode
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
}>({})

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
  const result = isRunning
    ? `${finished} of ${counts.total}`
    : isCrashed
      ? "crashed"
      : isEmpty
        ? "no tests matched"
        : counts.failed > 0
          ? `${counts.failed} of ${counts.total} failed`
          : `${counts.passed} passed`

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
          <span
            className={cn(
              "cn-agent-line-text min-w-0 truncate",
              isRunning && "motion-shimmer"
            )}
          >
            {isRunning ? "Running" : "Ran"}{" "}
            {command ? <code>{command}</code> : "the tests"}
          </span>
          <span
            data-status={agentStatus}
            className="cn-agent-line-result flex shrink-0 items-center"
          >
            {result}
          </span>
          <AgentDisclosureChevron direction="end" />
        </AgentDisclosureTrigger>
        <AgentDisclosurePanel className="cn-agent-line-panel">
          <div
            data-slot="test-results-body"
            className="cn-test-results-line-body flex flex-col"
          >
            {isCrashed ? (
              typeof error === "string" && error ? (
                <SyntaxHighlight variant="well" code={error} language="text">
                  <SyntaxHighlightContent
                    wrap
                    aria-label="Crash output"
                    className="cn-test-results-crash-content"
                  />
                  <SyntaxHighlightCopy aria-label="Copy error" />
                </SyntaxHighlight>
              ) : error ? (
                <p className="cn-test-error-message">{error}</p>
              ) : null
            ) : isEmpty ? (
              <p className="cn-test-results-empty-message">
                {emptyMessage ?? "The filter matched no files."}
              </p>
            ) : failures.length > 0 ? (
              <ul className="cn-test-results-failures flex flex-col">
                {failures.map(({ suite, test }, index) => (
                  <TestFailureItem
                    key={test.id ?? `${suite.name}-${test.name}-${index}`}
                    test={test}
                  />
                ))}
              </ul>
            ) : (
              <ul className="cn-test-results-passed flex flex-col">
                {suites.map((suite) => (
                  <li key={suite.id ?? `${suite.file}-${suite.name}`}>
                    <span className="cn-test-suite-name">{suite.name}</span>{" "}
                    <span className="tabular-nums">
                      {getTestCountsSummary(getTestCounts(suite.tests))}
                    </span>
                  </li>
                ))}
                {duration === undefined ? null : (
                  <li className="tabular-nums">
                    Took {formatAgentDuration(duration)}
                  </li>
                )}
              </ul>
            )}
            {!isRunning &&
            ((onFixFailures && failures.length > 0) ||
              (onRunAgain && (isCrashed || failures.length > 0))) ? (
              <div className="cn-test-results-actions flex flex-wrap items-center">
                {onFixFailures && failures.length > 0 ? (
                  <button
                    type="button"
                    data-slot="test-results-fix"
                    className={cn(buttonVariants({ size: "sm" }))}
                    onClick={onFixFailures}
                  >
                    {failures.length === 1
                      ? "Fix it"
                      : failures.length === 2
                        ? "Fix both"
                        : `Fix all ${failures.length}`}
                  </button>
                ) : null}
                {onRunAgain ? (
                  <button
                    type="button"
                    data-slot="test-results-run-again"
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "sm" })
                    )}
                    onClick={onRunAgain}
                  >
                    Run again
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </AgentDisclosurePanel>
        <span className="sr-only" aria-live="polite">
          {isCrashed
            ? "The test run crashed"
            : isRunning
              ? ""
              : getTestCountsSummary(counts)}
        </span>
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
    <li data-slot="test" data-test="failed" className="flex flex-col">
      <span className="cn-test-failure-name flex min-w-0 items-baseline">
        <span className="min-w-0 truncate">{test.name}</span>
        {!location ? null : onOpenLocation ? (
          <button
            type="button"
            data-slot="test-error-open"
            aria-label={`Open ${label}`}
            className="cn-test-failure-location shrink-0"
            onClick={() => onOpenLocation(location)}
          >
            {label}
          </button>
        ) : (
          <span className="cn-test-failure-location shrink-0">{label}</span>
        )}
      </span>
      {test.error ? (
        <SyntaxHighlight
          variant="well"
          code={test.error.message}
          language="text"
        >
          <SyntaxHighlightContent
            wrap
            aria-label="Failure"
            className="cn-test-results-crash-content"
          />
          <SyntaxHighlightCopy
            value={[test.error.message, test.error.stack]
              .filter(Boolean)
              .join("\n")}
            aria-label="Copy error"
          />
        </SyntaxHighlight>
      ) : null}
    </li>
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
  ...props
}: Omit<TestResultsProps, "variant">) {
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
  const context = React.useMemo(() => ({ onOpenLocation }), [onOpenLocation])
  const isAllPassed =
    status === "complete" && counts.total > 0 && counts.failed === 0
  const agentStatus: AgentStatus =
    status === "complete" && counts.failed > 0 ? "error" : RUN_STATUS[status]

  const end = (
    <span
      data-slot="test-results-meta"
      className="cn-test-results-meta ms-auto flex shrink-0 items-center tabular-nums"
    >
      {status === "running" ? (
        `${finished} of ${counts.total}`
      ) : (
        <>
          {isAllPassed ? null : (
            <span className="cn-test-results-total">
              {counts.total} tests
              {duration === undefined ? null : <span aria-hidden>·</span>}
            </span>
          )}
          {duration === undefined ? null : formatAgentDuration(duration)}
        </>
      )}
    </span>
  )

  if (status === "error") {
    return (
      <div
        role="group"
        aria-label="Test run"
        data-slot="test-results"
        data-status="error"
        className={cn(
          "cn-agent-disclosure cn-test-results cn-test-results-crashed flex flex-col",
          className
        )}
        {...props}
      >
        <div className="cn-test-results-crash-title flex items-center">
          <AgentStatusIcon status="error" label="" />
          The test run crashed
        </div>
        {/* Raw output goes in Syntax Highlight's well; a node of your own
            (a sentence with a link) reads as the reason, in prose. */}
        {typeof error === "string" && error ? (
          <SyntaxHighlight variant="well" code={error} language="text">
            <SyntaxHighlightContent
              wrap
              aria-label="Crash output"
              className="cn-test-results-crash-content"
            />
            <SyntaxHighlightCopy aria-label="Copy error" />
          </SyntaxHighlight>
        ) : error ? (
          <p className="cn-test-error-message">{error}</p>
        ) : null}
        {onRunAgain ? (
          <button
            type="button"
            data-slot="test-results-run-again"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "self-start"
            )}
            onClick={onRunAgain}
          >
            <IconPlaceholder
              data-icon="inline-start"
              lucide="RotateCcwIcon"
              tabler="IconRotate"
              hugeicons="RotateLeft01Icon"
              phosphor="ArrowCounterClockwiseIcon"
              remixicon="RiArrowGoBackLine"
            />
            Run again
          </button>
        ) : null}
        <span className="sr-only" aria-live="polite">
          The test run crashed
        </span>
      </div>
    )
  }

  if (status === "complete" && counts.total === 0) {
    return (
      <div
        data-slot="test-results"
        data-status="empty"
        className={cn(
          "cn-agent-disclosure cn-test-results cn-test-results-empty flex flex-col items-center text-center",
          className
        )}
        {...props}
      >
        <IconPlaceholder
          aria-hidden
          lucide="FlaskConicalIcon"
          tabler="IconFlask"
          hugeicons="TestTube01Icon"
          phosphor="FlaskIcon"
          remixicon="RiFlaskLine"
          className="cn-test-results-empty-icon"
        />
        <p className="cn-test-results-empty-title">No tests matched</p>
        {emptyMessage ? (
          <p className="cn-test-results-empty-message">{emptyMessage}</p>
        ) : null}
      </div>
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
        className={cn("cn-test-results @container/test-results", className)}
        {...props}
      >
        <div
          data-slot="test-results-header"
          className="cn-test-results-header flex min-w-0 items-center"
        >
          <AgentDisclosureTrigger className="cn-test-results-trigger flex-1">
            <AgentStatusIcon
              status={isAllPassed ? "success" : agentStatus}
              label=""
            />
            {isAllPassed ? (
              <span className="cn-test-results-title min-w-0 truncate">
                {counts.total} {counts.total === 1 ? "test" : "tests"} passed
              </span>
            ) : (
              <TestResultsSummary counts={counts} />
            )}
            {end}
            <AgentDisclosureChevron />
          </AgentDisclosureTrigger>
        </div>
        <AgentDisclosurePanel>
          <div
            data-slot="test-results-body"
            className="cn-test-results-body flex flex-col"
          >
            <TestResultsBar counts={counts} />
            {status === "running" ? (
              <div
                data-slot="test-results-current"
                className="cn-test-results-current flex items-center"
              >
                <AgentStatusIcon status="running" label="" />
                <span className="min-w-0 motion-shimmer truncate">
                  {currentTest ?? "Running tests"}
                </span>
              </div>
            ) : (
              <div className="cn-test-results-toolbar flex flex-wrap items-center">
                <TestResultsFilterGroup
                  value={filter}
                  counts={counts}
                  onValueChange={setChosenFilter}
                />
                {onFixFailures && counts.failed > 0 ? (
                  <button
                    type="button"
                    data-slot="test-results-fix"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "ms-auto"
                    )}
                    onClick={onFixFailures}
                  >
                    <IconPlaceholder
                      data-icon="inline-start"
                      lucide="SparklesIcon"
                      tabler="IconSparkles"
                      hugeicons="SparklesIcon"
                      phosphor="SparkleIcon"
                      remixicon="RiSparklingLine"
                    />
                    Fix failures
                  </button>
                ) : null}
              </div>
            )}
            <div
              data-slot="test-results-suites"
              className="cn-test-results-suites flex flex-col"
            >
              {shownSuites.map((suite) => (
                <TestSuite
                  key={suite.id ?? `${suite.file}-${suite.name}`}
                  suite={suite}
                />
              ))}
            </div>
          </div>
        </AgentDisclosurePanel>
        <span className="sr-only" aria-live="polite">
          {status === "complete" ? getTestCountsSummary(counts) : ""}
        </span>
      </AgentDisclosure>
    </TestResultsContext>
  )
}

const SUMMARY_STATUSES = ["passed", "failed", "skipped"] as const

// In a narrow card each count keeps a glyph in place of its word, so the
// counts stay on one line and colour still never carries them alone.
const SUMMARY_ICONS: Record<
  (typeof SUMMARY_STATUSES)[number],
  React.ReactNode
> = {
  passed: (
    <IconPlaceholder
      aria-hidden
      className="cn-test-results-count-icon"
      lucide="CheckIcon"
      tabler="IconCheck"
      hugeicons="Tick02Icon"
      phosphor="CheckIcon"
      remixicon="RiCheckLine"
    />
  ),
  failed: (
    <IconPlaceholder
      aria-hidden
      className="cn-test-results-count-icon"
      lucide="XIcon"
      tabler="IconX"
      hugeicons="Cancel01Icon"
      phosphor="XIcon"
      remixicon="RiCloseLine"
    />
  ),
  skipped: (
    <IconPlaceholder
      aria-hidden
      className="cn-test-results-count-icon"
      lucide="SkipForwardIcon"
      tabler="IconPlayerSkipForward"
      hugeicons="NextIcon"
      phosphor="SkipForwardIcon"
      remixicon="RiSkipForwardLine"
    />
  ),
}

/** "12 passed 2 failed 1 skipped", a dot beside each count; a glyph in a
 * narrow card. */
function TestResultsSummary({
  counts,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & { counts: TestCounts }) {
  return (
    <span
      data-slot="test-results-summary"
      className={cn(
        "cn-test-results-summary flex min-w-0 items-center",
        className
      )}
      {...props}
    >
      {getTestSummaryStatuses(counts).map((status) => (
        <span
          key={status}
          data-test={status}
          className="cn-test-results-count flex shrink-0 items-center"
        >
          <span aria-hidden className="cn-test-results-dot" />
          {SUMMARY_ICONS[status]}
          <span className="cn-test-results-count-value tabular-nums">
            {counts[status]}
          </span>{" "}
          <span className="cn-test-results-count-label">{status}</span>
        </span>
      ))}
    </span>
  )
}

/** Passed, failed and skipped as shares of every test; what's left is empty. */
function TestResultsBar({
  counts,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & { counts: TestCounts }) {
  const finished = counts.passed + counts.failed + counts.skipped
  return (
    <div
      data-slot="test-results-bar"
      role="meter"
      aria-label="Tests finished"
      aria-valuemin={0}
      aria-valuemax={counts.total}
      aria-valuenow={finished}
      aria-valuetext={getTestCountsSummary(counts) || "None yet"}
      className={cn("cn-test-results-bar flex overflow-hidden", className)}
      {...props}
    >
      {SUMMARY_STATUSES.map((status) =>
        counts[status] > 0 ? (
          <span
            key={status}
            data-test={status}
            className="cn-test-results-segment shrink-0"
            style={{
              width: `${(counts[status] / Math.max(1, counts.total)) * 100}%`,
            }}
          />
        ) : null
      )}
    </div>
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
    <div
      role="group"
      aria-label="Show tests"
      data-slot="test-results-filter"
      className="cn-test-results-filter flex items-center"
    >
      {FILTERS.filter(
        (filter) => filter.value === "all" || counts[filter.value] > 0
      ).map((filter) => (
        <button
          key={filter.value}
          type="button"
          aria-pressed={value === filter.value}
          className="cn-test-results-filter-item flex items-center"
          onClick={() => onValueChange(filter.value)}
        >
          {filter.label}
          {filter.value === "all" ? null : (
            <span className="cn-test-results-filter-count tabular-nums">
              {counts[filter.value]}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

/** A suite that opens to its tests; failing suites start open. */
function TestSuite({
  suite,
  defaultOpen,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  suite: TestSuiteData
  defaultOpen?: boolean
}) {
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
      <AgentDisclosureTrigger className="cn-test-suite-header">
        <AgentStatusIcon status={status} />
        <span className="cn-test-suite-name min-w-0 truncate">
          {suite.name}
        </span>
        <span className="cn-test-suite-summary min-w-0 truncate">
          {getTestCountsSummary(counts)}
        </span>
        <AgentDisclosureChevron className="ms-auto" />
      </AgentDisclosureTrigger>
      <AgentDisclosurePanel>
        <ul className="cn-test-suite-tests flex flex-col">
          {suite.tests.map((test, index) => (
            <Test key={test.id ?? `${test.name}-${index}`} test={test} />
          ))}
        </ul>
      </AgentDisclosurePanel>
    </AgentDisclosure>
  )
}

function Test({
  test,
  className,
  ...props
}: Omit<React.ComponentProps<"li">, "children"> & { test: TestCase }) {
  const status = getTestStatus(test.status)
  return (
    <li
      data-slot="test"
      data-test={test.status}
      className={cn("cn-test flex flex-col", className)}
      {...props}
    >
      <div className="cn-test-row flex items-start">
        <AgentStatusIcon
          status={status}
          label={test.status === "passed" ? "Passed" : undefined}
        />
        <span
          className={cn(
            "cn-test-name line-clamp-2 min-w-0 flex-1 wrap-break-word",
            test.status === "running" && "motion-shimmer"
          )}
        >
          {test.name}
        </span>
        {test.duration === undefined ? null : (
          <span className="cn-test-duration shrink-0 tabular-nums">
            {formatAgentDuration(test.duration)}
          </span>
        )}
      </div>
      {test.error ? <TestError error={test.error} /> : null}
    </li>
  )
}

/** The message in the destructive colour, the stack and where it broke. */
function TestError({
  error,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  error: NonNullable<TestCase["error"]>
}) {
  const { onOpenLocation } = React.use(TestResultsContext)
  const { location } = error
  return (
    <div
      data-slot="test-error"
      className={cn("cn-test-error flex flex-col", className)}
      {...props}
    >
      <p className="cn-test-error-message">{error.message}</p>
      {error.stack ? (
        <SyntaxHighlight
          variant="well"
          code={error.stack}
          language="text"
          className="cn-test-error-stack"
        >
          <SyntaxHighlightContent
            wrap
            aria-label="Stack trace"
            className="cn-test-error-stack-content"
          />
          <SyntaxHighlightCopy
            value={`${error.message}\n${error.stack}`}
            aria-label="Copy error"
          />
        </SyntaxHighlight>
      ) : null}
      {location && onOpenLocation ? (
        <button
          type="button"
          data-slot="test-error-open"
          className={cn(
            buttonVariants({ variant: "ghost", size: "xs" }),
            "cn-test-error-open self-start"
          )}
          onClick={() => onOpenLocation(location)}
        >
          <IconPlaceholder
            data-icon="inline-start"
            lucide="ExternalLinkIcon"
            tabler="IconExternalLink"
            hugeicons="LinkSquare02Icon"
            phosphor="ArrowSquareOutIcon"
            remixicon="RiExternalLinkLine"
          />
          {location.line === undefined
            ? `Open ${location.file.split("/").pop()}`
            : `Open at line ${location.line}`}
        </button>
      ) : null}
    </div>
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
