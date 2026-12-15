import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  ToolCall,
  ToolCallApproval,
  ToolCallArguments,
  ToolCallChildren,
  ToolCallContent,
  ToolCallGroup,
  ToolCallHeader,
  ToolCallIcon,
  ToolCallInput,
  ToolCallMethod,
  ToolCallOutput,
  ToolCallPhrase,
  ToolCallRequest,
  ToolCallResult,
  ToolCallSection,
  ToolCallStatus,
  ToolCallTarget,
  ToolCallText,
  ToolCallTitle,
  ToolCallTool,
  type ToolCallApprovalState,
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

const FILES = [
  "src/chat/tool-call.tsx",
  "src/chat/marker.tsx",
  "src/chat/chat-input.tsx",
  "src/chat/message.tsx",
  "src/lib/agent-status.ts",
]

function ApprovalPreview() {
  const [approval, setApproval] =
    React.useState<ToolCallApprovalState>("requested")
  const isRequested = approval === "requested"
  return (
    <View className="gap-2 self-stretch">
      <ToolCall
        kind="mcp"
        server="GitHub"
        status={
          approval === "denied"
            ? "cancelled"
            : approval === "approved"
              ? "success"
              : "pending"
        }
        approval={approval}
        title={
          <ToolCallPhrase
            verb={isRequested ? "Wants to merge" : "Merged"}
            target={<ToolCallTarget value="#482" />}
          />
        }
        tool="merge_pull_request"
      >
        <ToolCallArguments
          args={{
            repo: "sharphaw/fabricator-ui",
            pull_number: 482,
            merge_method: "squash",
          }}
        />
        {isRequested ? (
          <ToolCallApproval
            onApprove={() => setApproval("approved")}
            onAlwaysAllow={() => setApproval("approved")}
            onDeny={() => setApproval("denied")}
          >
            Merge this pull request into main?
          </ToolCallApproval>
        ) : null}
      </ToolCall>
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={isRequested}
        onPress={() => setApproval("requested")}
      >
        Ask again
      </Button>
    </View>
  )
}

function LiveGroupPreview() {
  const [run, setRun] = React.useState(0)
  const [count, setCount] = React.useState(0)
  React.useEffect(() => {
    setCount(0)
    const timer = setInterval(() => {
      setCount((value) => {
        if (value + 1 >= FILES.length + 1) clearInterval(timer)
        return Math.min(value + 1, FILES.length + 1)
      })
    }, 700)
    return () => clearInterval(timer)
  }, [run])
  const isDone = count > FILES.length
  return (
    <View className="gap-2 self-stretch">
      <ToolCallGroup key={run} liveEdge={3} defaultOpen>
        {FILES.slice(0, Math.min(count + 1, FILES.length)).map(
          (file, index) => (
            <ToolCall
              key={file}
              kind="read"
              status={index < count ? "success" : "running"}
              title={
                <ToolCallPhrase
                  verb={index < count ? "Read" : "Reading"}
                  target={<ToolCallTarget kind="file" value={file} />}
                />
              }
            />
          )
        )}
      </ToolCallGroup>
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
  )
}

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
  const [agentStartedAt] = React.useState(() => Date.now() - 8000)

  return (
    <ExampleWrapper>
      <Example title="Streaming">
        <View className="gap-2 self-stretch">
          <ToolCall
            key={run}
            kind="terminal"
            status={isDone ? "success" : "running"}
            title={
              <ToolCallPhrase
                verb={isDone ? "Ran" : "Running"}
                target={
                  <ToolCallTarget
                    kind="code"
                    value="bun test tests/a11y.test.tsx"
                  />
                }
              />
            }
            result={isDone ? "4 passed" : undefined}
            startedAt={startedAt}
            endedAt={endedAt}
            onStop={() => setEndedAt(Date.now())}
          >
            <ToolCallOutput output={OUTPUT.slice(1, lines).join("\n")} />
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
          <ToolCall
            kind="search"
            status="pending"
            title={
              <ToolCallPhrase
                verb="Searching for"
                target={<ToolCallTarget kind="quote" value="ContextMeter" />}
              />
            }
            tool="grep"
          />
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
          <ToolCall
            kind="terminal"
            status="cancelled"
            approval="denied"
            title="Push to main"
            tool="git push"
          />
        </View>
      </Example>
      <Example title="Approval">
        <ApprovalPreview />
      </Example>
      <Example title="Kinds">
        <View className="gap-2 self-stretch">
          <ToolCall
            kind="edit"
            status="success"
            title={
              <ToolCallPhrase
                verb="Edited"
                target={
                  <ToolCallTarget kind="file" value="src/chat/tool-call.tsx" />
                }
              />
            }
            result={
              <>
                <ToolCallResult tone="success">+12</ToolCallResult>
                <ToolCallResult tone="error">−3</ToolCallResult>
              </>
            }
          />
          <ToolCall
            kind="web"
            status="success"
            title={
              <ToolCallPhrase
                verb="Read"
                target={
                  <ToolCallTarget
                    kind="url"
                    value="https://reactnative.dev/docs/pressable"
                  />
                }
              />
            }
            startedAt={0}
            endedAt={1400}
          />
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
          <ToolCall
            kind="thinking"
            status="success"
            title="Thought for 4s"
            defaultOpen={false}
          >
            <ToolCallText>
              The rail should start under the parent's icon so nested icons line
              up with its title.
            </ToolCallText>
          </ToolCall>
        </View>
      </Example>
      <Example title="Sub-agent">
        <View className="self-stretch">
          <ToolCall
            kind="agent"
            status="running"
            title={
              <ToolCallPhrase
                verb="Exploring"
                target={<ToolCallTarget value="how Marker pulses" />}
              />
            }
            tool="explore"
            startedAt={agentStartedAt}
          >
            <ToolCallSection label="Brief">
              <ToolCallText>
                Find where Marker's pulse comes from and whether Tool Call can
                share it.
              </ToolCallText>
            </ToolCallSection>
            <ToolCallChildren>
              <ToolCall
                kind="search"
                status="success"
                title={
                  <ToolCallPhrase
                    verb="Searched for"
                    target={<ToolCallTarget kind="quote" value="usePulse" />}
                    suffix="4 results"
                  />
                }
              />
              <ToolCall
                kind="read"
                status="running"
                title={
                  <ToolCallPhrase
                    verb="Reading"
                    target={
                      <ToolCallTarget
                        kind="file"
                        value="registry/native/ui/skeleton.tsx"
                      />
                    }
                  />
                }
              />
            </ToolCallChildren>
          </ToolCall>
        </View>
      </Example>
      <Example title="Group">
        <LiveGroupPreview />
      </Example>
      <Example title="Custom header">
        <View className="self-stretch">
          <ToolCall
            kind="terminal"
            status="warning"
            startedAt={0}
            endedAt={4200}
            defaultOpen={false}
          >
            <ToolCallHeader>
              <ToolCallIcon />
              <ToolCallTitle>Ran the linter</ToolCallTitle>
              <ToolCallTool>oxlint</ToolCallTool>
              <ToolCallStatus>
                <ToolCallResult tone="warning">2 warnings</ToolCallResult>
              </ToolCallStatus>
            </ToolCallHeader>
            <ToolCallContent>
              <ToolCallInput input={{ paths: ["src/chat"] }} />
            </ToolCallContent>
          </ToolCall>
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { ToolCallExample }
