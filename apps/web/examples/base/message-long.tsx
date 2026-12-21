import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageText,
} from "@/styles/base-fabricator/ui/message"

// A pasted log: 40 lines that would fill the screen.
const LOG = [
  "The deploy failed again. Here's the full log:",
  "",
  ...Array.from({ length: 36 }, (_, index) => {
    const second = String(index + 4).padStart(2, "0")
    return index === 31
      ? `12:04:${second} error  build  Cannot find module "@acme/tax"`
      : `12:04:${second} info   build  step ${index + 1} of 36 done`
  }),
  "",
  "Any idea what changed?",
].join("\n")

export function MessageLong() {
  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-24) py-10">
      <Message align="end">
        <MessageContent>
          <MessageBubble>
            <MessageBubbleContent>
              <MessageText>{LOG}</MessageText>
            </MessageBubbleContent>
          </MessageBubble>
        </MessageContent>
      </Message>
      <Message align="end">
        <MessageContent>
          <MessageBubble>
            <MessageBubbleContent>
              <MessageText>
                {"Short messages never fold.\nThis one has two lines."}
              </MessageText>
            </MessageBubbleContent>
          </MessageBubble>
        </MessageContent>
      </Message>
    </div>
  )
}
