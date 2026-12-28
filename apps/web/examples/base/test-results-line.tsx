"use client"

import {
  TestResults,
  type TestSuiteData,
} from "@/styles/base-fabricator/ui/test-results"

const PASSED: TestSuiteData[] = [
  {
    name: "Composer",
    file: "src/composer.test.ts",
    tests: [
      { name: "keeps the draft", status: "passed", duration: 21 },
      { name: "sends on Enter", status: "passed", duration: 18 },
      { name: "pastes an image", status: "passed", duration: 34 },
    ],
  },
]

const FAILED: TestSuiteData[] = [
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
          location: { file: "src/user.test.ts", line: 45 },
        },
      },
      { name: "lists users", status: "passed", duration: 18 },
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
          location: { file: "src/db.test.ts", line: 88 },
        },
      },
      { name: "runs migrations", status: "passed", duration: 140 },
    ],
  },
]

const RUNNING: TestSuiteData[] = [
  {
    name: "Composer",
    tests: PASSED[0].tests.map((test, index) =>
      index === 0 ? test : { name: test.name, status: "pending" }
    ),
  },
]

export function TestResultsLineExample() {
  return (
    <div className="flex w-full max-w-xl flex-col">
      <TestResults
        variant="line"
        command="bun test composer"
        status="running"
        suites={RUNNING}
      />
      <TestResults
        variant="line"
        command="bun test composer"
        suites={PASSED}
        duration={412}
      />
      <TestResults
        variant="line"
        command="bun test"
        suites={FAILED}
        defaultOpen
        onFixFailures={() => {}}
        onRunAgain={() => {}}
        onOpenLocation={() => {}}
      />
    </div>
  )
}
