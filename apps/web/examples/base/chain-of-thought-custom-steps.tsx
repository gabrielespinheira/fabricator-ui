"use client"

import { CloudIcon } from "lucide-react"

import {
  type ChainRun,
  createChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
  ChainOfThoughtMessage,
} from "@/styles/base-fabricator/ui/chain-of-thought"
import { ToolCall } from "@/styles/base-fabricator/ui/tool-call"
import {
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/styles/base-fabricator/ui/trace"

const RUN: ChainRun = createChainRun({
  status: "success",
  startedAt: 0,
  endedAt: 38_000,
  steps: [
    {
      id: "build",
      type: "tool",
      name: "Bash",
      kind: "terminal",
      status: "success",
      input: { command: "bun run build" },
      startedAt: 0,
      endedAt: 21_000,
    },
    // An app's own step: `data` steps render through `renderStep`.
    {
      id: "deploy",
      type: "data",
      name: "deploy",
      status: "success",
      data: { url: "https://preview-412.example.app", region: "fra1" },
    },
  ],
})

export function ChainOfThoughtCustomSteps() {
  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-24)">
      <ChainOfThought
        run={RUN}
        defaultOpen
        renderStep={(step, render) => {
          if (step.type !== "data" || step.name !== "deploy")
            return render(step)
          const { url, region } = step.data as { url: string; region: string }
          return (
            <TraceLine
              status="success"
              render={<a href={url} target="_blank" rel="noreferrer" />}
            >
              <TraceIcon>
                <CloudIcon />
              </TraceIcon>
              <TraceTitle>Deployed a preview</TraceTitle>
              <Badge variant="secondary">{region}</Badge>
            </TraceLine>
          )
        }}
      />
      {/* No run: the chain reads its own status and times. */}
      <ChainOfThought
        status="success"
        startedAt={0}
        endedAt={14_000}
        defaultOpen
      >
        <ChainOfThoughtHeader description="checked 2 services" />
        <ChainOfThoughtContent>
          <ToolCall
            kind="request"
            status="success"
            title="Checked the API health"
          />
          <ChainOfThoughtMessage>
            The queue is draining at the usual rate.
          </ChainOfThoughtMessage>
          <ToolCall kind="request" status="success" title="Checked the queue" />
        </ChainOfThoughtContent>
      </ChainOfThought>
    </div>
  )
}
