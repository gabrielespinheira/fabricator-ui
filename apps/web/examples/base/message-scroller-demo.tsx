"use client"

import * as React from "react"
import { useChat } from "@ai-sdk/react"
import { PaperclipIcon, SquarePenIcon } from "lucide-react"

import { createChat, getMessageText } from "@/lib/ai"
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
  ChatInputButton,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
} from "@/styles/base-fabricator/ui/chat-input"
import { Marker, MarkerContent } from "@/styles/base-fabricator/ui/marker"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageFooter,
} from "@/styles/base-fabricator/ui/message"
import {
  MessageActionCopy,
  MessageActionFeedback,
  MessageActionRetry,
  MessageActions,
} from "@/styles/base-fabricator/ui/message-actions"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScrollerUnread,
} from "@/styles/base-fabricator/ui/message-scroller"

const chat = createChat()
  .user("Our onboarding drop-off doubled last week. Where should I look first?")
  .assistant(
    "Start with the step that changed. Last week's release moved the workspace invite from step 4 to step 2, and that's where most of the new drop-off sits: 38% of sign-ups now leave on the invite screen, up from 17%.\n\nThe rest of the funnel held steady, so the release is the likely cause rather than a change in who is signing up."
  )
  .user("Is it everyone, or a specific kind of account?")
  .assistant(
    "Mostly solo accounts. Teams of three or more still finish at the same rate, because they arrive with someone to invite.\n\nSolo sign-ups hit an invite screen with nobody to add, and the only way forward is a small Skip link under the form."
  )
  .user("What would you change?")
  .sleep(900)
  .assistant(
    'Ask before you invite. Add one question after sign-up, "Who will use this workspace?", with two answers: just me, or my team.\n\nJust me skips the invite step entirely and goes straight to a starter project. My team keeps the current flow, since those accounts already finish it.\n\nShip it behind a flag to half of new sign-ups and compare completion after a week. If solo completion recovers to the old 83%, roll it out to everyone and remove the Skip link, which is only there to rescue people from the wrong screen.'
  )
  .user("Can you draft the copy for that question?")
  .sleep(900)
  .assistant(
    "Title: Who will use this workspace?\n\nJust me: I'm exploring on my own for now.\n\nMy team: I'll invite people to work with me.\n\nKeep the answers short enough to read at a glance, and make neither one the default, so nobody lands on the invite screen by accident."
  )

const initialMessages = chat.get(4)
const transport = chat.transport({ delayMs: 24 })

type ChatMessage = (typeof initialMessages)[number]

function Paragraphs({ text }: { text: string }) {
  return text
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((paragraph) => <p key={paragraph}>{paragraph}</p>)
}

// Every turn keeps a row of actions under it, shown on hover or focus, so
// the gap between turns reads the same both ways. The latest reply keeps its
// actions in view, so nothing sits empty above the composer.
function Prompt({ message }: { message: ChatMessage }) {
  const text = getMessageText(message)
  return (
    <Message align="end">
      <MessageContent>
        <MessageBubble>
          <MessageBubbleContent>{text}</MessageBubbleContent>
        </MessageBubble>
        <MessageFooter reveal="hover">
          <MessageActions>
            <MessageActionCopy text={text} />
          </MessageActions>
        </MessageFooter>
      </MessageContent>
    </Message>
  )
}

