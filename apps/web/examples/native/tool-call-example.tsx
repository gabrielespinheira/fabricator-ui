import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  ToolCall,
  ToolCallGroup,
  ToolCallInput,
  ToolCallMethod,
  ToolCallOutput,
  ToolCallRequest,
} from "@/registry/native/ui/tool-call"

const OUTPUT = [
  "$ bun test tests/a11y.test.tsx",
  "bun test v1.3.4",
  "",
  "tests/a11y.test.tsx:",
  "✓ button has an accessible name [12ms]",
  "✓ dialog traps focus [48ms]",
  "✓ menu supports arrow keys [31ms]",
  "✓ tooltip opens on focus [27ms]",
  "",
  " 4 pass",
  " 0 fail",
]

const BUILD_LOG = [
  "$ bun run build",
  "transforming (412) src/chat/tool-call.tsx",
  "src/chat/tool-call.tsx:42:7",
  "error TS2322: Type 'string' is not assignable to type 'ToolCallStatus'.",
  "Found 1 error.",
].join("\n")

function ToolCallExample() {
  const [run, setRun] = React.useState(0)
  const [lines, setLines] = React.useState(0)
  const [startedAt, setStartedAt] = React.useState<number>()
  const [endedAt, setEndedAt] = React.useState<number>()

  React.useEffect(() => {
    setStartedAt(Date.now())
    setEndedAt(undefined)
    setLines(0)
    const timer = setInterval(() => {
      setLines((count) => {
        if (count + 1 >= OUTPUT.length) {
          clearInterval(timer)
          setEndedAt(Date.now())
        }
        return Math.min(count + 1, OUTPUT.length)
      })
    }, 450)
    return () => clearInterval(timer)
  }, [run])

  const isDone = lines >= OUTPUT.length

  return (
    <ExampleWrapper>
      <Example title="Streaming">
        <View className="gap-2 self-stretch">
          <ToolCall
            key={run}
            kind="terminal"
            status={isDone ? "success" : "running"}
            title={
              isDone ? "Ran accessibility tests" : "Running accessibility tests"
            }
            tool="terminal.run"
            startedAt={startedAt}
            endedAt={endedAt}
            onStop={() => setEndedAt(Date.now())}
          >
            <ToolCallOutput output={OUTPUT.slice(0, lines).join("\n")} />
          </ToolCall>
          <ToolCall
            kind="request"
            status="success"
            title="Checked the preview deploy"
            meta={
              <ToolCallMethod method="GET" path="/api/deployments/dpl_8Fq" />
            }
            result="200"
            startedAt={0}
            endedAt={312}
            defaultOpen={false}
          >
            <ToolCallRequest
              response={{ state: "READY", url: "fabricator-8fq.vercel.app" }}
            />
          </ToolCall>
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            disabled={!isDone}
            onPress={() => setRun((value) => value + 1)}
          >
            Run again
          </Button>
        </View>
      </Example>
      <Example title="States">
        <View className="gap-2 self-stretch">
          <ToolCall status="pending" title="Waiting to search" tool="grep" />
          <ToolCall
            kind="terminal"
            status="success"
            title="Ran accessibility tests"
            tool="terminal.run"
            startedAt={0}
            endedAt={6100}
          />
          <ToolCall
            kind="terminal"
            status="error"
            title="Build failed"
            tool="terminal.run"
            result="Exit 1"
            startedAt={0}
            endedAt={9400}
            onRetry={() => {}}
          >
            <ToolCallOutput output={BUILD_LOG} maxLines={3} />
          </ToolCall>
          <ToolCall
            kind="terminal"
            status="cancelled"
            title="Watching for changes"
            tool="terminal.run"
            startedAt={0}
            endedAt={130_000}
          />
        </View>
      </Example>
      <Example title="Group">
        <View className="self-stretch">
          <ToolCallGroup summary="read 2 files, 1 search" defaultOpen>
            <ToolCall
              status="success"
              title="Read chat-input.tsx"
              tool="read"
              startedAt={0}
              endedAt={40}
            />
            <ToolCall
              status="success"
              title="Read marker.tsx"
              tool="read"
              startedAt={0}
              endedAt={22}
            />
            <ToolCall
              status="success"
              title="Searched for ContextMeter"
              tool="grep"
              result="12 hits"
              startedAt={0}
              endedAt={2200}
              defaultOpen={false}
            >
              <ToolCallInput input={{ pattern: "ContextMeter" }} />
            </ToolCall>
          </ToolCallGroup>
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { ToolCallExample }
