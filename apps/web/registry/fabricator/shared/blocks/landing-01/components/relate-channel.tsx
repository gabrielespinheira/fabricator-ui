"use client"

import * as React from "react"

import { relateIcons } from "@/registry/bases/__base__/blocks/landing-01/components/relate-icons"
import { HarborMark } from "@/registry/bases/__base__/blocks/landing-01/components/relate-logo"
import { RelateMessage } from "@/registry/bases/__base__/blocks/landing-01/components/relate-message"
import {
  RelateHeading,
  RelateSection,
} from "@/registry/bases/__base__/blocks/landing-01/components/relate-section"
import {
  type ChannelMessage,
  STORY_CHANNEL,
} from "@/registry/bases/__base__/blocks/landing-01/lib/relate-data"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardMedia,
  CardTitle,
} from "@/registry/bases/__base__/ui/card"
import {
  ChatInput,
  ChatInputActions,
  ChatInputSubmit,
  ChatInputTextarea,
} from "@/registry/bases/__base__/ui/chat-input"

const REPLY_MS = 1400
const REPLY =
  "Got it. I’ve pinned that to the Harbor & Pine record so support sees it too."

const POINTS = [
  {
    title: "A channel per customer",
    text: "Made with the account and archived with it. Nobody sets one up or forgets to.",
  },
  {
    title: "The record comes along",
    text: "Plan, open tickets and deal value sit at the top of the thread.",
  },
  {
    title: "Notes customers never see",
    text: "Talk about a live chat right beside it, with no risk of replying to the wrong person.",
  },
]

/** A team channel that takes a message, and answers the first one. */
export function RelateChannel() {
  const [messages, setMessages] = React.useState<ChannelMessage[]>(() =>
    STORY_CHANNEL.slice(1)
  )
  const [reactedIds, setReactedIds] = React.useState<string[]>([])
  const [draft, setDraft] = React.useState("")
  const listRef = React.useRef<HTMLOListElement>(null)
  const replyTimer = React.useRef(0)

  React.useEffect(() => () => window.clearTimeout(replyTimer.current), [])

  React.useEffect(() => {
    if (messages.length === STORY_CHANNEL.length - 1) return
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages])

  function send(text: string) {
    const isFirst = !messages.some(({ id }) => id === "reply")
    setMessages((current) => [
      ...current,
      { id: `sent-${current.length}`, from: "maya", time: "Now", text },
    ])
    if (!isFirst) return
    window.clearTimeout(replyTimer.current)
    replyTimer.current = window.setTimeout(() => {
      setMessages((current) => [
        ...current,
        { id: "reply", from: "daniel", time: "Now", text: REPLY },
      ])
    }, REPLY_MS)
  }

  return (
    <RelateSection id="messaging">
      <div className="grid gap-(--density-gap-40) lg:grid-cols-[7fr_5fr] lg:gap-20">
        <Card className="order-last h-[31rem] lg:order-first">
          <CardHeader>
            <CardMedia
              variant="icon"
              className="bg-[oklch(0.42_0.07_165)] text-white"
            >
              <HarborMark />
            </CardMedia>
            <CardTitle>harbor-and-pine</CardTitle>
            <CardDescription>Scale proposal, $8,640 a year</CardDescription>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col gap-(--density-12)">
            <ol
              ref={listRef}
              aria-label="Messages in harbor-and-pine"
              aria-live="polite"
              tabIndex={0}
              className="flex min-h-0 flex-1 scroll-fade flex-col gap-(--density-gap-20) overflow-y-auto rounded-(--radius-control) py-(--density-8) outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {messages.map((message) => (
                <RelateMessage
                  key={message.id}
                  message={message}
                  isReacted={reactedIds.includes(message.id)}
                  onReact={() =>
                    setReactedIds((ids) =>
                      ids.includes(message.id)
                        ? ids.filter((id) => id !== message.id)
                        : [...ids, message.id]
                    )
                  }
                />
              ))}
            </ol>
            <ChatInput value={draft} onValueChange={setDraft} onSubmit={send}>
              <ChatInputTextarea
                aria-label="Message harbor-and-pine"
                placeholder="Write as Maya…"
              />
              <ChatInputActions>
                <ChatInputSubmit />
              </ChatInputActions>
            </ChatInput>
          </CardContent>
        </Card>
        <div className="flex flex-col gap-(--density-gap-40) lg:py-6">
          <RelateHeading
            id="messaging"
            title="Your team talks where the customer is"
          >
            Channels, threads and reactions, already attached to the account
            they’re about.
          </RelateHeading>
          <ul className="flex flex-col gap-(--density-gap-24)">
            {POINTS.map(({ title, text }) => (
              <li
                key={title}
                className="flex gap-(--density-gap-12) [&>svg]:mt-0.5 [&>svg]:size-[18px] [&>svg]:shrink-0 [&>svg]:text-primary-mark"
              >
                {relateIcons.check}
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="text-pretty text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </RelateSection>
  )
}
