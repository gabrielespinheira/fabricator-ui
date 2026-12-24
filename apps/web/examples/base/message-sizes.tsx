import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  type MessageSize,
  MessageText,
} from "@/styles/base-fabricator/ui/message"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

const SIZES: { size: MessageSize; label: string }[] = [
  { size: "sm", label: "sm · side panels" },
  { size: "default", label: "default · chat" },
  { size: "lg", label: "lg · reading mode" },
]

export function MessageSizes() {
  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-32) py-10">
      {SIZES.map(({ size, label }) => (
        <section key={size} className="flex flex-col gap-(--density-12)">
          <p className="type-xs font-medium text-muted-foreground">{label}</p>
          <Message size={size} align="end">
            <MessageContent>
              <MessageBubble>
                <MessageBubbleContent>
                  <MessageText>Why did the build slow down?</MessageText>
                </MessageBubbleContent>
              </MessageBubble>
            </MessageContent>
          </Message>
          <Message size={size}>
            <MessageContent>
              <MessageResponse>
                {
                  "The lockfile pulled a new **TypeScript**, and `tsc` now checks the tests too."
                }
              </MessageResponse>
            </MessageContent>
          </Message>
        </section>
      ))}
    </div>
  )
}
