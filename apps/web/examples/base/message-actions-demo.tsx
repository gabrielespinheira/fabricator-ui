"use client"

import * as React from "react"

import { Markdown } from "@/styles/base-fabricator/ui/markdown"
import { Message, MessageContent } from "@/styles/base-fabricator/ui/message"
import {
  MessageActionCopy,
  MessageActionFeedback,
  MessageActionRetry,
  MessageActions,
  MessageBranch,
  type MessageFeedback,
  MessageFeedbackReasons,
} from "@/styles/base-fabricator/ui/message-actions"

const REPLIES = [
  "Put **Allow once** first, as the one primary action. *Always allow* goes second with its scope, and Deny stays quiet at the end.",
  "Lead with **Allow once**. In a narrow chat, stack the three buttons full width so none of them truncates, and keep Deny last.",
  "Keep **Allow once** as the primary action and move *Always allow* into a split button, so the card stays one row wide.",
]

export function MessageActionsDemo() {
  const [count, setCount] = React.useState(2)
  const [index, setIndex] = React.useState(1)
  const [ratings, setRatings] = React.useState<(MessageFeedback | null)[]>(() =>
    REPLIES.map(() => null)
  )
  const reply = REPLIES[index]
  const rating = ratings[index]

  return (
    <div className="flex w-full max-w-md flex-col py-6">
      <Message>
        <MessageContent className="gap-(--density-gap-8)">
          <Markdown size="sm">{reply}</Markdown>
          <MessageActions>
            <MessageBranch
              index={index}
              count={count}
              onIndexChange={setIndex}
            />
            <MessageActionCopy text={reply} />
            <MessageActionRetry
              disabled={count === REPLIES.length}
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
        </MessageContent>
      </Message>
    </div>
  )
}
