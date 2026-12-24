import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageText,
} from "@/styles/base-fabricator/ui/message"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

const response = `Render the reply with **Message Response**:

1. It draws Markdown, unframed, at the message's reading size.
2. The person's text stays plain, in \`MessageText\`.
3. Streaming, thinking and empty replies are handled for you.`

export function MessageMarkdownDemo() {
  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-24) py-10">
      <Message align="end">
        <MessageContent>
          <MessageBubble>
            <MessageBubbleContent>
              <MessageText>How do I render Markdown in a message?</MessageText>
            </MessageBubbleContent>
          </MessageBubble>
        </MessageContent>
      </Message>
      <Message>
        <MessageContent>
          <MessageResponse>{response}</MessageResponse>
        </MessageContent>
      </Message>
    </div>
  )
}
