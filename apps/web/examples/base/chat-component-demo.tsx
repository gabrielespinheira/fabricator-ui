"use client"

import * as React from "react"
import { SunIcon } from "lucide-react"

import {
  applyChainEvent,
  createChainRun,
  splitChainTurn,
  type ChainEvent,
  type ChainRun,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { defineChatComponent } from "@/styles/base-fabricator/lib/chat-component-model"
import {
  Artifact,
  ArtifactContent,
  ArtifactDescription,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactTitle,
} from "@/styles/base-fabricator/ui/artifact"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ChainOfThought,
  ChainOfThoughtSteps,
} from "@/styles/base-fabricator/ui/chain-of-thought"
import {
  ChatComponents,
  useChatComponentPinning,
  type ChatComponentPropsOf,
} from "@/styles/base-fabricator/ui/chat-component"

// One definition: the server exports it as a tool, and the chain draws its
// renderer for every state of the call. Here a weather card, pinned under
// the chain while the rail keeps its line.
const weather = defineChatComponent({
  name: "get_weather",
  title: "Weather",
  input: {
    type: "object",
    properties: { city: { type: "string" } },
    required: ["city"],
  },
  size: () => ({ aspectRatio: "5 / 2" }),
  text: ({ input, output }) =>
    output
      ? `Checked the weather in ${String(input.city)}`
      : `Checking the weather in ${String(input.city ?? "")}`,
})

type Weather = { temperature: number; summary: string }

function WeatherCard(props: ChatComponentPropsOf<typeof weather>) {
  const output = props.output as Weather | undefined
  return (
    <Artifact {...props} className="max-w-sm">
      <ArtifactHeader>
        <ArtifactIcon>
          <SunIcon />
        </ArtifactIcon>
        <ArtifactTitle>{String(props.input.city ?? "Weather")}</ArtifactTitle>
        <ArtifactDescription>{output?.summary}</ArtifactDescription>
      </ArtifactHeader>
      <ArtifactContent>
        {output ? (
          <div className="flex size-full items-center justify-center bg-linear-to-br from-sky-200 to-sky-400 text-4xl font-semibold text-sky-950 tabular-nums dark:from-sky-800 dark:to-sky-950 dark:text-sky-50">
            {output.temperature}°
          </div>
        ) : null}
      </ArtifactContent>
    </Artifact>
  )
}

const COMPONENTS = [weather.render(WeatherCard)]

const EVENTS: ChainEvent[] = [
  {
    type: "step-start",
    step: {
      id: "think",
      type: "reasoning",
      visibility: "summary",
      text: "They want today's weather in Lisbon.",
    },
  },
  { type: "step-end", id: "think" },
  {
    type: "step-start",
    step: {
      id: "call",
      type: "tool",
      name: "get_weather",
      kind: "custom",
      input: { city: "Lisbon" },
    },
  },
  {
    type: "step-update",
    id: "call",
    patch: { output: { temperature: 21, summary: "Sunny" } },
  },
  { type: "step-end", id: "call" },
  {
    type: "step-start",
    step: {
      id: "answer",
      type: "message",
      text: "It's 21° and sunny in Lisbon.",
    },
  },
  { type: "step-end", id: "answer" },
  { type: "run-end" },
]

export function ChatComponentDemo() {
  const [run, setRun] = React.useState<ChainRun>(() =>
    createChainRun({ status: "running", startedAt: Date.now() })
  )
  const [round, setRound] = React.useState(0)
  React.useEffect(() => {
    setRun(createChainRun({ status: "running", startedAt: Date.now() }))
    const timers = EVENTS.map((event, index) =>
      window.setTimeout(
        () => setRun((current) => applyChainEvent(current, event, Date.now())),
        700 * (index + 1)
      )
    )
    return () => timers.forEach(window.clearTimeout)
  }, [round])
  return (
    <ChatComponents components={COMPONENTS}>
      <ChainTurn run={run} />
      <Button
        variant="outline"
        size="sm"
        className="mt-4"
        onClick={() => setRound((value) => value + 1)}
      >
        Replay
      </Button>
    </ChatComponents>
  )
}

function ChainTurn({ run }: { run: ChainRun }) {
  // The steps whose components are `pinned`, as the chain decides them.
  const isPinned = useChatComponentPinning()
  const turn = React.useMemo(
    () => splitChainTurn(run, { isPinned }),
    [run, isPinned]
  )
  return (
    <div className="flex w-full max-w-xl flex-col gap-2">
      <ChainOfThought run={run} />
      <ChainOfThoughtSteps steps={turn.pinned} />
      {turn.answer ? <p>{turn.answer}</p> : null}
    </div>
  )
}
