"use client"

import { parseJUnitXml } from "@/styles/radix-fabricator/lib/test-results-model"
import { TestResults } from "@/styles/radix-fabricator/ui/test-results"

// What `bun test --reporter=junit` writes, read as it is.
const REPORT = `<?xml version="1.0" encoding="UTF-8"?>
<testsuites name="bun test" tests="4" failures="1" time="0.412">
  <testsuite name="src/chat.test.ts" file="src/chat.test.ts">
    <testsuite name="Chat input">
      <testcase name="sends on Enter" time="0.021" />
      <testcase name="keeps a draft per thread" time="0.034" />
      <testcase name="pastes an image as an attachment" time="0.118">
        <failure message="Expected 1 attachment, received 0" type="AssertionError">AssertionError: Expected 1 attachment, received 0
    at &lt;anonymous&gt; (src/chat.test.ts:72:18)</failure>
      </testcase>
      <testcase name="mentions a file" time="0"><skipped /></testcase>
    </testsuite>
  </testsuite>
</testsuites>`

const SUITES = parseJUnitXml(REPORT)

export function TestResultsReport() {
  return (
    <div className="w-full max-w-xl">
      <TestResults suites={SUITES} duration={412} />
    </div>
  )
}
