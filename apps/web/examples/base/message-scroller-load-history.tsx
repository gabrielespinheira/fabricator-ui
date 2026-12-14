"use client"

import * as React from "react"
import { RotateCwIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import {
  ChatInput,
  ChatInputActions,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
} from "@/styles/base-fabricator/ui/chat-input"
import { Marker, MarkerContent } from "@/styles/base-fabricator/ui/marker"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
} from "@/styles/base-fabricator/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerHistory,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/styles/base-fabricator/ui/message-scroller"

type SupportMessage = {
  id: string
  day: string
  from: "customer" | "agent"
  text: string
}

// A support thread over four days, oldest first.
const THREAD: [day: string, from: SupportMessage["from"], text: string][] = [
  [
    "Monday, December 7",
    "customer",
    "Hi, our invoices stopped syncing to the accounting app on Friday.",
  ],
  [
    "Monday, December 7",
    "agent",
    "Thanks for flagging it. Which workspace is affected?",
  ],
  [
    "Monday, December 7",
    "customer",
    "Northwind Studio. It's the only one connected.",
  ],
  [
    "Monday, December 7",
    "agent",
    "I can see the connection failing since Friday at 18:20. Did anyone change the accounting app's password?",
  ],
  [
    "Monday, December 7",
    "customer",
    "Our finance lead rotated credentials on Friday afternoon.",
  ],
  [
    "Monday, December 7",
    "agent",
    "That explains it. Reconnecting from Settings, then Integrations, will refresh the token.",
  ],
  [
    "Tuesday, December 8",
    "customer",
    "Reconnected this morning. New invoices sync, but last week's are still missing.",
  ],
  [
    "Tuesday, December 8",
    "agent",
    "Invoices created while the connection was down aren't retried on their own. I can queue a backfill for you.",
  ],
  [
    "Tuesday, December 8",
    "customer",
    "Yes please. Is there a risk of duplicates?",
  ],
  [
    "Tuesday, December 8",
    "agent",
    "No, the backfill skips anything the accounting app already has, matched by invoice number.",
  ],
  ["Tuesday, December 8", "customer", "Great, go ahead."],
  [
    "Tuesday, December 8",
    "agent",
    "Queued. It runs overnight and I'll check the result in the morning.",
  ],
  [
    "Wednesday, December 9",
    "agent",
    "The backfill finished: 41 invoices synced, 2 skipped as already present.",
  ],
  [
    "Wednesday, December 9",
    "customer",
    "Two of the synced ones show the wrong tax rate.",
  ],
  [
    "Wednesday, December 9",
    "agent",
    "Those two use the reduced rate, which isn't mapped in your connection yet. Want me to walk you through the mapping?",
  ],
  ["Wednesday, December 9", "customer", "Sure."],
  [
    "Wednesday, December 9",
    "agent",
    "In Integrations, open the accounting app, then Tax rates. Map Reduced (6%) to the matching rate there and save.",
  ],
  [
    "Wednesday, December 9",
    "customer",
    "Done. Do I need to fix the two invoices by hand?",
  ],
  [
    "Wednesday, December 9",
    "agent",
    "No, resyncing them picks up the new mapping. I've resynced both.",
  ],
  [
    "Thursday, December 10",
    "customer",
    "Both look right now. Can we make sure we hear about a broken connection sooner next time?",
  ],
  [
    "Thursday, December 10",
    "agent",
    "Yes. Settings, then Notifications, has an Integration failures alert. It emails the workspace owners within the hour.",
  ],
  ["Thursday, December 10", "customer", "Turned on. Thanks for the help!"],
  [
    "Thursday, December 10",
    "agent",
    "Glad it's sorted. I'll close this ticket, and replying here reopens it.",
  ],
]

const MESSAGES: SupportMessage[] = THREAD.map(([day, from, text], index) => ({
  id: `ticket-${index}`,
  day,
  from,
  text,
}))

const PAGE_SIZE = 6
const LATENCY_MS = 900

export function MessageScrollerLoadHistory() {
  const [run, setRun] = React.useState(0)
  const [shownCount, setShownCount] = React.useState(PAGE_SIZE)
  const [isLoading, setIsLoading] = React.useState(false)
  const shown = MESSAGES.slice(-shownCount)
  const hasMore = shownCount < MESSAGES.length

  React.useEffect(() => {
    if (!isLoading) return
    const timer = window.setTimeout(() => {
      setShownCount((count) => Math.min(count + PAGE_SIZE, MESSAGES.length))
      setIsLoading(false)
    }, LATENCY_MS)
    return () => window.clearTimeout(timer)
  }, [isLoading])

  return (
    <div className="flex w-full flex-col items-center gap-(--density-16)">
      <Card className="h-[36rem] w-full max-w-md">
        <CardHeader>
          <CardTitle>Invoices not syncing</CardTitle>
          <CardDescription>Ticket 4821 · Northwind Studio</CardDescription>
          <CardAction>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Reload the ticket"
              onClick={() => {
                setShownCount(PAGE_SIZE)
                setIsLoading(false)
                setRun(run + 1)
              }}
            >
              <RotateCwIcon />
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 px-0">
          <MessageScrollerProvider key={run} defaultScrollPosition="end">
            <MessageScroller>
              <MessageScrollerViewport aria-label="Ticket conversation">
                <MessageScrollerHistory
                  hasMore={hasMore}
                  loading={isLoading}
                  onLoad={() => setIsLoading(true)}
                >
                  <Marker className="justify-center">
                    <MarkerContent>Ticket opened by Dana Reyes</MarkerContent>
                  </Marker>
                </MessageScrollerHistory>
                <MessageScrollerContent className="gap-(--density-12) px-(--card-spacing) py-(--density-8)">
                  {shown.flatMap((message, index) => [
                    // Keyed by day, so a separator moves up with its day as
                    // older messages load instead of being replaced.
                    message.day !== shown[index - 1]?.day && (
                      <MessageScrollerItem key={message.day}>
                        <Marker variant="separator">
                          <MarkerContent>{message.day}</MarkerContent>
                        </Marker>
                      </MessageScrollerItem>
                    ),
                    <MessageScrollerItem
                      key={message.id}
                      messageId={message.id}
                    >
                      <Message
                        align={message.from === "agent" ? "end" : "start"}
                      >
                        <MessageContent>
                          <MessageBubble
                            variant={
                              message.from === "agent" ? "default" : "muted"
                            }
                          >
                            <MessageBubbleContent>
                              {message.text}
                            </MessageBubbleContent>
                          </MessageBubble>
                        </MessageContent>
                      </Message>
                    </MessageScrollerItem>,
                  ])}
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton />
            </MessageScroller>
          </MessageScrollerProvider>
        </CardContent>
        <CardFooter className="pt-0">
          <ChatInput className="w-full">
            <ChatInputTextarea
              aria-label="Reply to Dana"
              placeholder="Reply to Dana"
            />
            <ChatInputFooter>
              <ChatInputActions>
                <ChatInputSubmit />
              </ChatInputActions>
            </ChatInputFooter>
          </ChatInput>
        </CardFooter>
      </Card>
      <p className="text-center text-(length:--type-caption-size) text-muted-foreground">
        Scroll up: older messages load above without moving the view.
      </p>
    </div>
  )
}
