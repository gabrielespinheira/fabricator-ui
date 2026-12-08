import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Markdown } from "@/registry/native/ui/markdown"
import {
  MessageActionCopy,
  MessageActionFeedback,
  MessageActionRetry,
  MessageActions,
  MessageBranch,
  MessageFeedbackReasons,
  MessageStopped,
  type MessageFeedback,
} from "@/registry/native/ui/message-actions"

const replies = [
  "Put **Allow once** first, as the one primary action. *Always allow* goes second with its scope, and Deny stays quiet at the end.",
  "Lead with **Allow once**. In a narrow chat, stack the three buttons full width so none of them truncates, and keep Deny last.",
  "Keep **Allow once** as the primary action and move *Always allow* into a split button, so the card stays one row wide.",
]

const partial = "Keep the card the full width of the reply and stack its"

function MessageActionsDemo() {
  const [count, setCount] = React.useState(2)
  const [index, setIndex] = React.useState(1)
  const [ratings, setRatings] = React.useState<(MessageFeedback | null)[]>(() =>
    replies.map(() => null)
  )
  const reply = replies[index]
  const rating = ratings[index]

  return (
    <View className="gap-2 self-stretch">
      <Markdown size="sm">{reply}</Markdown>
      <MessageActions>
        <MessageBranch index={index} count={count} onIndexChange={setIndex} />
        <MessageActionCopy text={reply} />
        <MessageActionRetry
          disabled={count === replies.length}
          onRetry={() => {
            setCount(count + 1)
            setIndex(count)
          }}
        />
        <MessageActionFeedback
          value={rating}
          onValueChange={(value) =>
            setRatings((current) =>
              current.map((item, place) => (place === index ? value : item))
            )
          }
        />
      </MessageActions>
      {rating === "bad" && (
        <MessageFeedbackReasons key={index} onSelect={() => {}} />
      )}
    </View>
  )
}

function MessageActionsExample() {
  return (
    <ExampleWrapper>
      <Example title="Default">
        <MessageActionsDemo />
      </Example>
      <Example title="Stopped">
        <View className="gap-2 self-stretch">
          <Markdown size="sm">{partial}</Markdown>
          <MessageStopped onContinue={() => {}} />
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { MessageActionsExample }
