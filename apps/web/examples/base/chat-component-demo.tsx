"use client"

import * as React from "react"
import {
  CloudRainIcon,
  CloudSunIcon,
  RotateCcwIcon,
  SunIcon,
} from "lucide-react"

import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
  createChainRun,
  splitChainTurn,
} from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { defineChatComponent } from "@/styles/base-fabricator/lib/chat-component-model"
import {
  Artifact,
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
  type ChatComponentPropsOf,
  ChatComponents,
  useChatComponentPinning,
} from "@/styles/base-fabricator/ui/chat-component"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
} from "@/styles/base-fabricator/ui/message"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

// One definition: the server exports it as a tool, and the chain draws its
// renderer for every state of the call. Here a forecast, pinned under the
// chain while the rail keeps its line.
const forecast = defineChatComponent({
  name: "get_forecast",
  title: "Forecast",
  input: {
    type: "object",
    properties: { city: { type: "string" } },
    required: ["city"],
  },
  text: ({ input, output }) => {
    const city = typeof input.city === "string" ? input.city : ""
    return output
      ? `Checked the forecast for ${city}`
      : `Checking the forecast for ${city}`
  },
})

type Sky = "sun" | "cloud-sun" | "rain"
type Forecast = {
  now: number
  summary: string
  days: { day: string; sky: Sky; high: number; low: number }[]
}

const SKY: Record<Sky, { icon: typeof SunIcon; label: string }> = {
  sun: { icon: SunIcon, label: "Sunny" },
  "cloud-sun": { icon: CloudSunIcon, label: "Some cloud" },
  rain: { icon: CloudRainIcon, label: "Rain" },
}

function ForecastCard(props: ChatComponentPropsOf<typeof forecast>) {
  const output = props.output as Forecast | undefined
  return (
    <Artifact {...props}>
      <ArtifactHeader>
        <ArtifactIcon>
          <CloudSunIcon />
        </ArtifactIcon>
        <ArtifactTitle>
          {typeof props.input.city === "string" ? props.input.city : "Forecast"}
        </ArtifactTitle>
        <ArtifactDescription>
          {output ? `${output.now}° · ${output.summary}` : null}
        </ArtifactDescription>
      </ArtifactHeader>
      {/* Four days in one row; each reserves its height, so nothing moves
          when the numbers arrive. */}
      <ul className="grid grid-cols-4 gap-(--density-6)">
        {(output?.days ?? PLACEHOLDER_DAYS).map((entry) => {
          const sky = SKY[entry.sky]
          return (
            <li
              key={entry.day}
              className="flex flex-col items-center gap-(--density-4) rounded-(--radius-control) bg-muted py-(--density-10) dark:bg-background"
            >
              <span className="text-(length:--type-xs-size) leading-(--type-xs-leading) text-muted-foreground">
                {entry.day}
              </span>
              <sky.icon
                role="img"
                aria-label={sky.label}
                className="size-(--density-icon-20) text-muted-foreground"
              />
              <span className="text-(length:--type-sm-size) leading-(--type-sm-leading) tabular-nums">
                {output ? (
                  <>
                    {entry.high}°
                    <span className="text-muted-foreground"> {entry.low}°</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">–</span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </Artifact>
  )
}

const PLACEHOLDER_DAYS: Forecast["days"] = [
  { day: "Today", sky: "sun", high: 0, low: 0 },
  { day: "Sat", sky: "sun", high: 0, low: 0 },
  { day: "Sun", sky: "cloud-sun", high: 0, low: 0 },
  { day: "Mon", sky: "rain", high: 0, low: 0 },
]

const COMPONENTS = [forecast.render(ForecastCard)]

const QUESTION = "Will it stay sunny in Lisbon this weekend?"

const EVENTS: ChainEvent[] = [
  {
    type: "step-start",
    step: {
      id: "think",
      type: "reasoning",
      visibility: "summary",
      text: "They want the weekend's weather in Lisbon.",
    },
  },
  { type: "step-end", id: "think" },
  {
    type: "step-start",
    step: {
      id: "call",
      type: "tool",
      name: "get_forecast",
      kind: "custom",
      input: { city: "Lisbon" },
    },
  },
  {
    type: "step-update",
    id: "call",
    patch: {
      output: {
        now: 21,
        summary: "Sunny",
        days: [
          { day: "Today", sky: "sun", high: 22, low: 15 },
          { day: "Sat", sky: "sun", high: 24, low: 16 },
          { day: "Sun", sky: "cloud-sun", high: 21, low: 15 },
          { day: "Mon", sky: "rain", high: 18, low: 13 },
        ],
      } satisfies Forecast,
    },
  },
  { type: "step-end", id: "call" },
  {
    type: "step-start",
    step: {
      id: "answer",
      type: "message",
      text: "Yes: Saturday is the warmest at **24°**, and Sunday stays dry with some cloud. Rain arrives on Monday, so plan anything outdoors for the weekend.",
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
      <div className="flex w-full max-w-xl flex-col gap-(--density-24) py-(--density-16)">
        <Message align="end">
          <MessageContent>
            <MessageBubble>
              <MessageBubbleContent>{QUESTION}</MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <ChainTurn run={run} />
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => setRound((value) => value + 1)}
        >
          <RotateCcwIcon />
          Replay
        </Button>
      </div>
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
    <Message>
      <MessageContent className="gap-(--density-12)">
        <ChainOfThought run={run} />
        <ChainOfThoughtSteps steps={turn.pinned} />
        {turn.answer ? (
          <MessageResponse streaming={run.status === "running"}>
            {turn.answer}
          </MessageResponse>
        ) : null}
      </MessageContent>
    </Message>
  )
}
