"use client"

import { toast } from "sonner"

import {
  MessageBubble,
  MessageBubbleContent,
  MessageBubbleGroup,
} from "@/styles/base-fabricator/ui/message"

export function MessageBubbleLinkButtonDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-32) py-12">
      <MessageBubble variant="muted">
        <MessageBubbleContent>How can I help you today?</MessageBubbleContent>
      </MessageBubble>
      <MessageBubbleGroup>
        <MessageBubble variant="tinted" align="end">
          <MessageBubbleContent
            render={
              <button onClick={() => toast("You clicked forgot password")} />
            }
          >
            I forgot my password
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble variant="tinted" align="end">
          <MessageBubbleContent
            render={
              <button
                onClick={() => toast("You clicked help with subscription")}
              />
            }
          >
            I need help with my subscription
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble variant="tinted" align="end">
          <MessageBubbleContent
            render={
              <button
                onClick={() =>
                  toast("You clicked something else. Talk to a human.")
                }
              />
            }
          >
            Something else. Talk to a human.
          </MessageBubbleContent>
        </MessageBubble>
      </MessageBubbleGroup>
    </div>
  )
}
