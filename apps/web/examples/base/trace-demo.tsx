"use client"

import * as React from "react"
import { CloudIcon } from "lucide-react"

import type { AgentStatus } from "@/styles/base-fabricator/lib/agent-status-model"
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

type Step = {
  id: string
  running: string
  done: string
  description?: string
  ms: number
}

const STEPS: Step[] = [
  {
    id: "install",
    running: "Installing dependencies",
    done: "Installed dependencies",
    description: "1,280 packages",
    ms: 1400,
  },
  {
    id: "build",
    running: "Building the app",
    done: "Built the app",
    description: "412 modules",
    ms: 2200,
  },
  {
    id: "test",
    running: "Running tests",
    done: "Ran tests",
    description: "212 passed",
    ms: 1800,
  },
  {
    id: "upload",
    running: "Uploading to the edge",
    done: "Uploaded to the edge",
    description: "18 regions",
    ms: 1200,
  },
]

type Timing = { startedAt?: number; endedAt?: number }

export function TraceDemo() {
  const [timings, setTimings] = React.useState<Timing[]>(() =>
    STEPS.map(() => ({}))
  )
  const [run, setRun] = React.useState(0)

  React.useEffect(() => {
    let cancelled = false
    const timers: ReturnType<typeof setTimeout>[] = []
    let at = 300
    setTimings(STEPS.map(() => ({})))
    STEPS.forEach((step, index) => {
      timers.push(
        setTimeout(() => {
          if (cancelled) return
          setTimings((current) =>
            current.map((timing, i) =>
              i === index ? { startedAt: Date.now() } : timing
            )
          )
        }, at)
      )
      at += step.ms
      timers.push(
        setTimeout(() => {
          if (cancelled) return
          setTimings((current) =>
            current.map((timing, i) =>
              i === index ? { ...timing, endedAt: Date.now() } : timing
            )
          )
        }, at)
      )
    })
    return () => {
      cancelled = true
      timers.forEach(clearTimeout)
    }
  }, [run])

  const statusOf = (timing: Timing): AgentStatus =>
    timing.endedAt !== undefined
      ? "success"
      : timing.startedAt !== undefined
        ? "running"
        : "pending"
  const statuses = timings.map(statusOf)
  const done = statuses.every((status) => status === "success")
  const startedAt = timings[0]?.startedAt
  const endedAt = done ? timings.at(-1)?.endedAt : undefined
  const overall: AgentStatus = done
    ? "success"
    : startedAt === undefined
      ? "pending"
      : "running"

  return (
    <div className="flex w-full max-w-md flex-col items-start gap-(--density-gap-16)">
      <Trace aria-label="Deploy" className="w-full">
        <TraceCollapsible status={overall} defaultOpen>
          <TraceCollapsibleTrigger>
            <TraceIcon>
              <CloudIcon />
            </TraceIcon>
            <TraceTitle>
              {done ? "Deployed to production" : "Deploying to production"}
            </TraceTitle>
            <TraceDuration startedAt={startedAt} endedAt={endedAt} />
          </TraceCollapsibleTrigger>
          <TraceCollapsibleContent>
            {STEPS.map((step, index) => {
              const status = statuses[index]
              return (
                <TraceLine key={step.id} status={status}>
                  <TraceIcon />
                  <TraceTitle>
                    {status === "success" ? step.done : step.running}
                  </TraceTitle>
                  {status === "success" && step.description ? (
                    <TraceDescription>{step.description}</TraceDescription>
                  ) : null}
                  <TraceDuration
                    startedAt={timings[index]?.startedAt}
                    endedAt={timings[index]?.endedAt}
                  />
                </TraceLine>
              )
            })}
          </TraceCollapsibleContent>
        </TraceCollapsible>
      </Trace>
      <Button
        variant="outline"
        size="sm"
        disabled={!done}
        onClick={() => setRun((value) => value + 1)}
      >
        Deploy again
      </Button>
    </div>
  )
}
