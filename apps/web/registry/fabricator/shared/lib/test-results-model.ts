// Test Results' model: suites of tests in, counts, order, filters and the
// failing line out, plus readers for the reports test runners write: JUnit
// XML (Bun, Jest, pytest, Go) and Vitest's JSON. No DOM and no React, so the
// website and React Native read a report the same way.

import { type AgentStatus } from "./agent-status-model"

type TestStatus = "passed" | "failed" | "skipped" | "running" | "pending"

type TestLocation = { file: string; line?: number; column?: number }

type TestFailure = {
  message: string
  stack?: string
  /** Where it failed, read from the stack when not given. */
  location?: TestLocation
}

type TestCase = {
  id?: string
  name: string
  status: TestStatus
  /** In milliseconds. */
  duration?: number
  error?: TestFailure
}

type TestSuite = {
  id?: string
  name: string
  file?: string
  tests: TestCase[]
}

type TestCounts = Record<TestStatus, number> & { total: number }

type TestResultsFilter = "all" | "failed" | "skipped"

class InvalidTestReportError extends Error {
  constructor(reason: string) {
    super(`Not a test report: ${reason}`)
    this.name = "InvalidTestReportError"
  }
}

function createTestCounts(): TestCounts {
  return {
    passed: 0,
    failed: 0,
    skipped: 0,
    running: 0,
    pending: 0,
    total: 0,
  }
}

function addTestCounts(counts: TestCounts, tests: readonly TestCase[]) {
  counts.total += tests.length
  for (const test of tests) counts[test.status]++
}

function getTestCounts(tests: readonly TestCase[]): TestCounts {
  const counts = createTestCounts()
  addTestCounts(counts, tests)
  return counts
}

function getTestRunCounts(suites: readonly TestSuite[]) {
  const counts = createTestCounts()
  for (const suite of suites) addTestCounts(counts, suite.tests)
  return counts
}

const SUMMARY_ORDER = ["failed", "passed", "skipped"] as const

const READING_ORDER = ["passed", "failed", "skipped"] as const

/** The counts a run's header shows: those that aren't zero, in reading
 * order, or "0 passed" before anything has finished. */
function getTestSummaryStatuses(
  counts: TestCounts
): (typeof READING_ORDER)[number][] {
  const shown = READING_ORDER.filter((status) => counts[status] > 0)
  return shown.length > 0 ? shown : ["passed"]
}

/** "1 failed · 2 passed": the counts that aren't zero, failures first. */
function getTestCountsSummary(counts: TestCounts) {
  return SUMMARY_ORDER.filter((status) => counts[status] > 0)
    .map((status) => `${counts[status]} ${status}`)
    .join(" · ")
}

const TEST_AGENT_STATUS: Record<TestStatus, AgentStatus> = {
  passed: "success",
  failed: "error",
  skipped: "skipped",
  running: "running",
  pending: "pending",
}

function getTestStatus(status: TestStatus): AgentStatus {
  return TEST_AGENT_STATUS[status]
}

/** A suite's mark: a failure wins, then work still going. */
function getTestSuiteStatus(suite: TestSuite): AgentStatus {
  const counts = getTestCounts(suite.tests)
  if (counts.failed > 0) return "error"
  if (counts.running > 0) return "running"
  if (counts.pending === counts.total) return "pending"
  if (counts.pending > 0) return "running"
  if (counts.skipped === counts.total) return "skipped"
  return "success"
}

/** Failing suites first; the rest keep the order they ran in. */
function sortTestSuites(suites: readonly TestSuite[]): TestSuite[] {
  const failing: TestSuite[] = []
  const remaining: TestSuite[] = []
  for (const suite of suites) {
    const bucket = suite.tests.some((test) => test.status === "failed")
      ? failing
      : remaining
    bucket.push(suite)
  }
  return failing.concat(remaining)
}

function filterTestSuites(
  suites: readonly TestSuite[],
  filter: TestResultsFilter
): readonly TestSuite[] {
  if (filter === "all") return suites
  return suites
    .map((suite) => ({
      ...suite,
      tests: suite.tests.filter((test) => test.status === filter),
    }))
    .filter((suite) => suite.tests.length > 0)
}

