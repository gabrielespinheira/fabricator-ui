import {
  MessageBubble,
  MessageBubbleContent,
} from "@/styles/base-fabricator/ui/message"

export function MessageBubbleAlignmentDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-32) py-12">
      <MessageBubble variant="muted">
        <MessageBubbleContent>
          This bubble is aligned to the start. This is the default alignment.
        </MessageBubbleContent>
      </MessageBubble>
      <MessageBubble align="end">
        <MessageBubbleContent>
          This bubble is aligned to the end. Use this for user messages.
        </MessageBubbleContent>
      </MessageBubble>
    </div>
  )
}
