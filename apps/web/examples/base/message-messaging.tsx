"use client"

import { Emoji } from "@fabricator-ui/icons/emoji"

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

type Run = {
  id: string
  align: "start" | "end"
  time: string
  dateTime: string
  receipt?: string
  bubbles: string[]
  reaction?: { emoji: string; label: string }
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
    reaction: { emoji: "🎉", label: "Reactions: party popper" },
  },
]

export function MessageMessaging() {
  return (
    <div className="flex w-full max-w-md flex-col gap-(--density-4) py-12">
      {RUNS.map((run) => {
        const time = (
          <time dateTime={run.dateTime}>
            {run.time}
            {run.receipt && ` · ${run.receipt}`}
          </time>
        )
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
                        <Emoji emoji={run.reaction.emoji} />
                      </MessageReactions>
                    )}
                  </MessageBubble>
                ))}
              </MessageBubbleGroup>
              <MessageFooter
                reveal="hover"
                className={run.reaction ? "mt-(--density-12)" : undefined}
              >
                {time}
              </MessageFooter>
            </MessageContent>
          </Message>
        )
      })}
      <Marker role="status" className="mt-(--density-4)">
        <MarkerContent className="motion-shimmer">
          <span className="font-medium">Maya</span> is typing…
        </MarkerContent>
      </Marker>
    </div>
  )
}
