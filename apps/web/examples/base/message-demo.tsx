"use client"

import {
  PartyPopperEmoji,
  type EmojiComponent,
} from "@fabricator-ui/icons/emoji"
import { ReplyIcon, SmileIcon } from "lucide-react"

import { Marker, MarkerContent } from "@/styles/base-fabricator/ui/marker"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageBubbleGroup,
  MessageContent,
  MessageFooter,
  MessageReactions,
} from "@/styles/base-fabricator/ui/message"
import {
  MessageAction,
  MessageActionCopy,
  MessageActions,
} from "@/styles/base-fabricator/ui/message-actions"

type Run = {
  id: string
  align: "start" | "end"
  time: string
  dateTime: string
  receipt?: string
  bubbles: string[]
  reaction?: { Emoji: EmojiComponent; label: string }
}

const RUNS: Run[] = [
  {
    id: "maya-1",
    align: "start",
    time: "9:41 AM",
    dateTime: "2026-12-13T09:41",
    bubbles: [
      "Morning! Did the staging deploy go out?",
      "The preview link still shows last week's build.",
    ],
  },
  {
    id: "me-1",
    align: "end",
    time: "9:43 AM",
    dateTime: "2026-12-13T09:43",
    receipt: "Read",
    bubbles: [
      "It went out ten minutes ago.",
      "Try a hard refresh, the CDN holds the old bundle for a bit.",
    ],
  },
  {
    id: "maya-2",
    align: "start",
    time: "9:44 AM",
    dateTime: "2026-12-13T09:44",
    bubbles: ["There it is. The new checkout feels so much faster."],
    reaction: { Emoji: PartyPopperEmoji, label: "Reactions: party popper" },
  },
]

function RunActions({ text }: { text: string }) {
  return (
    <MessageActions>
      <MessageAction label="Reply" onClick={() => {}}>
        <ReplyIcon />
      </MessageAction>
      <MessageAction label="React" onClick={() => {}}>
        <SmileIcon />
      </MessageAction>
      <MessageActionCopy text={text} />
    </MessageActions>
  )
}

export function MessageDemo() {
  return (
    <div className="flex w-full max-w-md flex-col gap-(--density-4) py-12">
      {RUNS.map((run) => {
        const time = (
          <time dateTime={run.dateTime}>
            {run.time}
            {run.receipt && ` · ${run.receipt}`}
          </time>
        )
        const actions = <RunActions text={run.bubbles.join("\n")} />
        return (
          <Message key={run.id} align={run.align}>
            <MessageContent>
              <MessageBubbleGroup>
                {run.bubbles.map((text, index) => (
                  <MessageBubble
                    key={text}
                    variant={run.align === "end" ? "default" : "muted"}
                  >
                    <MessageBubbleContent>{text}</MessageBubbleContent>
                    {run.reaction && index === run.bubbles.length - 1 && (
                      <MessageReactions
                        role="img"
                        aria-label={run.reaction.label}
                      >
                        <run.reaction.Emoji />
                      </MessageReactions>
                    )}
                  </MessageBubble>
                ))}
              </MessageBubbleGroup>
              {/* The time sits on the bubble's outer edge, the actions inside it. */}
              <MessageFooter
                reveal="hover"
                className={run.reaction ? "mt-(--density-12)" : undefined}
              >
                {run.align === "end" ? actions : time}
                {run.align === "end" ? time : actions}
              </MessageFooter>
            </MessageContent>
          </Message>
        )
      })}
      <Marker role="status" className="mt-(--density-4)">
        <MarkerContent className="shimmer">
          <span className="font-medium">Maya</span> is typing…
        </MarkerContent>
      </Marker>
    </div>
  )
}
