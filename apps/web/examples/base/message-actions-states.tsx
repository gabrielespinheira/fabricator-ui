"use client"

import { CircleXIcon } from "@fabricator-ui/icons"

import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/styles/base-fabricator/ui/alert"
import { Button } from "@/styles/base-fabricator/ui/button"
import { Markdown } from "@/styles/base-fabricator/ui/markdown"
import { Message, MessageContent } from "@/styles/base-fabricator/ui/message"
import {
  MessageActionCopy,
  MessageActionFeedback,
  MessageActionRetry,
  MessageActions,
  MessageStopped,
} from "@/styles/base-fabricator/ui/message-actions"

const PARTIAL = "Keep the card the full width of the reply and stack its"

export function MessageActionsStates() {
  return (
    <div className="flex w-full max-w-md flex-col gap-(--density-gap-40) py-6">
      <Message>
        <MessageContent className="gap-(--density-gap-8)">
          <Markdown size="sm">{PARTIAL}</Markdown>
          <MessageStopped onContinue={() => {}} />
        </MessageContent>
      </Message>
      <Message>
        <MessageContent className="gap-(--density-gap-12)">
          <Markdown size="sm">{PARTIAL}</Markdown>
          <Alert variant="destructive">
            <CircleXIcon />
            <AlertTitle>The response was interrupted</AlertTitle>
            <AlertDescription>
              Lost connection to the model after 214 tokens.
            </AlertDescription>
            <AlertAction>
              <Button size="xs" variant="outline">
                Retry
              </Button>
            </AlertAction>
          </Alert>
        </MessageContent>
      </Message>
      <Message>
        <MessageContent className="gap-(--density-gap-8)">
          <Markdown size="sm">
            An earlier reply keeps its actions out of sight until you point at
            it or tab into it.
          </Markdown>
          <MessageActions reveal="hover">
            <MessageActionCopy text="An earlier reply" />
            <MessageActionRetry onRetry={() => {}} />
            <MessageActionFeedback value={null} onValueChange={() => {}} />
          </MessageActions>
        </MessageContent>
      </Message>
    </div>
  )
}
