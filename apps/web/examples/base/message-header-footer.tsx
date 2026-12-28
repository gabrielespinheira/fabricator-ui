import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from "@/styles/base-fabricator/ui/message"

export function MessageHeaderFooterDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-32) py-12">
      <Message>
        <MessageContent>
          <MessageHeader>Olivia</MessageHeader>
          <MessageBubble variant="muted">
            <MessageBubbleContent>
              I already checked the logs.
            </MessageBubbleContent>
          </MessageBubble>
        </MessageContent>
      </Message>
      <Message align="end">
        <MessageContent>
          <MessageBubble>
            <MessageBubbleContent>
              Send the report to the team. Ping @gabrielespinheira if you need
              help.
            </MessageBubbleContent>
          </MessageBubble>
          <MessageFooter>
            <div>
              Read <span className="font-normal">Yesterday</span>
            </div>
          </MessageFooter>
        </MessageContent>
      </Message>
    </div>
  )
}
