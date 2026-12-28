import { describe, expect, it } from "vitest"

import {
  filterTestSuites,
  getDefaultTestFilter,
  getStackLocation,
  getTestCounts,
  getTestCountsSummary,
  getTestFailures,
  getTestLocationLabel,
  getTestRunCounts,
  getTestSuiteStatus,
  getTestSummaryStatuses,
  InvalidTestReportError,
  parseJUnitXml,
  parseVitestJson,
  sortTestSuites,
  type TestCase,
  type TestSuite,
} from "./test-results-model"

const test = (name: string, status: TestCase["status"]): TestCase => ({
  name,
  status,
})

const SUITES: TestSuite[] = [
  {
    name: "Authentication",
    tests: [test("signs in", "passed"), test("signs out", "passed")],
  },
  {
    name: "User API",
    tests: [test("creates a user", "failed"), test("lists users", "passed")],
  },
  {
    name: "Database",
    tests: [test("migrates", "skipped"), test("seeds", "passed")],
  },
]

describe("getTestFailures", () => {
  it("lists what failed with its suite, in the order it ran", () => {
    expect(
      getTestFailures([
        ...SUITES,
        { name: "Billing", tests: [test("prorates", "failed")] },
      ]).map(({ suite, test }) => `${suite.name}: ${test.name}`)
    ).toEqual(["User API: creates a user", "Billing: prorates"])
  })
})

describe("getTestLocationLabel", () => {
  it("names the file and the line, and the file alone without one", () => {
    expect(
      getTestLocationLabel({ file: "/repo/src/user.test.ts", line: 45 })
    ).toBe("user.test.ts:45")
    expect(getTestLocationLabel({ file: "user.test.ts" })).toBe("user.test.ts")
  })
})

describe("getTestCounts", () => {
  it("counts each status and the total", () => {
    expect(getTestRunCounts(SUITES)).toEqual({
      passed: 4,
      failed: 1,
      skipped: 1,
      running: 0,
      pending: 0,
      total: 6,
    })
  })

  it("counts one suite", () => {
    expect(getTestCounts(SUITES[1].tests)).toMatchObject({
      passed: 1,
      failed: 1,
      total: 2,
    })
  })
})

describe("getTestCountsSummary", () => {
  it("lists the non-zero counts, failures first", () => {
    expect(getTestCountsSummary(getTestCounts(SUITES[1].tests))).toBe(
      "1 failed · 1 passed"
    )
    expect(
      getTestCountsSummary({
        passed: 3,
        failed: 0,
        skipped: 1,
        running: 0,
        pending: 0,
        total: 4,
      })
    ).toBe("3 passed · 1 skipped")
  })
})

describe("getTestSummaryStatuses", () => {
  const counts = (passed: number, failed: number, skipped: number) => ({
    passed,
    failed,
    skipped,
    running: 0,
    pending: 0,
    total: passed + failed + skipped,
  })

  it("keeps the counts that aren't zero, in reading order", () => {
    expect(getTestSummaryStatuses(counts(7, 2, 1))).toEqual([
      "passed",
      "failed",
      "skipped",
    ])
    expect(getTestSummaryStatuses(counts(7, 0, 0))).toEqual(["passed"])
    expect(getTestSummaryStatuses(counts(0, 3, 0))).toEqual(["failed"])
  })

  it("shows 0 passed before anything has finished", () => {
    expect(getTestSummaryStatuses(counts(0, 0, 0))).toEqual(["passed"])
  })
})

describe("getTestSuiteStatus", () => {
  it("is the most urgent test's status", () => {
    expect(getTestSuiteStatus(SUITES[1])).toBe("error")
    expect(getTestSuiteStatus(SUITES[0])).toBe("success")
    expect(
      getTestSuiteStatus({ name: "a", tests: [test("x", "running")] })
    ).toBe("running")
    expect(
      getTestSuiteStatus({ name: "a", tests: [test("x", "skipped")] })
    ).toBe("skipped")
    expect(getTestSuiteStatus({ name: "a", tests: [] })).toBe("pending")
  })
})

describe("sortTestSuites", () => {
  it("puts failing suites first and keeps the rest in order", () => {
    expect(sortTestSuites(SUITES).map((suite) => suite.name)).toEqual([
      "User API",
      "Authentication",
      "Database",
    ])
  })
})

describe("filterTestSuites", () => {
  it("keeps only the matching tests and drops empty suites", () => {
    expect(filterTestSuites(SUITES, "failed")).toEqual([
      { name: "User API", tests: [test("creates a user", "failed")] },
    ])
    expect(filterTestSuites(SUITES, "skipped")).toEqual([
      { name: "Database", tests: [test("migrates", "skipped")] },
    ])
    expect(filterTestSuites(SUITES, "all")).toBe(SUITES)
  })
})

