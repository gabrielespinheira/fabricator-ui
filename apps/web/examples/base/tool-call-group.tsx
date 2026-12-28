"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ToolCall,
  ToolCallGroup,
  ToolCallInput,
  ToolCallPhrase,
  ToolCallTarget,
} from "@/styles/base-fabricator/ui/tool-call"

const FILES = [
  "registry/ui/chat-input.tsx",
  "registry/ui/marker.tsx",
  "registry/ui/message.tsx",
  "registry/ui/attachment.tsx",
  "registry/ui/model-picker.tsx",
  "registry/ui/questionnaire.tsx",
  "registry/ui/tool-call.tsx",
]

export function ToolCallGroupDemo() {
  const [run, setRun] = React.useState(0)
  const [done, setDone] = React.useState(0)

  React.useEffect(() => {
    setDone(0)
    const timer = window.setInterval(() => {
      setDone((count) => {
        if (count + 1 >= FILES.length) window.clearInterval(timer)
        return Math.min(count + 1, FILES.length)
      })
    }, 700)
    return () => window.clearInterval(timer)
  }, [run])

  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-4)">
      <ToolCallGroup>
        <ToolCall
          kind="read"
          status="success"
          title={
            <ToolCallPhrase
              verb="Read"
              target={
                <ToolCallTarget
                  kind="file"
                  value="registry/ui/chat-input.tsx"
                />
              }
            />
          }
          startedAt={0}
          endedAt={40}
        />
        <ToolCall
          kind="read"
          status="success"
          title={
            <ToolCallPhrase
              verb="Read"
              target={
                <ToolCallTarget kind="file" value="registry/ui/marker.tsx" />
              }
            />
          }
          startedAt={60}
          endedAt={82}
        />
        <ToolCall
          kind="terminal"
          status="error"
          title="Ran the type check"
          tool="tsc --noEmit"
          result="Exit 2"
          startedAt={100}
          endedAt={4200}
        />
        <ToolCall
          kind="search"
          status="success"
          title={
            <ToolCallPhrase
              verb="Searched for"
              target={<ToolCallTarget kind="quote" value="ContextMeter" />}
              suffix="12 results"
            />
          }
          startedAt={4300}
          endedAt={4500}
          defaultOpen={false}
        >
          <ToolCallInput
            input={{ pattern: "ContextMeter", path: "registry" }}
          />
        </ToolCall>
      </ToolCallGroup>
      <ToolCallGroup key={run} liveEdge={3} defaultOpen>
        {FILES.slice(0, done + 1).map((file, index) => (
          <ToolCall
            key={file}
            kind="read"
            status={index < done ? "success" : "running"}
            title={
              <ToolCallPhrase
                verb={index < done ? "Read" : "Reading"}
                target={<ToolCallTarget kind="file" value={file} />}
              />
            }
          />
        ))}
      </ToolCallGroup>
      <Button
        variant="outline"
        size="sm"
        className="mt-3 self-start"
        disabled={done < FILES.length}
        onClick={() => setRun((value) => value + 1)}
      >
        Run again
      </Button>
    </div>
  )
}
