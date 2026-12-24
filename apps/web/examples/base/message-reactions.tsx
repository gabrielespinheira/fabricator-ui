"use client"

import {
  ClappingHandsEmoji,
  EyesEmoji,
  FaceWithOpenMouthEmoji,
  PartyPopperEmoji,
  RocketEmoji,
  ThumbsUpEmoji,
} from "@fabricator-ui/icons/emoji"
import { toast } from "sonner"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  MessageBubble,
  MessageBubbleContent,
  MessageReactions,
} from "@/styles/base-fabricator/ui/message"

export function MessageReactionsDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-12 py-12">
      <MessageBubble variant="muted" align="end">
        <MessageBubbleContent>
          I don&apos;t need tests, I know my code works.
        </MessageBubbleContent>
        <MessageReactions
          align="start"
          role="img"
          aria-label="Reactions: thumbs up, surprised"
        >
          <ThumbsUpEmoji />
          <FaceWithOpenMouthEmoji />
        </MessageReactions>
      </MessageBubble>
      <MessageBubble variant="muted">
        <MessageBubbleContent>
          Bold. Fine I&apos;ll add some tests. I&apos;ll let you know when
          they&apos;re done.
        </MessageBubbleContent>
        <MessageReactions
          role="img"
          aria-label="Reactions: eyes, rocket, and 2 more"
        >
          <EyesEmoji />
          <RocketEmoji />
          <span>+2</span>
        </MessageReactions>
      </MessageBubble>
      <MessageBubble variant="default" align="end">
        <MessageBubbleContent>
          Tests passed on the first try. All 142 of them. Looking good!
        </MessageBubbleContent>
        <MessageReactions
          side="top"
          align="start"
          role="img"
          aria-label="Reactions: party popper, clapping hands"
        >
          <PartyPopperEmoji />
          <ClappingHandsEmoji />
        </MessageReactions>
      </MessageBubble>
      <MessageBubble variant="destructive">
        <MessageBubbleContent>
          Are you sure I can run this command?
        </MessageBubbleContent>
        <MessageReactions>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => toast.success("You clicked yes, running command...")}
          >
            Yes, run it
          </Button>
        </MessageReactions>
      </MessageBubble>
    </div>
  )
}
