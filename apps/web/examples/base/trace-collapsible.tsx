"use client"

import * as React from "react"
import { ListChecksIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceDuration,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/styles/base-fabricator/ui/trace"

const JOBS = [
  { name: "Lint", ms: 900 },
  { name: "Type check", ms: 1600 },
  { name: "Unit tests", ms: 2400 },
]

export function TraceCollapsibleExample() {
  const [startedAt, setStartedAt] = React.useState<number>()
  const [now, setNow] = React.useState(0)

  React.useEffect(() => {
    if (startedAt === undefined) return
    const timer = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(timer)
  }, [startedAt])

  const elapsed = startedAt === undefined ? -1 : now - startedAt
  const total = JOBS.reduce((sum, job) => sum + job.ms, 0)
  const done = startedAt !== undefined && elapsed >= total
  let offset = 0
  const jobs = JOBS.map((job) => {
    const start = offset
    offset += job.ms
    const status =
      startedAt === undefined || elapsed < start
        ? ("pending" as const)
        : elapsed < offset
          ? ("running" as const)
          : ("success" as const)
    return {
      ...job,
      status,
      startedAt:
        startedAt !== undefined && elapsed >= start
          ? startedAt + start
          : undefined,
      endedAt: status === "success" ? (startedAt ?? 0) + offset : undefined,
    }
  })

  return (
    <div className="flex w-full max-w-md flex-col items-start gap-(--density-gap-16)">
      <Trace aria-label="Checks" className="w-full">
        <TraceCollapsible
          status={
            startedAt === undefined ? "pending" : done ? "success" : "running"
          }
          defaultOpen
          collapseOnComplete
        >
          <TraceCollapsibleTrigger>
            <TraceIcon>
              <ListChecksIcon />
            </TraceIcon>
            <TraceTitle>
              {done
                ? "Checks passed"
                : startedAt === undefined
                  ? "Waiting to run checks"
                  : "Running checks"}
            </TraceTitle>
            <TraceDescription>
              {jobs.filter((job) => job.status === "success").length} of{" "}
              {jobs.length}
            </TraceDescription>
            <TraceDuration
              startedAt={startedAt}
              endedAt={done ? (startedAt ?? 0) + total : undefined}
            />
          </TraceCollapsibleTrigger>
          <TraceCollapsibleContent>
            {jobs.map((job) => (
              <TraceLine key={job.name} status={job.status}>
                <TraceIcon />
                <TraceTitle>{job.name}</TraceTitle>
                <TraceDuration
                  startedAt={job.startedAt}
                  endedAt={job.endedAt}
                />
              </TraceLine>
            ))}
          </TraceCollapsibleContent>
        </TraceCollapsible>
      </Trace>
      <Button
        variant="outline"
        size="sm"
        disabled={startedAt !== undefined && !done}
        onClick={() => {
          setNow(Date.now())
          setStartedAt(Date.now())
        }}
      >
        {startedAt === undefined ? "Run checks" : "Run again"}
      </Button>
    </div>
  )
}