function Reply({
  message,
  isStreaming,
  isLatest,
  onRetry,
}: {
  message: ChatMessage
  isStreaming: boolean
  isLatest: boolean
  onRetry: () => void
}) {
  const [feedback, setFeedback] = React.useState<"good" | "bad" | null>(null)
  const text = getMessageText(message)
  return (
    <Message align="start">
      <MessageContent>
        <MessageBubble variant="ghost">
          <MessageBubbleContent className="space-y-(--density-8)">
            <Paragraphs text={text} />
          </MessageBubbleContent>
        </MessageBubble>
        {!isStreaming && (
          <MessageFooter reveal={isLatest ? "always" : "hover"}>
            <MessageActions>
              <MessageActionCopy text={text} />
              <MessageActionRetry onRetry={onRetry} />
              <MessageActionFeedback
                value={feedback}
                onValueChange={setFeedback}
              />
            </MessageActions>
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  )
}

function Transcript({
  messages,
  status,
  onRetry,
}: {
  messages: ChatMessage[]
  status: string
  onRetry: () => void
}) {
  const replyIds = messages
    .filter((message) => message.role === "assistant")
    .map((message) => message.id)
  const unreadCount = useMessageScrollerUnread(replyIds)
  const lastMessage = messages.at(-1)

  return (
    <MessageScroller>
      <MessageScrollerViewport aria-label="Conversation with the assistant">
        <MessageScrollerContent
          aria-busy={status === "streaming" || status === "submitted"}
          className="px-(--card-spacing) py-(--density-8)"
        >
          {messages.map((message) => (
            <MessageScrollerItem
              key={message.id}
              messageId={message.id}
              scrollAnchor={message.role === "user"}
              // Rows are painted on their own, so they reach into the gutter:
              // focus rings on the actions would be cut at the text's edge.
              className="-mx-(--density-8) px-(--density-8)"
            >
              {message.role === "user" ? (
                <Prompt message={message} />
              ) : (
                <Reply
                  message={message}
                  isStreaming={
                    status === "streaming" && message.id === lastMessage?.id
                  }
                  isLatest={message.id === lastMessage?.id}
                  onRetry={onRetry}
                />
              )}
            </MessageScrollerItem>
          ))}
          {status === "submitted" && (
            <MessageScrollerItem>
              <Marker role="status">
                <MarkerContent className="motion-shimmer">
                  Thinking…
                </MarkerContent>
              </Marker>
            </MessageScrollerItem>
          )}
        </MessageScrollerContent>
      </MessageScrollerViewport>
      <MessageScrollerButton unreadCount={unreadCount} />
    </MessageScroller>
  )
}

export function MessageScrollerDemo() {
  const { messages, sendMessage, status, setMessages, stop, regenerate } =
    useChat({ messages: initialMessages, transport })
  const nextMessage = chat.next(messages)
  const isBusy = status === "submitted" || status === "streaming"

  return (
    <MessageScrollerProvider autoScroll defaultScrollPosition="last-anchor">
      <div className="flex w-full flex-col items-center gap-(--density-16)">
        <Card className="h-[36rem] w-full max-w-md">
          <CardHeader>
            <CardTitle>Onboarding drop-off</CardTitle>
            <CardDescription>Product analytics</CardDescription>
            <CardAction>
              <Button
                variant="ghost"
                size="icon"
                aria-label="New conversation"
                disabled={isBusy}
                onClick={() => setMessages(initialMessages)}
              >
                <SquarePenIcon />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="min-h-0 flex-1 px-0">
            <Transcript
              messages={messages}
              status={status}
              onRetry={() => void regenerate()}
            />
          </CardContent>
          <CardFooter className="pt-0">
            <ChatInput
              className="w-full"
              status={status}
              value={nextMessage ? getMessageText(nextMessage) : ""}
              hasContent={Boolean(nextMessage)}
              onSubmit={() => {
                if (nextMessage) void sendMessage(nextMessage)
              }}
              onStop={stop}
            >
              <ChatInputTextarea
                readOnly
                aria-label="Message"
                placeholder="That's the whole script. Start a new conversation."
                className="max-h-17"
              />
              <ChatInputFooter>
                <ChatInputTools>
                  <ChatInputButton aria-label="Attach files">
                    <PaperclipIcon />
                  </ChatInputButton>
                </ChatInputTools>
                <ChatInputActions>
                  <ChatInputSubmit />
                </ChatInputActions>
              </ChatInputFooter>
            </ChatInput>
          </CardFooter>
        </Card>
        <p className="text-center text-(length:--type-sm-size) text-muted-foreground">
          Press send for the next message. Scroll up while it streams.
        </p>
      </div>
    </MessageScrollerProvider>
  )
}
