"use client"

import {
  type AiSdkMessage,
  fromAiSdkMessage,
} from "@/styles/base-fabricator/lib/chain-of-thought-ai-sdk"
import { splitChainTurn } from "@/styles/base-fabricator/lib/chain-of-thought-model"
import { ChainOfThought } from "@/styles/base-fabricator/ui/chain-of-thought"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

// An assistant message as useChat holds it once the turn has finished.
const MESSAGE: AiSdkMessage = {
  id: "m1",
  role: "assistant",
  parts: [
    { type: "step-start" },
    {
      type: "reasoning",
      text: "**Finding the weather tool**\n\nThe person asked about tomorrow, so I need the forecast, not current conditions.",
      state: "done",
    },
    {
      type: "tool-getForecast",
      toolCallId: "call_1",
      state: "output-available",
      input: { city: "Lisbon", days: 1 },
      output: { high: 21, low: 14, sky: "clear" },
    },
    {
      type: "source-url",
      sourceId: "s1",
      url: "https://www.ipma.pt/en/",
      title: "IPMA forecast",
    },
    {
      type: "text",
      text: "Tomorrow in Lisbon: clear, 14 to 21 °C.",
      state: "done",
    },
  ],
}

export function ChainOfThoughtAiSdk() {
  const run = fromAiSdkMessage(MESSAGE, {
    status: "ready",
    kinds: { getForecast: "request" },
  })
  const { answer } = splitChainTurn(run)
  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-12)">
      <ChainOfThought run={run} defaultOpen />
      <MessageResponse>{answer}</MessageResponse>
    </div>
  )
}
