import { Emoji } from "@fabricator-ui/icons/emoji"

import {
  MessageBubble,
  MessageBubbleContent,
  MessageBubbleGroup,
  MessageReactions,
} from "@/styles/base-fabricator/ui/message"

export function MessageBubbleGroupDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-32) py-12">
      <MessageBubble variant="muted">
        <MessageBubbleContent>
          Can you tell me what&apos;s the issue?
        </MessageBubbleContent>
      </MessageBubble>
      <MessageBubbleGroup>
        <MessageBubble align="end">
          <MessageBubbleContent>You tell me!</MessageBubbleContent>
        </MessageBubble>
        <MessageBubble align="end">
          <MessageBubbleContent>
            It worked yesterday. You broke it!
          </MessageBubbleContent>
        </MessageBubble>
        <MessageBubble align="end">
          <MessageBubbleContent>Find the bug and fix it.</MessageBubbleContent>
          <MessageReactions
            align="start"
            role="img"
            aria-label="Reactions: eyes"
          >
            <Emoji emoji="👀" />
          </MessageReactions>
        </MessageBubble>
      </MessageBubbleGroup>
      <MessageBubble variant="muted">
        <MessageBubbleContent>
          Want me to diff yesterday&apos;s you against today&apos;s you?
          It&apos;s a bit embarrassing.
        </MessageBubbleContent>
      </MessageBubble>
    </div>
  )
}
