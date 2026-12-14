"use client"

import * as React from "react"
import { HashIcon, RotateCwIcon } from "lucide-react"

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
  MessageHeader,
} from "@/styles/base-fabricator/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
  useMessageScrollerUnread,
} from "@/styles/base-fabricator/ui/message-scroller"

type ChannelMessage = { id: string; author: string; text: string }

const ME = "You"

const EARLIER: ChannelMessage[] = [
  { id: "m1", author: "Priya", text: "Checkout redesign is on staging." },
  {
    id: "m2",
    author: "Leo",
    text: "Nice. The address step finally fits on a phone without scrolling.",
  },
  {
    id: "m3",
    author: "Priya",
    text: "That was the goal. Card details moved under the order summary too.",
  },
  {
    id: "m4",
    author: ME,
    text: "I'll run it against the accessibility checklist this afternoon.",
  },
  {
    id: "m5",
    author: "Ana",
    text: "Copy is final apart from the error messages. Those land tomorrow.",
  },
  {
    id: "m6",
    author: "Leo",
    text: "Did anyone try it with a saved card? The radio group jumps when it loads.",
  },
  { id: "m7", author: "Priya", text: "Good catch, I can reproduce it." },
]

const INCOMING: ChannelMessage[] = [
  {
    id: "n1",
    author: "Priya",
    text: "The jump is the card logos loading late.",
  },
  {
    id: "n2",
    author: "Priya",
    text: "Reserving their size fixes it. Pushing now.",
  },
  {
    id: "n3",
    author: "Leo",
    text: "Confirmed on staging, the group stays put.",
  },
  {
    id: "n4",
    author: "Ana",
    text: "Error messages are in. Card declined now says what to try next.",
  },
  {
    id: "n5",
    author: "Leo",
    text: "Can we ship Thursday if the checklist passes?",
  },
  { id: "n6", author: "Priya", text: "Thursday works for me." },
]

const ARRIVAL_MS = 2600

function ChannelMessageRow({
  message,
  showsAuthor,
}: {
  message: ChannelMessage
  showsAuthor: boolean
}) {
  const isMine = message.author === ME
  return (
    <Message align={isMine ? "end" : "start"}>
      <MessageContent>
        {!isMine && showsAuthor && (
          <MessageHeader>{message.author}</MessageHeader>
        )}
        <MessageBubble variant={isMine ? "default" : "muted"}>
          <MessageBubbleContent>{message.text}</MessageBubbleContent>
        </MessageBubble>
      </MessageContent>
    </Message>
  )
}

function Channel({
  messages,
  onSend,
}: {
  messages: ChannelMessage[]
  onSend: (text: string) => void
}) {
  const { scrollToEnd } = useMessageScroller()
  // Only other people's messages count as new.
  const incomingIds = messages
    .filter((message) => message.author !== ME)
    .map((message) => message.id)
  const unreadCount = useMessageScrollerUnread(incomingIds)
  const firstToday = messages.find((message) => !EARLIER.includes(message))

  return (
    <>
      <CardContent className="min-h-0 flex-1 px-0">
        <MessageScroller>
          <MessageScrollerViewport aria-label="Messages in #checkout-redesign">
            <MessageScrollerContent className="gap-(--density-12) px-(--card-spacing) py-(--density-8)">
              <MessageScrollerItem>
                <Marker variant="separator">
                  <MarkerContent>Yesterday</MarkerContent>
                </Marker>
              </MessageScrollerItem>
              {messages.map((message, index) => {
                const startsDay = message === firstToday
                // A run from one person shows their name once, closer together.
                const continuesRun =
                  !startsDay && messages[index - 1]?.author === message.author
                return (
                  <React.Fragment key={message.id}>
                    {startsDay && (
                      <MessageScrollerItem>
                        <Marker variant="separator">
                          <MarkerContent>Today</MarkerContent>
                        </Marker>
                      </MessageScrollerItem>
                    )}
                    <MessageScrollerItem
                      messageId={message.id}
                      className={continuesRun ? "-mt-(--density-8)" : undefined}
                    >
                      <ChannelMessageRow
                        message={message}
                        showsAuthor={!continuesRun}
                      />
                    </MessageScrollerItem>
                  </React.Fragment>
                )
              })}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton unreadCount={unreadCount} />
        </MessageScroller>
      </CardContent>
      <CardFooter className="pt-0">
        <ChatInput
          className="w-full"
          onSubmit={(text) => {
            if (!text.trim()) return
            onSend(text.trim())
            // What you send is shown, wherever you had scrolled to.
            requestAnimationFrame(() => scrollToEnd({ behavior: "smooth" }))
          }}
        >
          <ChatInputTextarea
            aria-label="Message #checkout-redesign"
            placeholder="Message the channel"
          />
          <ChatInputFooter>
            <ChatInputActions>
              <ChatInputSubmit />
            </ChatInputActions>
          </ChatInputFooter>
        </ChatInput>
      </CardFooter>
    </>
  )
}

export function MessageScrollerUnread() {
  const [run, setRun] = React.useState(0)
  const [messages, setMessages] = React.useState(EARLIER)
  const [arrived, setArrived] = React.useState(0)

  React.useEffect(() => {
    if (arrived >= INCOMING.length) return
    const timer = window.setTimeout(() => {
      const next = INCOMING[arrived]
      if (next) setMessages((current) => [...current, next])
      setArrived(arrived + 1)
    }, ARRIVAL_MS)
    return () => window.clearTimeout(timer)
  }, [arrived, run])

  return (
    <div className="flex w-full flex-col items-center gap-(--density-16)">
      <Card className="h-[36rem] w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-(--density-4)">
            <HashIcon className="size-(--density-icon-16) text-muted-foreground" />
            checkout-redesign
          </CardTitle>
          <CardDescription>Priya, Leo, Ana and you</CardDescription>
          <CardAction>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Replay the conversation"
              onClick={() => {
                setMessages(EARLIER)
                setArrived(0)
                setRun(run + 1)
              }}
            >
              <RotateCwIcon />
            </Button>
          </CardAction>
        </CardHeader>
        <MessageScrollerProvider
          key={run}
          autoScroll
          defaultScrollPosition="end"
        >
          <Channel
            messages={messages}
            onSend={(text) =>
              setMessages((current) => [
                ...current,
                { id: `me-${current.length}`, author: ME, text },
              ])
            }
          />
        </MessageScrollerProvider>
      </Card>
      <p className="text-center text-(length:--type-caption-size) text-muted-foreground">
        Scroll up while messages arrive to see the count.
      </p>
    </div>
  )
}