function getDefaultTestFilter(counts: TestCounts): TestResultsFilter {
  return counts.failed > 0 ? "failed" : "all"
}

// "at fn (file:line:col)" or "at file:line:col", with or without file://.
const STACK_FRAME = /\(?(?:file:\/\/)?([^\s()]+?):(\d+):(\d+)\)?\s*$/

/** The first frame in the person's own code. */
function getStackLocation(stack: string): TestLocation | undefined {
  for (const line of stack.split("\n")) {
    if (!/^\s*at\s/.test(line)) continue
    const frame = STACK_FRAME.exec(line)
    const file = frame?.[1]
    if (!frame || !file || file.includes("node_modules")) continue
    return { file, line: Number(frame[2]), column: Number(frame[3]) }
  }
  return undefined
}

function createFailure(message: string, stack?: string): TestFailure {
  const location = stack ? getStackLocation(stack) : undefined
  return {
    message,
    ...(stack ? { stack } : {}),
    ...(location ? { location } : {}),
  }
}

// --- JUnit XML ---------------------------------------------------------------

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
}

function decodeEntities(text: string) {
  return text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (entity, name: string) => {
    if (name.startsWith("#x") || name.startsWith("#X")) {
      return String.fromCodePoint(Number.parseInt(name.slice(2), 16))
    }
    if (name.startsWith("#")) {
      return String.fromCodePoint(Number.parseInt(name.slice(1), 10))
    }
    return ENTITIES[name] ?? entity
  })
}

