import { Emoji } from "@fabricator-ui/icons/emoji"

import { Markdown } from "@/components/markdown"
import {
  MessageBubble,
  MessageBubbleContent,
  MessageReactions,
} from "@/styles/base-fabricator/ui/message"

export function MessageBubbleVariantsDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-48) py-12">
      <MessageBubble>
        <MessageBubbleContent>
          The default bubble, for your own messages.
        </MessageBubbleContent>
      </MessageBubble>
      <MessageBubble variant="secondary" align="end">
        <MessageBubbleContent>
          This is the secondary variant.
        </MessageBubbleContent>
      </MessageBubble>
      <MessageBubble variant="muted">
        <MessageBubbleContent>
          This one is muted, the quietest fill.
        </MessageBubbleContent>
        <MessageReactions role="img" aria-label="Reaction: thumbs up">
          <Emoji emoji="👍" />
        </MessageReactions>
      </MessageBubble>
      <MessageBubble variant="tinted" align="end">
        <MessageBubbleContent>
          This one is tinted with a soft wash of the accent colour.
        </MessageBubbleContent>
      </MessageBubble>
      <MessageBubble variant="outline">
        <MessageBubbleContent>
          We can also use an outlined variant.
        </MessageBubbleContent>
      </MessageBubble>
      <MessageBubble variant="destructive" align="end">
        <MessageBubbleContent>
          Or a destructive variant with a reaction.
        </MessageBubbleContent>
        <MessageReactions role="img" aria-label="Reaction: fire">
          <Emoji emoji="🔥" />
        </MessageReactions>
      </MessageBubble>
      <MessageBubble variant="ghost">
        <MessageBubbleContent>
          <Markdown>{`Ghost bubbles work for assistant text, **markdown**, and other content that should not be framed.

This is perfect for assistant messages that should not have a frame and can take the full width of the container. You can also render \`code\` in it.

Ghost bubbles are full width and can take the full width of the container.
`}</Markdown>
        </MessageBubbleContent>
      </MessageBubble>
    </div>
  )
}
