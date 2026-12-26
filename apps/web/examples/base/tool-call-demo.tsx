"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ToolCall,
  ToolCallApproval,
  ToolCallOutput,
  ToolCallPhrase,
  ToolCallResult,
  ToolCallTarget,
} from "@/styles/base-fabricator/ui/tool-call"

// One call, played on a clock: it asks to run, streams its output, succeeds
// and folds. A whole agent turn lives in Chain of Thought's demo.
const TICK = 450

const COMMAND = "bun test chat-input"

const OUTPUT = [
  "bun test v1.3.4",
  "",
  "registry/ui/chat-input.test.tsx:",
  "✓ sends on Enter [14ms]",
  "✓ keeps the draft while uploading [22ms]",
  "✓ restores the draft after a failed upload [31ms]",
  "✓ clears after send [9ms]",
  "",
  " 12 pass",
  " 0 fail",
]

type Answer = { decision: "allow" | "deny"; at: number }

export function ToolCallDemo() {
  const [run, setRun] = React.useState(0)
  const [tick, setTick] = React.useState(0)
  const [base, setBase] = React.useState<number>()
  const [answer, setAnswer] = React.useState<Answer>()

  React.useEffect(() => {
    setBase(Date.now())
    setTick(0)
    setAnswer(undefined)
    const timer = window.setInterval(() => {
      setTick((value) => value + 1)
    }, TICK)
    return () => window.clearInterval(timer)
  }, [run])

  const allowed = answer?.decision === "allow" ? answer.at : undefined
  const lines = allowed === undefined ? 0 : tick - allowed
  const done = allowed !== undefined && lines > OUTPUT.length
  const at = (value: number) =>
    base === undefined ? undefined : base + value * TICK

  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-4)">
      <ToolCall
        key={run}
        kind="terminal"
        status={
          answer?.decision === "deny"
            ? "cancelled"
            : done
              ? "success"
              : answer
                ? "running"
                : "pending"
        }
        approval={
          answer === undefined
            ? "requested"
            : answer.decision === "allow"
              ? "approved"
              : "denied"
        }
        title={
          <ToolCallPhrase
            verb={
              answer?.decision === "deny"
                ? "Didn't run"
                : done
                  ? "Ran"
                  : answer
                    ? "Running"
                    : "Wants to run"
            }
            target={<ToolCallTarget kind="code" value={COMMAND} />}
          />
        }
        result={
          done ? (
            <ToolCallResult tone="success">12 pass</ToolCallResult>
          ) : undefined
        }
        startedAt={allowed === undefined ? undefined : at(allowed)}
        endedAt={done ? at(allowed + OUTPUT.length + 1) : undefined}
      >
        {answer === undefined ? (
          <ToolCallApproval
            onApprove={() => setAnswer({ decision: "allow", at: tick })}
            onAlwaysAllow={() => setAnswer({ decision: "allow", at: tick })}
            onDeny={() => setAnswer({ decision: "deny", at: tick })}
          >
            Run <code className="font-mono">{COMMAND}</code>?
          </ToolCallApproval>
        ) : answer.decision === "allow" ? (
          <ToolCallOutput
            output={[`$ ${COMMAND}`, ...OUTPUT.slice(0, lines)].join("\n")}
          />
        ) : undefined}
      </ToolCall>

      <Button
        variant="outline"
        size="sm"
        className="mt-3 self-start"
        onClick={() => setRun((value) => value + 1)}
      >
        Replay
      </Button>
    </div>
  )
}
