import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { DatabaseIcon, RocketIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import type { AgentStatus } from "@/registry/fabricator/shared/lib/agent-status-model"
import { useIconSize } from "@/registry/native/ui/agent-status"
import { Button } from "@/registry/native/ui/button"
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
} from "@/registry/native/ui/trace"

const STEPS = [
  {
    running: "Installing dependencies",
    done: "Installed dependencies",
    description: "1,280 packages",
    ms: 1400,
  },
  {
    running: "Building the app",
    done: "Built the app",
    description: "412 modules",
    ms: 2200,
  },
  {
    running: "Running tests",
    done: "Ran tests",
    description: "212 passed",
    ms: 1800,
  },
  {
    running: "Uploading to the edge",
    done: "Uploaded to the edge",
    description: "18 regions",
    ms: 1200,
  },
]

function TraceExample() {
  const iconSize = useIconSize()
  const [run, setRun] = React.useState(0)
  const [startedAt, setStartedAt] = React.useState(() => Date.now())
  const [now, setNow] = React.useState(() => Date.now())

  React.useEffect(() => {
    const start = Date.now()
    setStartedAt(start)
    setNow(start)
    const timer = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(timer)
  }, [run])

  const elapsed = now - startedAt
  let offset = 300
  const steps = STEPS.map((step) => {
    const start = offset
    offset += step.ms
    const status: AgentStatus =
      elapsed < start ? "pending" : elapsed < offset ? "running" : "success"
    return {
      ...step,
      status,
      startedAt: elapsed >= start ? startedAt + start : undefined,
      endedAt: status === "success" ? startedAt + offset : undefined,
    }
  })
  const done = steps.every((step) => step.status === "success")

  return (
    <ExampleWrapper>
      <Example title="Deploy">
        <View className="gap-4 self-stretch">
          <Trace aria-label="Deploy">
            <TraceCollapsible
              key={run}
              status={done ? "success" : "running"}
              defaultOpen
            >
              <TraceCollapsibleTrigger>
                <TraceIcon>
                  <RocketIcon size={iconSize} />
                </TraceIcon>
                <TraceTitle>
                  {done ? "Deployed to production" : "Deploying to production"}
                </TraceTitle>
                <TraceDuration
                  startedAt={startedAt + 300}
                  endedAt={done ? startedAt + offset : undefined}
                />
              </TraceCollapsibleTrigger>
              <TraceCollapsibleContent>
                {steps.map((step) => (
                  <TraceLine key={step.running} status={step.status}>
                    <TraceIcon />
                    <TraceTitle>
                      {step.status === "success" ? step.done : step.running}
                    </TraceTitle>
                    {step.status === "success" ? (
                      <TraceDescription>{step.description}</TraceDescription>
                    ) : null}
                    <TraceDuration
                      startedAt={step.startedAt}
                      endedAt={step.endedAt}
                    />
                  </TraceLine>
                ))}
              </TraceCollapsibleContent>
            </TraceCollapsible>
          </Trace>
          <Button
            variant="outline"
            size="sm"
            disabled={!done}
            className="self-start"
            onPress={() => setRun((value) => value + 1)}
          >
            Deploy again
          </Button>
        </View>
      </Example>
      <Example title="States">
        <Trace aria-label="Migration" className="self-stretch">
          {(
            [
              ["pending", "Waiting to back up the database", undefined],
              ["running", "Migrating 2 tables", "orders, invoices"],
              ["success", "Backed up the database", "2.4 GB"],
              ["warning", "Rebuilt indexes", "1 index was slow"],
              ["error", "Seeding failed", "Duplicate key in plans"],
              ["cancelled", "Vacuum", "Stopped"],
              ["skipped", "Warm the cache", "Skipped on staging"],
            ] as const
          ).map(([status, title, description]) => (
            <TraceLine key={status} status={status}>
              <TraceIcon>
                <DatabaseIcon size={iconSize} />
              </TraceIcon>
              <TraceTitle>{title}</TraceTitle>
              {description ? (
                <TraceDescription>{description}</TraceDescription>
              ) : null}
            </TraceLine>
          ))}
        </Trace>
      </Example>
    </ExampleWrapper>
  )
}

export { TraceExample }
