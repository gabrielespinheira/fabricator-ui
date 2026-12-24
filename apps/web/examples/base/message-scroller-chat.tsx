"use client"

import * as React from "react"
import { useChat } from "@ai-sdk/react"
import { PaperclipIcon, SquarePenIcon } from "lucide-react"

import { createChat, getMessageText } from "@/lib/ai"
import { Button } from "@/styles/base-fabricator/ui/button"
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
  .user(
    "We're moving the mobile app to a monthly release train. What breaks first?"
  )
  .assistant(
    "Hotfixes. Today a fix ships the day it's ready; on a train it waits for the next departure unless you keep a lane open for it.\n\nKeep one: a fix that meets a written bar (a crash above 0.5% of sessions, a payment failure, a security issue) ships on its own build. Everything else rides the train."
  )
  .user("How do we stop the train from slipping every month?")
  .assistant(
    "Cut on a date, not on a feature. The branch is cut on the first Monday whatever is merged; anything unfinished sits behind a flag or waits a month.\n\nThen give the cut a short soak: four days on the internal track, two on the public beta. If nothing crosses the hotfix bar, it goes out on the following Monday.\n\nThe first two trains usually slip because teams still merge late. Publish the cut date in the team calendar and close the branch with a bot, so nobody has to be the one who says no."
  )
  .user("What should we measure to know it's working?")
  .assistant(
    "Three numbers, reviewed after each train:\n\nDays from merge to users. It should settle near the train length plus the soak, about five weeks at worst, and fall as flags let work merge earlier.\n\nHotfixes per month. One or two is healthy. More means the soak isn't catching problems or the bar is too low.\n\nCrash-free sessions in the first week after release, against the week before. The train should hold it flat or lift it."
  )
  .user("Write the note announcing it to the team.")
  .sleep(900)
  .assistant(
    "From June, the mobile app ships on a monthly train.\n\nThe branch is cut on the first Monday of each month. Whatever is merged by then goes out the following Monday, after a week on internal and beta builds. Work that isn't ready stays behind a flag and catches the next train.\n\nUrgent fixes still ship on their own when they meet the hotfix bar: a crash above 0.5% of sessions, a payment failure or a security issue.\n\nWe'll review merge-to-user time, hotfix count and crash-free sessions after each train, and adjust the soak if we need to."
  )

const initialMessages = chat.get(6)
const transport = chat.transport({ delayMs: 20 })

type ChatMessage = (typeof initialMessages)[number]

function Paragraphs({ text }: { text: string }) {
  return text
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((paragraph) => <p key={paragraph}>{paragraph}</p>)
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
          <MessageBubbleContent className="space-y-(--density-12)">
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

// A full chat screen: the transcript spans the window so its scrollbar sits
// at the edge, while messages and the composer share one reading column.
// The jump button floats in the fade just above the composer.
export function MessageScrollerChat() {
  const { messages, sendMessage, status, setMessages, stop, regenerate } =
    useChat({ messages: initialMessages, transport })
  const nextMessage = chat.next(messages)
  const isBusy = status === "submitted" || status === "streaming"
  const replyIds = messages
    .filter((message) => message.role === "assistant")
    .map((message) => message.id)
  const lastMessage = messages.at(-1)

  return (
    <MessageScrollerProvider autoScroll defaultScrollPosition="last-anchor">
      <div className="flex h-[40rem] w-full flex-col overflow-hidden rounded-(--radius-panel) bg-background ring-1 ring-border">
        <header className="flex h-(--density-48) shrink-0 items-center gap-(--density-8) px-(--density-12)">
          <p className="min-w-0 flex-1 truncate ps-(--density-4) font-medium">
            Mobile release train
          </p>
          <Button
            variant="ghost"
            size="icon"
            aria-label="New conversation"
            disabled={isBusy}
            onClick={() => setMessages(initialMessages)}
          >
            <SquarePenIcon />
          </Button>
        </header>
        <div className="relative min-h-0 flex-1">
          <Transcript
            messages={messages}
            status={status}
            replyIds={replyIds}
            lastId={lastMessage?.id}
            onRetry={() => void regenerate()}
          />
        </div>
        <div className="mx-auto w-full max-w-2xl px-(--density-16) pb-(--density-16)">
          <ChatInput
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
        </div>
      </div>
    </MessageScrollerProvider>
  )
}

function Transcript({
  messages,
  status,
  replyIds,
  lastId,
  onRetry,
}: {
  messages: ChatMessage[]
  status: string
  replyIds: string[]
  lastId: string | undefined
  onRetry: () => void
}) {
  const unreadCount = useMessageScrollerUnread(replyIds)
  return (
    <MessageScroller>
      <MessageScrollerViewport aria-label="Release train conversation">
        <MessageScrollerContent
          aria-busy={status === "streaming" || status === "submitted"}
          className="mx-auto max-w-2xl px-(--density-16) pt-(--density-8) pb-(--density-24)"
        >
          {messages.map((message) => (
            <MessageScrollerItem
              key={message.id}
              messageId={message.id}
              scrollAnchor={message.role === "user"}
              className="-mx-(--density-8) px-(--density-8)"
            >
              {message.role === "user" ? (
                <Message align="end">
                  <MessageContent>
                    <MessageBubble>
                      <MessageBubbleContent>
                        {getMessageText(message)}
                      </MessageBubbleContent>
                    </MessageBubble>
                  </MessageContent>
                </Message>
              ) : (
                <Reply
                  message={message}
                  isStreaming={status === "streaming" && message.id === lastId}
                  isLatest={message.id === lastId}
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
