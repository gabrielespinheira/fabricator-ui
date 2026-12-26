"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { Reasoning } from "@/styles/base-fabricator/ui/reasoning"

export function ReasoningHidden() {
  const [startedAt, setStartedAt] = React.useState(() => Date.now())
  const [endedAt, setEndedAt] = React.useState<number>()

  React.useEffect(() => {
    if (endedAt !== undefined) return
    const timer = setTimeout(() => setEndedAt(Date.now()), 3200)
    return () => clearTimeout(timer)
  }, [endedAt])

  return (
    <div className="flex w-full max-w-md flex-col items-start gap-(--density-gap-16)">
      <Reasoning
        className="w-full"
        visibility="hidden"
        streaming={endedAt === undefined}
        startedAt={startedAt}
        endedAt={endedAt}
      />
      <Button
        variant="outline"
        size="sm"
        disabled={endedAt === undefined}
        onClick={() => {
          setStartedAt(Date.now())
          setEndedAt(undefined)
        }}
      >
        Think again
      </Button>
    </div>
  )
}
