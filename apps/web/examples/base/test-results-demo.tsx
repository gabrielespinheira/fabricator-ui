"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  TestResults,
  type TestSuiteData,
} from "@/styles/base-fabricator/ui/test-results"

const STACK = [
  "AssertionError: Expected status 200, received 500",
  "    at Object.<anonymous> (src/user.test.ts:45:12)",
  "    at Promise.then.completed (node_modules/bun-test/utils.js:391:28)",
].join("\n")

const RUN: TestSuiteData[] = [
  {
    name: "Authentication",
    file: "src/auth.test.ts",
    tests: [
      { name: "signs in with a password", status: "passed", duration: 42 },
      { name: "refreshes a session", status: "passed", duration: 31 },
      { name: "handles expired tokens", status: "passed", duration: 58 },
    ],
  },
  {
    name: "User API",
    file: "src/user.test.ts",
    tests: [
      {
        name: "creates a new user",
        status: "failed",
        duration: 120,
        error: {
          message: "Expected status 200, received 500",
          stack: STACK,
          location: { file: "src/user.test.ts", line: 45, column: 12 },
        },
      },
      { name: "lists users", status: "passed", duration: 18 },
      { name: "updates a user", status: "passed", duration: 22 },
    ],
  },
  {
    name: "Database",
    file: "src/db.test.ts",
    tests: [
      {
        name: "rolls back a failed migration",
        status: "failed",
        duration: 310,
        error: {
          message: "Expected table users to exist",
          stack:
            "AssertionError: Expected table users to exist\n    at src/db.test.ts:88:5",
          location: { file: "src/db.test.ts", line: 88, column: 5 },
        },
      },
      { name: "runs migrations", status: "passed", duration: 140 },
      { name: "seeds fixtures", status: "passed", duration: 96 },
      { name: "backs up nightly", status: "skipped" },
    ],
  },
]

const ORDER = RUN.flatMap((suite, suiteIndex) =>
  suite.tests.map((_, testIndex) => [suiteIndex, testIndex] as const)
)

function getRunAt(step: number): TestSuiteData[] {
  return RUN.map((suite, suiteIndex) => ({
    ...suite,
    tests: suite.tests.map((test, testIndex) => {
      const position = ORDER.findIndex(
        ([suitePosition, testPosition]) =>
          suitePosition === suiteIndex && testPosition === testIndex
      )
      if (position < step) return test
      return {
        name: test.name,
        status: position === step ? "running" : "pending",
      }
    }),
  }))
}

export function TestResultsDemo() {
  const [run, setRun] = React.useState(0)
  const [step, setStep] = React.useState(0)

  React.useEffect(() => {
    setStep(0)
    const timer = window.setInterval(() => {
      setStep((value) => {
        if (value + 1 >= ORDER.length) window.clearInterval(timer)
        return value + 1
      })
    }, 450)
    return () => window.clearInterval(timer)
  }, [run])

  const isDone = step >= ORDER.length
  const current = ORDER[step]

  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-12)">
      <TestResults
        key={run}
        suites={getRunAt(step)}
        status={isDone ? "complete" : "running"}
        duration={isDone ? 3250 : undefined}
        currentTest={
          current ? RUN[current[0]].tests[current[1]].name : undefined
        }
        onFixFailures={() => {}}
        onOpenLocation={() => {}}
      />
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={!isDone}
        onClick={() => setRun((value) => value + 1)}
      >
        Run again
      </Button>
    </div>
  )
}
