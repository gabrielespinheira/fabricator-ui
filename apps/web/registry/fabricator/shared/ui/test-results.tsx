"use client"

// Test Results: a test run the agent started. The header counts passed,
// failed and skipped with a word beside each dot, a bar shows the shares in
// status colours, and a filter shows all, failed or skipped tests (failed by
// default when anything failed). Suites open with failures first; each
// failure keeps its message, its stack and the line it broke on, ready to
// hand back to the agent. A run that passes folds to one line.
import * as React from "react"
import { cn } from "cn"

import {
  formatAgentDuration,
  type AgentStatus,
} from "@/registry/bases/__base__/lib/agent-status-model"
import {
  filterTestSuites,
  getDefaultTestFilter,
  getTestCounts,
  getTestCountsSummary,
  getTestRunCounts,
  getTestStatus,
  getTestSuiteStatus,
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
  /** Adds "Run again" to a crashed run. */
  onRunAgain?: () => void
  /** Adds "Open at line 45" to each failure with a location. */
  onOpenLocation?: (location: TestLocation) => void
  /** Folds to one line once every test passes, unless opened by hand. */
  collapseOnComplete?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

const TestResultsContext = React.createContext<{
  onOpenLocation?: (location: TestLocation) => void
}>({})

function TestResults({
  suites,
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
}: TestResultsProps) {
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
        <>
          <AgentStatusIcon status="running" label="" />
          {finished} of {counts.total}
        </>
      ) : (
        <>
          {isAllPassed ? null : (
            <span className="cn-test-results-total">
              {counts.total} tests
              {duration === undefined ? null : <span aria-hidden> · </span>}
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
        className={cn("cn-test-results flex flex-col", className)}
        {...props}
      >
        <div className="cn-test-results-crash-title flex items-center">
          <AgentStatusIcon status="error" label="" />
          The test run crashed
        </div>
        {error ? (
          <div className="cn-test-results-crash font-mono">{error}</div>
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
          "cn-test-results cn-test-results-empty flex flex-col items-center text-center",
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
        <AgentDisclosureTrigger className="cn-test-results-header">
          {isAllPassed ? (
            <>
              <AgentStatusIcon status="success" label="" />
              <span className="cn-test-results-title">
                {counts.total} {counts.total === 1 ? "test" : "tests"} passed
              </span>
            </>
          ) : (
            <TestResultsSummary counts={counts} />
          )}
          {end}
          <AgentDisclosureChevron />
        </AgentDisclosureTrigger>
        <AgentDisclosurePanel>
          <div
            data-slot="test-results-body"
            className="cn-test-results-body flex flex-col"
          >
            <TestResultsBar counts={counts} />
            {status === "running" && currentTest ? (
              <div
                data-slot="test-results-current"
                className="cn-test-results-current flex items-center"
              >
                <AgentStatusIcon status="running" label="" />
                <span className="min-w-0 shimmer truncate">{currentTest}</span>
              </div>
            ) : null}
            {status === "running" ? null : (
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

/** "12 passed · 2 failed · 1 skipped", a dot beside each word. */
function TestResultsSummary({
  counts,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & { counts: TestCounts }) {
  return (
    <span
      data-slot="test-results-summary"
      className={cn(
        "cn-test-results-summary flex min-w-0 flex-wrap items-center",
        className
      )}
      {...props}
    >
      {SUMMARY_STATUSES.filter(
        (status) => status !== "skipped" || counts.skipped > 0
      ).map((status) => (
        <span
          key={status}
          data-test={status}
          className="cn-test-results-count flex items-center"
        >
          <span aria-hidden className="cn-test-results-dot" />
          <span className="cn-test-results-count-value tabular-nums">
            {counts[status]}
          </span>
          {status}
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
      <div className="cn-test-row flex items-center">
        <AgentStatusIcon
          status={status}
          label={test.status === "passed" ? "Passed" : undefined}
        />
        <span
          className={cn(
            "cn-test-name min-w-0 flex-1 truncate",
            test.status === "running" && "shimmer"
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
          code={error.stack}
          language="text"
          className="cn-test-error-stack relative"
        >
          <SyntaxHighlightContent
            wrap
            aria-label="Stack trace"
            className="cn-test-error-stack-content"
          />
          <SyntaxHighlightCopy
            value={`${error.message}\n${error.stack}`}
            aria-label="Copy error"
            className="cn-test-error-copy absolute"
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
