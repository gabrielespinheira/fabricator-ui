import { Markdown } from "@/components/markdown"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
} from "@/styles/base-fabricator/ui/message"

const response = `Here's how to render markdown in a message:

1. Render assistant text through **Markdown**.
2. Keep user messages as plain text.
3. Use a \`ghost\` bubble so the response is unframed.
`

export function MessageMarkdownDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-8 py-12">
      <Message align="end">
        <MessageContent>
          <MessageBubble>
            <MessageBubbleContent>
              How do I render markdown in a message?
            </MessageBubbleContent>
          </MessageBubble>
        </MessageContent>
      </Message>
      <Message>
        <MessageContent>
          <MessageBubble variant="ghost">
            <MessageBubbleContent>
              <Markdown>{response}</Markdown>
            </MessageBubbleContent>
          </MessageBubble>
        </MessageContent>
      </Message>
    </div>
  )
}
