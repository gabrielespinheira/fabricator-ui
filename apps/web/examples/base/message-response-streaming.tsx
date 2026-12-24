"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { Message, MessageContent } from "@/styles/base-fabricator/ui/message"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

const REPLY = `The timeout comes from \`tool.call\`, which never sees an abort signal. **Three changes** fix it:

1. Create an \`AbortController\` per task.
2. Abort it after \`task.timeoutMs\`.
3. Clear the timer in a \`finally\`, so a fast tool doesn't leave it running.

\`\`\`ts
const controller = new AbortController()
const timeout = setTimeout(() => controller.abort(), task.timeoutMs)
\`\`\`

Run \`/review\` on @src/runner.ts once it's in.`

const KNOWN = new Set(["/review", "@src/runner.ts"])

function isKnownMention(mention: string) {
  return KNOWN.has(mention)
}

// A few characters at a time, as tokens arrive from a model, after a
// moment of thinking.
const CHUNK = 6
const THINKING_MS = 900

export function MessageResponseStreaming() {
  const [run, setRun] = React.useState(0)
  const [length, setLength] = React.useState(0)

  React.useEffect(() => {
    let timer = 0
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => {
        setLength((value) => {
          if (value + CHUNK >= REPLY.length) window.clearInterval(timer)
          return Math.min(value + CHUNK, REPLY.length)
        })
      }, 40)
    }, THINKING_MS)
    return () => {
      window.clearTimeout(start)
      window.clearInterval(timer)
    }
  }, [run])

  const isDone = length >= REPLY.length

  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-16) py-10">
      <Message className="min-h-96">
        <MessageContent>
          <MessageResponse
            streaming={!isDone}
            mentions={["@", "/"]}
            isKnownMention={isKnownMention}
          >
            {REPLY.slice(0, length)}
          </MessageResponse>
        </MessageContent>
      </Message>
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={!isDone}
        onClick={() => {
          setLength(0)
          setRun((value) => value + 1)
        }}
      >
        Replay
      </Button>
    </div>
  )
}
