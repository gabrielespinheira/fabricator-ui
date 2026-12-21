import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { SunIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
  createChainRun,
  splitChainTurn,
} from "@/registry/fabricator/shared/lib/chain-of-thought-model"
import { defineChatComponent } from "@/registry/fabricator/shared/lib/chat-component-model"
import {
  Artifact,
  ArtifactContent,
  ArtifactDescription,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactTitle,
} from "@/registry/native/ui/artifact"
import { Button } from "@/registry/native/ui/button"
import {
  ChainOfThought,
  ChainOfThoughtSteps,
} from "@/registry/native/ui/chain-of-thought"
import {
  type ChatComponentPropsOf,
  ChatComponents,
  useChatComponentPinning,
} from "@/registry/native/ui/chat-component"
import { MessageResponse } from "@/registry/native/ui/message-response"
import { Text } from "@/registry/native/ui/text"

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
    <Artifact {...props}>
      <ArtifactHeader>
        <ArtifactIcon>
          <SunIcon />
        </ArtifactIcon>
        <ArtifactTitle>{String(props.input.city ?? "Weather")}</ArtifactTitle>
        <ArtifactDescription>{output?.summary}</ArtifactDescription>
      </ArtifactHeader>
      <ArtifactContent>
        {output ? (
          <View className="size-full items-center justify-center bg-sky-300">
            <Text tabular className="text-4xl font-semibold text-sky-950">
              {output.temperature}°
            </Text>
          </View>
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

function ChatComponentExample() {
  const [run, setRun] = React.useState<ChainRun>(() =>
    createChainRun({ status: "running", startedAt: Date.now() })
  )
  const [round, setRound] = React.useState(0)
  React.useEffect(() => {
    setRun(createChainRun({ status: "running", startedAt: Date.now() }))
    const timers = EVENTS.map((event, index) =>
      setTimeout(
        () => setRun((current) => applyChainEvent(current, event, Date.now())),
        700 * (index + 1)
      )
    )
    return () => timers.forEach(clearTimeout)
  }, [round])
  return (
    <ExampleWrapper fit>
      <Example title="A pinned component">
        <ChatComponents components={COMPONENTS}>
          <View className="gap-3 self-stretch">
            <ChainTurn run={run} />
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onPress={() => setRound((value) => value + 1)}
            >
              Replay
            </Button>
          </View>
        </ChatComponents>
      </Example>
    </ExampleWrapper>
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
    <View className="gap-2 self-stretch">
      <ChainOfThought run={run} />
      <ChainOfThoughtSteps steps={turn.pinned} />
      {turn.answer ? <MessageResponse>{turn.answer}</MessageResponse> : null}
    </View>
  )
}

export { ChatComponentExample }
