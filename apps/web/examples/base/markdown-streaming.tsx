"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { Markdown } from "@/styles/base-fabricator/ui/markdown"

const REPLY = `The timeout comes from \`tool.call\`, which never sees an abort signal. **Three changes** fix it:

1. Create an \`AbortController\` per task.
2. Abort it after \`task.timeoutMs\`.
3. Clear the timer in a \`finally\`, so a fast tool doesn't leave it running.

| Tool | Before | After |
| --- | --- | --- |
| search | 30s hang | 8s, then retry |
| fetch | 30s hang | 5s, then retry |

\`\`\`ts
const controller = new AbortController()
const timeout = setTimeout(() => controller.abort(), task.timeoutMs)
\`\`\`

See the [runner docs](https://example.com) for the retry policy.`

// A few characters at a time, as tokens arrive from a model.
const CHUNK = 6

export function MarkdownStreaming() {
  const [run, setRun] = React.useState(0)
  const [length, setLength] = React.useState(0)

  React.useEffect(() => {
    setLength(0)
    const timer = window.setInterval(() => {
      setLength((value) => {
        if (value + CHUNK >= REPLY.length) window.clearInterval(timer)
        return Math.min(value + CHUNK, REPLY.length)
      })
    }, 40)
    return () => window.clearInterval(timer)
  }, [run])

  const isDone = length >= REPLY.length

  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-gap-16)">
      <Markdown size="sm" streaming={!isDone} className="min-h-80">
        {REPLY.slice(0, length)}
      </Markdown>
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={!isDone}
        onClick={() => setRun((value) => value + 1)}
      >
        Stream again
      </Button>
    </div>
  )
}
