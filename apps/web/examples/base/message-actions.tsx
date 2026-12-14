"use client"

import { PencilIcon } from "lucide-react"

import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageFooter,
} from "@/styles/base-fabricator/ui/message"
import {
  MessageAction,
  MessageActionCopy,
  MessageActionFeedback,
  MessageActionRetry,
  MessageActions,
} from "@/styles/base-fabricator/ui/message-actions"

const QUESTION = "Why does the install fail on CI but not locally?"
const REPLY =
  "The install failure is coming from the workspace package. CI installs with a frozen lockfile, and the lockfile still points at the old version."

export function MessageActionsDemo() {
  return (
    <div className="flex w-full max-w-md flex-col gap-(--density-16) py-12">
      <Message align="end">
        <MessageContent>
          <MessageBubble>
            <MessageBubbleContent>{QUESTION}</MessageBubbleContent>
          </MessageBubble>
          <MessageFooter reveal="hover">
            <MessageActions>
              <MessageAction label="Edit" onClick={() => {}}>
                <PencilIcon />
              </MessageAction>
              <MessageActionCopy text={QUESTION} />
            </MessageActions>
            <time dateTime="2026-12-13T10:02">10:02 AM</time>
          </MessageFooter>
        </MessageContent>
      </Message>
      <Message>
        <MessageContent>
          <MessageBubble variant="ghost">
            <MessageBubbleContent>{REPLY}</MessageBubbleContent>
          </MessageBubble>
          <MessageFooter reveal="hover">
            <MessageActions>
              <MessageActionCopy text={REPLY} />
              <MessageActionRetry onRetry={() => {}} />
              <MessageActionFeedback value={null} onValueChange={() => {}} />
            </MessageActions>
            <time dateTime="2026-12-13T10:02">10:02 AM</time>
          </MessageFooter>
        </MessageContent>
      </Message>
    </div>
  )
}
