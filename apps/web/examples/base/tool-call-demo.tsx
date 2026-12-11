"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ToolCall,
  ToolCallMethod,
  ToolCallOutput,
  ToolCallRequest,
} from "@/styles/base-fabricator/ui/tool-call"

const OUTPUT = [
  "$ bun test tests/a11y.test.tsx",
  "bun test v1.3.4",
  "",
  "tests/a11y.test.tsx:",
  "✓ button has an accessible name [12ms]",
  "✓ dialog traps focus [48ms]",
  "✓ menu supports arrow keys [31ms]",
  "✓ tooltip opens on focus [27ms]",
  "✓ toast announces politely [19ms]",
  "",
  " 5 pass",
  " 0 fail",
  "Ran 5 tests across 1 file. [412ms]",
]

export function ToolCallDemo() {
  const [run, setRun] = React.useState(0)
  const [lines, setLines] = React.useState(0)
  const [startedAt, setStartedAt] = React.useState<number>()
  const [endedAt, setEndedAt] = React.useState<number>()

  React.useEffect(() => {
    setStartedAt(Date.now())
    setEndedAt(undefined)
    setLines(0)
    const timer = window.setInterval(() => {
      setLines((count) => {
        if (count + 1 >= OUTPUT.length) {
          window.clearInterval(timer)
          setEndedAt(Date.now())
        }
        return Math.min(count + 1, OUTPUT.length)
      })
    }, 450)
    return () => window.clearInterval(timer)
  }, [run])

  const isDone = lines >= OUTPUT.length

  return (
    <div className="flex w-full max-w-xl flex-col gap-2">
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
        meta={<ToolCallMethod method="GET" path="/api/deployments/dpl_8Fq" />}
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
        className="mt-2 self-start"
        disabled={!isDone}
        onClick={() => setRun((value) => value + 1)}
      >
        Run again
      </Button>
    </div>
  )
}
