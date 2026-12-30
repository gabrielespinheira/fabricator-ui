"use client"

import { cn } from "cn"

import { SocialAvatar } from "@/registry/bases/__base__/blocks/social-01/components/social-controls"
import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  EMPTY_DRAFT,
  formatAgo,
  type SocialMessage,
  type SocialPerson,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { useAppShell } from "@/registry/bases/__base__/ui/app-shell"
import {
  ChatInput,
  ChatInputActions,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
} from "@/registry/bases/__base__/ui/chat-input"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageFooter,
  MessageText,
} from "@/registry/bases/__base__/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/registry/bases/__base__/ui/message-scroller"

/** The people you write with, the last one first. */
export function SocialMessages() {
  const { chats, getPerson, now, open } = useSocialContext()
  const last = (messages: readonly SocialMessage[]) => messages.at(-1)?.at ?? 0
  const sorted = chats
    .filter(({ messages }) => messages.length > 0)
    .sort((left, right) => last(right.messages) - last(left.messages))
  if (sorted.length === 0)
    return (
      <Empty className="py-(--density-gap-64)">
        <EmptyHeader>
          <EmptyTitle>No messages</EmptyTitle>
          <EmptyDescription>
            Open someone’s page and press Message to write to them.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  return (
    <ul>
      {sorted.map(({ personId, unread, messages }) => {
        const person = getPerson(personId)
        const message = messages.at(-1)
        return (
          <li key={personId} className="border-b">
            <button
              type="button"
              className="flex w-full items-center gap-(--density-12) px-(--density-16) py-(--density-12) text-start transition-colors duration-feedback outline-none hover:bg-hover/50 focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset"
              onClick={() => open({ kind: "chat", id: personId })}
            >
              <SocialAvatar person={person} size="lg" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-baseline justify-between gap-(--density-12) type-base">
                  <span className="truncate font-medium">{person?.name}</span>
                  <span className="shrink-0 type-sm text-muted-foreground">
                    {message && formatAgo(message.at, now)}
                  </span>
                </span>
                <span
                  className={cn(
                    "truncate type-base",
                    unread > 0 ? "font-medium" : "text-muted-foreground"
                  )}
                >
                  {message?.isMine && "You: "}
                  {message?.text}
                </span>
              </span>
              {unread > 0 && (
                <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 type-xs font-medium text-primary-foreground tabular-nums">
                  {unread}
                  <span className="sr-only">unread</span>
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** One conversation, with the field to answer it. */
export function SocialChatView({ person }: { person: SocialPerson }) {
  const { chats, getDraft, now, send, setDraft } = useSocialContext()
  const { contentId } = useAppShell()
  const messages =
    chats.find(({ personId }) => personId === person.id)?.messages ?? []
  const key = `chat:${person.id}`
  const firstName = person.name.split(" ")[0]
  return (
    // Where "Skip to content" goes, with no page to scroll here.
    <div
      id={contentId}
      tabIndex={-1}
      className="flex min-h-0 flex-1 flex-col outline-none"
    >
      {messages.length === 0 ? (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyTitle>Write to {firstName}</EmptyTitle>
            <EmptyDescription>
              What you two write stays between you.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <MessageScrollerProvider autoScroll defaultScrollPosition="end">
          <MessageScroller className="min-h-0 flex-1">
            <MessageScrollerViewport
              aria-label={`Messages with ${person.name}`}
            >
              <MessageScrollerContent className="mx-auto w-full max-w-160 gap-(--density-6) px-(--density-16) py-(--density-16)">
                {messages.map(({ id, isMine, text, at }, index) => {
                  const next = messages[index + 1]
                  // The time shows where a run of messages ends.
                  const isLast =
                    next?.isMine !== isMine || next.at - at > 10 * 60_000
                  return (
                    <MessageScrollerItem key={id} messageId={id}>
                      <Message
                        align={isMine ? "end" : "start"}
                        className={cn(isLast && "mb-(--density-10)")}
                      >
                        <MessageContent>
                          <MessageBubble variant={isMine ? "tinted" : "muted"}>
                            <MessageBubbleContent>
                              <MessageText>{text}</MessageText>
                            </MessageBubbleContent>
                          </MessageBubble>
                          {isLast && (
                            <MessageFooter>
                              <span className="sr-only">
                                {isMine ? "You" : person.name},{" "}
                              </span>
                              {formatAgo(at, now)}
                            </MessageFooter>
                          )}
                        </MessageContent>
                      </Message>
                    </MessageScrollerItem>
                  )
                })}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
      )}
      <div className="mx-auto w-full max-w-160 shrink-0 px-(--density-16) pb-[max(var(--density-16),env(safe-area-inset-bottom))]">
        <ChatInput
          value={getDraft(key).text}
          onValueChange={(text) => setDraft(key, { ...EMPTY_DRAFT, text })}
          onSubmit={(text) => {
            if (text.trim()) send(person.id, text.trim())
          }}
        >
          <ChatInputTextarea placeholder={`Message ${firstName}`} />
          <ChatInputFooter>
            <ChatInputActions>
              <ChatInputSubmit />
            </ChatInputActions>
          </ChatInputFooter>
        </ChatInput>
      </div>
    </div>
  )
}
