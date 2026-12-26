"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/styles/base-fabricator/ui/reasoning"

const THINKING = `**Reading the composer**

The mention chip is drawn by the textarea, so a picked file has to go through \`addMention\` rather than a plain text insert.

**Planning the fix**

Keep the chip in the draft, send its \`id\` with the message parts, and let the reply cite it as a reference. Two files change: \`chat-input.tsx\` and the thread's send handler.`

export function ReasoningDemo() {
  const [length, setLength] = React.useState(0)
  const [startedAt, setStartedAt] = React.useState<number>()
  const [endedAt, setEndedAt] = React.useState<number>()
  const [run, setRun] = React.useState(0)

  React.useEffect(() => {
    setLength(0)
    setEndedAt(undefined)
    const start = Date.now()
    setStartedAt(start)
    const timer = setInterval(() => {
      setLength((current) => {
        const next = Math.min(THINKING.length, current + 6)
        if (next === THINKING.length) {
          clearInterval(timer)
          setEndedAt(Date.now())
        }
        return next
      })
    }, 40)
    return () => clearInterval(timer)
  }, [run])

  const streaming = endedAt === undefined
  return (
    <div className="flex w-full max-w-md flex-col items-start gap-(--density-gap-16)">
      <Reasoning
        className="w-full"
        streaming={streaming}
        startedAt={startedAt}
        endedAt={endedAt}
        visibility="summary"
      >
        <ReasoningTrigger />
        <ReasoningContent>{THINKING.slice(0, length)}</ReasoningContent>
      </Reasoning>
      <Button
        variant="outline"
        size="sm"
        disabled={streaming}
        onClick={() => setRun((value) => value + 1)}
      >
        Think again
      </Button>
    </div>
  )
}