describe("getDefaultTestFilter", () => {
  it("shows failures first when there are any", () => {
    expect(getDefaultTestFilter(getTestRunCounts(SUITES))).toBe("failed")
    expect(getDefaultTestFilter(getTestRunCounts([SUITES[0]]))).toBe("all")
  })
})

describe("getStackLocation", () => {
  it("finds the first frame outside node_modules", () => {
    expect(
      getStackLocation(
        [
          "    at node_modules/bun-test/utils.js:391:28",
          "    at Object.<anonymous> (src/user.test.ts:45:12)",
        ].join("\n")
      )
    ).toEqual({ file: "src/user.test.ts", line: 45, column: 12 })
  })

  it("reads file URLs and absolute paths", () => {
    expect(getStackLocation("at file:///repo/src/a.test.ts:3:9")).toEqual({
      file: "/repo/src/a.test.ts",
      line: 3,
      column: 9,
    })
  })

  it("returns nothing without a frame", () => {
    expect(getStackLocation("AssertionError")).toBeUndefined()
  })
})

describe("parseJUnitXml", () => {
  it("reads suites, cases, failures and skips", () => {
    const suites = parseJUnitXml(`<?xml version="1.0" encoding="UTF-8"?>
<testsuites name="bun test" tests="3">
  <testsuite name="User API" file="src/user.test.ts" tests="3">
    <testcase name="creates a new user" classname="User API" time="0.12">
      <failure message="Expected status 200, received 500" type="AssertionError"><![CDATA[AssertionError: Expected status 200, received 500
    at Object.<anonymous> (src/user.test.ts:45:12)]]></failure>
    </testcase>
    <testcase name="lists &amp; filters users" time="0.004" />
    <testcase name="deletes a user" time="0"><skipped /></testcase>
  </testsuite>
</testsuites>`)
    expect(suites).toEqual([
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
              stack:
                "AssertionError: Expected status 200, received 500\n    at Object.<anonymous> (src/user.test.ts:45:12)",
              location: { file: "src/user.test.ts", line: 45, column: 12 },
            },
          },
          { name: "lists & filters users", status: "passed", duration: 4 },
          { name: "deletes a user", status: "skipped", duration: 0 },
        ],
      },
    ])
  })

  it("nests describe suites under their file, as Bun writes them", () => {
    const suites = parseJUnitXml(`<testsuites>
  <testsuite name="src/auth.test.ts" file="src/auth.test.ts">
    <testsuite name="Authentication">
      <testcase name="signs in" time="0.01"/>
      <testcase name="refreshes" time="0.02"><error message="boom"/></testcase>
    </testsuite>
  </testsuite>
</testsuites>`)
    expect(suites).toHaveLength(1)
    expect(suites[0]).toMatchObject({
      name: "Authentication",
      file: "src/auth.test.ts",
    })
    expect(suites[0].tests[1]).toMatchObject({
      status: "failed",
      error: { message: "boom" },
    })
  })

  it("throws on text that isn't JUnit XML", () => {
    expect(() => parseJUnitXml("{}")).toThrow(InvalidTestReportError)
  })
})

describe("parseVitestJson", () => {
  it("groups assertions by their outer describe", () => {
    const suites = parseVitestJson({
      testResults: [
        {
          name: "/repo/src/user.test.ts",
          assertionResults: [
            {
              ancestorTitles: ["User API"],
              title: "creates a new user",
              status: "failed",
              duration: 120,
              failureMessages: [
                "AssertionError: expected 500 to be 200\n    at /repo/src/user.test.ts:45:12",
              ],
            },
            {
              ancestorTitles: ["User API"],
              title: "lists users",
              status: "passed",
              duration: 3,
              failureMessages: [],
            },
            {
              ancestorTitles: [],
              title: "loads",
              status: "pending",
              failureMessages: [],
            },
          ],
        },
      ],
    })
    expect(suites).toEqual([
      {
        name: "User API",
        file: "/repo/src/user.test.ts",
        tests: [
          {
            name: "creates a new user",
            status: "failed",
            duration: 120,
            error: {
              message: "AssertionError: expected 500 to be 200",
              stack: "    at /repo/src/user.test.ts:45:12",
              location: {
                file: "/repo/src/user.test.ts",
                line: 45,
                column: 12,
              },
            },
          },
          { name: "lists users", status: "passed", duration: 3 },
        ],
      },
      {
        name: "user.test.ts",
        file: "/repo/src/user.test.ts",
        tests: [{ name: "loads", status: "skipped" }],
      },
    ])
  })

  it("reads a report given as text", () => {
    expect(parseVitestJson(JSON.stringify({ testResults: [] }))).toEqual([])
  })

  it("throws on a report of another shape", () => {
    expect(() => parseVitestJson({ results: [] })).toThrow(
      InvalidTestReportError
    )
    expect(() => parseVitestJson("not json")).toThrow(InvalidTestReportError)
  })
})
