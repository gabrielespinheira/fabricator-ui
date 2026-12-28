import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { parseJUnitXml } from "@/registry/fabricator/shared/lib/test-results-model"
import {
  TestResults,
  type TestSuiteData,
} from "@/registry/native/ui/test-results"

const REPORT = `<testsuites>
  <testsuite name="src/chat.test.ts" file="src/chat.test.ts">
    <testsuite name="Chat input">
      <testcase name="sends on Enter" time="0.021" />
      <testcase name="keeps a draft per thread" time="0.034" />
      <testcase name="pastes an image as an attachment" time="0.118">
        <failure message="Expected 1 attachment, received 0">AssertionError: Expected 1 attachment, received 0
    at src/chat.test.ts:72:18</failure>
      </testcase>
      <testcase name="mentions a file" time="0"><skipped /></testcase>
    </testsuite>
  </testsuite>
</testsuites>`

const SUITES = parseJUnitXml(REPORT)

const PASSED: TestSuiteData[] = [
  {
    name: "Authentication",
    tests: Array.from({ length: 15 }, (_, index) => ({
      name: `case ${index + 1}`,
      status: "passed" as const,
    })),
  },
]

function TestResultsExample() {
  const [step, setStep] = React.useState(0)
  React.useEffect(() => {
    const timer = setInterval(
      () => setStep((value) => (value >= 6 ? 0 : value + 1)),
      600
    )
    return () => clearInterval(timer)
  }, [])

  return (
    <ExampleWrapper>
      <Example title="In a reply">
        <View className="self-stretch">
          <TestResults
            variant="line"
            command="bun test auth"
            suites={PASSED}
            duration={3250}
          />
          <TestResults
            variant="line"
            command="bun test chat"
            suites={SUITES}
            duration={412}
            defaultOpen
            onFixFailures={() => {}}
            onRunAgain={() => {}}
            onOpenLocation={() => {}}
          />
        </View>
      </Example>
      <Example title="From a report">
        <View className="self-stretch">
          <TestResults
            suites={SUITES}
            duration={412}
            onFixFailures={() => {}}
            onOpenLocation={() => {}}
          />
        </View>
      </Example>
      <Example title="States">
        <View className="gap-3 self-stretch">
          <TestResults
            status="running"
            currentTest="handles expired tokens"
            suites={[
              {
                name: "Authentication",
                tests: Array.from({ length: 6 }, (_, index) => ({
                  name: `case ${index + 1}`,
                  status:
                    index < step
                      ? ("passed" as const)
                      : index === step
                        ? ("running" as const)
                        : ("pending" as const),
                })),
              },
            ]}
          />
          <TestResults suites={PASSED} duration={3250} defaultOpen={false} />
          <TestResults
            suites={[]}
            emptyMessage="The filter tests/a11y/** matched no files."
          />
          <TestResults
            suites={[]}
            status="error"
            error="SyntaxError: Unexpected token '<' in setup.ts:3"
            onRunAgain={() => {}}
          />
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { TestResultsExample }
