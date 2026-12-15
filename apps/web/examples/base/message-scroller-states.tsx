"use client"

import * as React from "react"
import { SparklesIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Card,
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
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/styles/base-fabricator/ui/empty"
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
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/styles/base-fabricator/ui/message-scroller"
import { Skeleton } from "@/styles/base-fabricator/ui/skeleton"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

type State = "loading" | "empty" | "conversation"
type ChatMessage = { id: string; role: "user" | "assistant"; text: string }

const SUGGESTIONS = [
  "Summarize this week's support tickets",
  "Draft a reply to the latest review",
  "Which plan do most new teams pick?",
]

const ANSWER =
  "Here's where I'd start. I'll pull the numbers from the last seven days and group them by theme, then point out anything that changed since last week."

// Bubble widths for the placeholder rows, alternating sides like a thread.
const SKELETON_ROWS = [
  { align: "end", width: "w-3/5" },
  { align: "start", width: "w-4/5" },
  { align: "start", width: "w-2/3" },
  { align: "end", width: "w-1/2" },
  { align: "start", width: "w-3/4" },
] as const

function LoadingTranscript() {
  return (
    <MessageScrollerContent
      aria-busy
      className="px-(--card-spacing) py-(--density-8)"
    >
      <span role="status" className="sr-only">
        Loading messages
      </span>
      {SKELETON_ROWS.map((row, index) => (
        <MessageScrollerItem key={index} aria-hidden>
          <Message align={row.align}>
            <MessageContent className={row.width}>
              <Skeleton className="h-(--density-40) w-full rounded-(--radius-surface)" />
              {row.align === "start" && (
                <Skeleton className="h-(--density-12) w-1/3 rounded-full" />
              )}
            </MessageContent>
          </Message>
        </MessageScrollerItem>
      ))}
    </MessageScrollerContent>
  )
}

function EmptyTranscript({ onPick }: { onPick: (text: string) => void }) {
  return (
    <Empty className="h-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SparklesIcon />
        </EmptyMedia>
        <EmptyTitle>Ask about your workspace</EmptyTitle>
        <EmptyDescription>
          Questions about tickets, reviews and plans get answers from your own
          data.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="gap-(--density-8)">
        {SUGGESTIONS.map((suggestion) => (
          <Button
            key={suggestion}
            variant="outline"
            size="sm"
            onClick={() => onPick(suggestion)}
          >
            {suggestion}
          </Button>
        ))}
      </EmptyContent>
    </Empty>
  )
}

export function MessageScrollerStates() {
  const [state, setState] = React.useState<State>("empty")
  const [messages, setMessages] = React.useState<ChatMessage[]>([])

  const ask = (text: string) => {
    setMessages([
      { id: "question", role: "user", text },
      { id: "answer", role: "assistant", text: ANSWER },
    ])
    setState("conversation")
  }

  return (
    <div className="flex w-full flex-col items-center gap-(--density-16)">
      <ToggleGroup
        aria-label="Conversation state"
        variant="outline"
        size="sm"
        value={[state]}
        onValueChange={(value) => {
          const next = value.find((entry) => entry !== state)
          if (next === "loading" || next === "empty") setState(next)
          if (next === "conversation") ask(SUGGESTIONS[0] ?? "")
        }}
      >
        <ToggleGroupItem value="loading">Loading</ToggleGroupItem>
        <ToggleGroupItem value="empty">Empty</ToggleGroupItem>
        <ToggleGroupItem value="conversation">Conversation</ToggleGroupItem>
      </ToggleGroup>
      <Card className="h-[32rem] w-full max-w-md">
        <CardHeader>
          <CardTitle>Assistant</CardTitle>
          <CardDescription>Acme workspace</CardDescription>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 px-0">
          {state === "empty" ? (
            <EmptyTranscript onPick={ask} />
          ) : (
            <MessageScrollerProvider key={state}>
              <MessageScroller>
                <MessageScrollerViewport aria-label="Conversation">
                  {state === "loading" ? (
                    <LoadingTranscript />
                  ) : (
                    <MessageScrollerContent className="px-(--card-spacing) py-(--density-8)">
                      {messages.map((message) => (
                        <MessageScrollerItem
                          key={message.id}
                          messageId={message.id}
                          scrollAnchor={message.role === "user"}
                        >
                          <Message
                            align={message.role === "user" ? "end" : "start"}
                          >
                            <MessageContent>
                              <MessageBubble
                                variant={
                                  message.role === "user" ? "default" : "ghost"
                                }
                              >
                                <MessageBubbleContent>
                                  {message.text}
                                </MessageBubbleContent>
                              </MessageBubble>
                            </MessageContent>
                          </Message>
                        </MessageScrollerItem>
                      ))}
                    </MessageScrollerContent>
                  )}
                </MessageScrollerViewport>
                <MessageScrollerButton />
              </MessageScroller>
            </MessageScrollerProvider>
          )}
        </CardContent>
        <CardFooter className="pt-0">
          <ChatInput
            className="w-full"
            disabled={state === "loading"}
            onSubmit={(text) => {
              if (text.trim()) ask(text.trim())
            }}
          >
            <ChatInputTextarea
              aria-label="Message"
              placeholder="Ask anything"
            />
            <ChatInputFooter>
              <ChatInputActions>
                <ChatInputSubmit />
              </ChatInputActions>
            </ChatInputFooter>
          </ChatInput>
        </CardFooter>
      </Card>
    </div>
  )
}
