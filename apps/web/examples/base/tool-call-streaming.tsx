"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ToolCall,
  ToolCallInput,
  ToolCallOutput,
  ToolCallPhrase,
  ToolCallTarget,
} from "@/styles/base-fabricator/ui/tool-call"

const INPUT = JSON.stringify(
  { command: "bun run lint --fix", cwd: "apps/web", timeout: 120 },
  null,
  2
)

const OUTPUT = [
  "$ oxlint --fix apps/web",
  "Checking 1,284 files",
  "  registry/ui/tool-call.tsx",
  "    fixed: prefer-const (2)",
  "  registry/ui/chat-input.tsx",
  "    fixed: no-unused-vars (1)",
  "Found 0 warnings and 0 errors.",
  "Finished in 1.4s on 1,284 files with 92 rules.",
]

// The arguments arrive a few characters at a time (the AI SDK's
// `input-streaming`), then the command runs and prints line by line.
export function ToolCallStreaming() {
  const [run, setRun] = React.useState(0)
  const [step, setStep] = React.useState(0)
  const [startedAt, setStartedAt] = React.useState<number>()
  const inputSteps = Math.ceil(INPUT.length / 6)
  const total = inputSteps + 3 + OUTPUT.length

  React.useEffect(() => {
    setStep(0)
    setStartedAt(undefined)
    const timer = window.setInterval(() => {
      setStep((value) => {
        if (value + 1 >= total) window.clearInterval(timer)
        return Math.min(value + 1, total)
      })
    }, 120)
    return () => window.clearInterval(timer)
  }, [run, total])

  const isStreamingInput = step < inputSteps
  const lines = Math.max(0, Math.floor((step - inputSteps - 3) / 1))
  const isDone = step >= total
  React.useEffect(() => {
    if (!isStreamingInput && startedAt === undefined) setStartedAt(Date.now())
  }, [isStreamingInput, startedAt])

  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-4)">
      <ToolCall
        key={run}
        kind="terminal"
        status={isStreamingInput ? "pending" : isDone ? "success" : "running"}
        title={
          <ToolCallPhrase
            verb={isDone ? "Ran" : "Running"}
            target={<ToolCallTarget kind="code" value="bun run lint --fix" />}
          />
        }
        startedAt={startedAt}
        endedAt={isDone && startedAt ? startedAt + 1400 : undefined}
        collapseOnComplete={false}
      >
        <ToolCallInput
          input={
            isStreamingInput ? INPUT.slice(0, step * 6) : JSON.parse(INPUT)
          }
          streaming={isStreamingInput}
        />
        {isStreamingInput ? null : (
          <ToolCallOutput output={OUTPUT.slice(0, lines).join("\n")} />
        )}
      </ToolCall>
      <Button
        variant="outline"
        size="sm"
        className="mt-3 self-start"
        disabled={!isDone}
        onClick={() => setRun((value) => value + 1)}
      >
        Stream again
      </Button>
    </div>
  )
}
