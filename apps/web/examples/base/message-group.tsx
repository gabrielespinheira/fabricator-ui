import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageGroup,
} from "@/styles/base-fabricator/ui/message"

export function MessageGroupDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-24) py-12">
      <MessageGroup>
        <Message>
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                I checked the registry addresses.
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message>
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                The component and example JSON now live under the UI registry.
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
      </MessageGroup>
      <MessageGroup>
        <Message align="end">
          <MessageContent>
            <MessageBubble>
              <MessageBubbleContent>Perfect, thank you.</MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message align="end">
          <MessageContent>
            <MessageBubble>
              <MessageBubbleContent>
                I&apos;ll update the docs links this afternoon.
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
      </MessageGroup>
    </div>
  )
}
