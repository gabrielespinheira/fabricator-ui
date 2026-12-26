"use client"

import {
  TestResults,
  type TestSuiteData,
} from "@/styles/base-fabricator/ui/test-results"

const PASSED: TestSuiteData[] = [
  {
    name: "Authentication",
    tests: Array.from({ length: 15 }, (_, index) => ({
      name: `case ${index + 1}`,
      status: "passed" as const,
      duration: 40,
    })),
  },
]

const RUNNING: TestSuiteData[] = [
  {
    name: "Authentication",
    tests: [
      ...Array.from({ length: 7 }, (_, index) => ({
        name: `case ${index + 1}`,
        status: "passed" as const,
      })),
      { name: "handles expired tokens", status: "running" as const },
      ...Array.from({ length: 7 }, (_, index) => ({
        name: `later ${index + 1}`,
        status: "pending" as const,
      })),
    ],
  },
]

export function TestResultsStates() {
  return (
    <div className="grid w-full max-w-3xl items-start gap-(--density-gap-16) lg:grid-cols-2">
      <TestResults
        suites={RUNNING}
        status="running"
        currentTest="handles expired tokens"
      />
      <TestResults suites={PASSED} duration={3250} defaultOpen={false} />
      <TestResults
        suites={[]}
        emptyMessage={
          <>
            The filter <code>tests/a11y/**</code> matched no files.
          </>
        }
      />
      <TestResults
        suites={[]}
        status="error"
        error="SyntaxError: Unexpected token '<' in setup.ts:3"
        onRunAgain={() => {}}
      />
    </div>
  )
}
