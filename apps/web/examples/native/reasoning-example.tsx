import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/registry/native/ui/reasoning"

const THINKING = `**Reading the composer**

The mention chip is drawn by the textarea, so a picked file has to go through \`addMention\` rather than a plain text insert.

**Planning the fix**

Keep the chip in the draft, send its \`id\` with the message parts, and let the reply cite it as a reference.`

function ReasoningExample() {
  const [run, setRun] = React.useState(0)
  const [length, setLength] = React.useState(0)
  const [startedAt, setStartedAt] = React.useState<number>()
  const [endedAt, setEndedAt] = React.useState<number>()

  React.useEffect(() => {
    setLength(0)
    setEndedAt(undefined)
    setStartedAt(Date.now())
    const timer = setInterval(() => {
      setLength((current) => {
        const next = Math.min(THINKING.length, current + 6)
        if (next === THINKING.length) {
          clearInterval(timer)
          setEndedAt(Date.now())
        }
        return next
      })
    }, 40)
    return () => clearInterval(timer)
  }, [run])

  const streaming = endedAt === undefined
  return (
    <ExampleWrapper>
      <Example title="Streaming">
        <View className="gap-4 self-stretch">
          <Reasoning
            key={run}
            streaming={streaming}
            startedAt={startedAt}
            endedAt={endedAt}
            visibility="summary"
          >
            <ReasoningTrigger />
            <ReasoningContent>{THINKING.slice(0, length)}</ReasoningContent>
          </Reasoning>
          <Button
            variant="outline"
            size="sm"
            disabled={streaming}
            className="self-start"
            onPress={() => setRun((value) => value + 1)}
          >
            Think again
          </Button>
        </View>
      </Example>
      <Example title="States">
        <View className="self-stretch">
          <Reasoning startedAt={0} endedAt={8200}>
            <ReasoningTrigger />
            <ReasoningContent>{THINKING}</ReasoningContent>
          </Reasoning>
          <Reasoning duration={134_000}>
            <ReasoningTrigger />
            <ReasoningContent>{THINKING}</ReasoningContent>
          </Reasoning>
          <Reasoning visibility="hidden" startedAt={0} endedAt={4000} />
          <Reasoning visibility="hidden" />
          <Reasoning status="cancelled" startedAt={0} endedAt={2100}>
            <ReasoningTrigger />
            <ReasoningContent>{THINKING.slice(0, 40)}</ReasoningContent>
          </Reasoning>
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { ReasoningExample }