function readAttributes(source: string) {
  const attributes = new Map<string, string>()
  for (const match of source.matchAll(
    /([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g
  )) {
    const [, name, , doubleQuoted, singleQuoted] = match
    if (!name) continue
    attributes.set(name, decodeEntities(doubleQuoted ?? singleQuoted ?? ""))
  }
  return attributes
}

const XML_TOKEN =
  /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([\w:.-]+)([^>]*?)(\/?)>|([^<]+)/g

type OpenSuite = { name: string; file?: string; tests: TestCase[] }
type OpenCase = {
  test: TestCase
  failure?: { message: string; text: string }
}

/**
 * JUnit XML as suites. Suites nested inside a file's suite, as Bun writes
 * them, keep the file; a suite with no tests of its own is dropped.
 */
function parseJUnitXml(xml: string): TestSuite[] {
  if (!/<testsuites?[\s>]/.test(xml)) {
    throw new InvalidTestReportError("no <testsuite> element")
  }
  const suites: TestSuite[] = []
  const stack: OpenSuite[] = []
  let current: OpenCase | undefined

  const closeCase = () => {
    if (!current) return
    const { test, failure } = current
    if (failure) {
      const stackText = failure.text.trim()
      test.error = createFailure(
        failure.message || stackText.split("\n")[0] || "Failed",
        stackText || undefined
      )
    }
    current = undefined
  }

  for (const match of xml.matchAll(XML_TOKEN)) {
    const [, cdata, closing, tag, attributeSource = "", selfClosing, text] =
      match
    const content =
      cdata ?? (text === undefined ? undefined : decodeEntities(text))
    if (content !== undefined) {
      if (current?.failure) current.failure.text += content
      continue
    }
    if (!tag) continue

    if (tag === "testsuite") {
      if (closing) {
        const suite = stack.pop()
        if (suite && suite.tests.length > 0) suites.push(suite)
        continue
      }
      const attributes = readAttributes(attributeSource)
      const parent = stack.at(-1)
      const suite: OpenSuite = {
        name: attributes.get("name") ?? parent?.name ?? "Tests",
        file:
          attributes.get("file") ?? attributes.get("filepath") ?? parent?.file,
        tests: [],
      }
      if (!suite.file) delete suite.file
      if (selfClosing) continue
      stack.push(suite)
      continue
    }

    if (tag === "testcase") {
      if (closing) {
        closeCase()
        continue
      }
      const attributes = readAttributes(attributeSource)
      const time = attributes.get("time")
      const test: TestCase = {
        name: attributes.get("name") ?? "Unnamed test",
        status: "passed",
        ...(time === undefined
          ? {}
          : { duration: Math.round(Number(time) * 1000) }),
      }
      const suite = stack.at(-1)
      if (suite) suite.tests.push(test)
      current = { test }
      if (selfClosing) closeCase()
      continue
    }

    if (!current || closing) continue
    if (tag === "failure" || tag === "error") {
      current.test.status = "failed"
      const attributes = readAttributes(attributeSource)
      current.failure = { message: attributes.get("message") ?? "", text: "" }
      if (selfClosing) continue
    } else if (tag === "skipped") {
      current.test.status = "skipped"
    }
  }

  return suites
}

// --- Vitest JSON -------------------------------------------------------------

type VitestAssertion = {
  ancestorTitles: string[]
  title: string
  status: string
  duration?: number | null
  failureMessages: string[]
}

type VitestFile = { name: string; assertionResults: VitestAssertion[] }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string")

function isVitestAssertion(value: unknown): value is VitestAssertion {
  return (
    isRecord(value) &&
    typeof value.title === "string" &&
    typeof value.status === "string" &&
    isStringArray(value.ancestorTitles) &&
    isStringArray(value.failureMessages)
  )
}

function isVitestFile(value: unknown): value is VitestFile {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    Array.isArray(value.assertionResults) &&
    value.assertionResults.every(isVitestAssertion)
  )
}

const VITEST_STATUS: Record<string, TestStatus> = {
  passed: "passed",
  failed: "failed",
  skipped: "skipped",
  pending: "skipped",
  todo: "skipped",
  disabled: "skipped",
}

function readReport(report: unknown): unknown {
  if (typeof report !== "string") return report
  try {
    return JSON.parse(report)
  } catch {
    throw new InvalidTestReportError("not JSON")
  }
}

/** Vitest's (and Jest's) JSON report as suites, one per outer describe. */
function parseVitestJson(report: unknown): TestSuite[] {
  const value = readReport(report)
  if (
    !isRecord(value) ||
    !Array.isArray(value.testResults) ||
    !value.testResults.every(isVitestFile)
  ) {
    throw new InvalidTestReportError("no testResults")
  }
  const suites = new Map<string, TestSuite>()
  for (const file of value.testResults) {
    for (const assertion of file.assertionResults) {
      const name =
        assertion.ancestorTitles[0] ?? file.name.split("/").pop() ?? file.name
      const key = `${file.name}\n${name}`
      const suite = suites.get(key) ?? { name, file: file.name, tests: [] }
      suites.set(key, suite)
      const [failure] = assertion.failureMessages
      const [message = "Failed", ...stack] = failure?.split("\n") ?? []
      suite.tests.push({
        name: assertion.title,
        status: VITEST_STATUS[assertion.status] ?? "pending",
        ...(typeof assertion.duration === "number"
          ? { duration: Math.round(assertion.duration) }
          : {}),
        ...(failure
          ? { error: createFailure(message, stack.join("\n") || undefined) }
          : {}),
      })
    }
  }
  return [...suites.values()]
}

/** Every failed test in the order it ran, each with its suite. */
function getTestFailures(suites: readonly TestSuite[]) {
  return suites.flatMap((suite) =>
    suite.tests
      .filter((test) => test.status === "failed")
      .map((test) => ({ suite, test }))
  )
}

/** Where a failure broke, short enough for its line: "user.test.ts:45". */
function getTestLocationLabel(location: TestLocation) {
  const name = location.file.split("/").pop() ?? location.file
  return location.line === undefined ? name : `${name}:${location.line}`
}

export {
  filterTestSuites,
  getDefaultTestFilter,
  getStackLocation,
  getTestCounts,
  getTestCountsSummary,
  getTestFailures,
  getTestLocationLabel,
  getTestRunCounts,
  getTestStatus,
  getTestSummaryStatuses,
  getTestSuiteStatus,
  InvalidTestReportError,
  parseJUnitXml,
  parseVitestJson,
  sortTestSuites,
  type TestCase,
  type TestCounts,
  type TestFailure,
  type TestLocation,
  type TestResultsFilter,
  type TestStatus,
  type TestSuite,
}
