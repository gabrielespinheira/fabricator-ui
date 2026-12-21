"use client"

import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageFooter,
} from "@/styles/base-fabricator/ui/message"

export function MessageTimeHover() {
  return (
    <div className="flex w-full max-w-md flex-col gap-(--density-16) py-12">
      <Message align="end">
        <MessageContent>
          <MessageBubble>
            <MessageBubbleContent>
              Why does the install fail on CI but not locally?
            </MessageBubbleContent>
          </MessageBubble>
          <MessageFooter reveal="hover">
            <time dateTime="2026-12-13T10:02">10:02 AM</time>
          </MessageFooter>
        </MessageContent>
      </Message>
      <Message>
        <MessageContent>
          <MessageBubble variant="muted">
            <MessageBubbleContent>
              CI installs with a frozen lockfile, and the lockfile still points
              at the old version.
            </MessageBubbleContent>
          </MessageBubble>
          <MessageFooter reveal="hover">
            <time dateTime="2026-12-13T10:03">10:03 AM</time>
          </MessageFooter>
        </MessageContent>
      </Message>
    </div>
  )
}
