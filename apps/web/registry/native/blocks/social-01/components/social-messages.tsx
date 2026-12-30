import { cn } from "cn"
import { Pressable, View } from "react-native"
import {
  KeyboardAvoidingView,
  useKeyboardState,
} from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  EMPTY_DRAFT,
  formatAgo,
  type SocialMessage,
  type SocialPerson,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { SocialAvatar } from "@/registry/native/blocks/social-01/components/social-controls"
import { AppShellContent, useAppShell } from "@/registry/native/ui/app-shell"
import {
  ChatInput,
  ChatInputActions,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
} from "@/registry/native/ui/chat-input"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageFooter,
  MessageText,
} from "@/registry/native/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/registry/native/ui/message-scroller"
import { Text } from "@/registry/native/ui/text"

/** The people you write with, the last one first. */
export function SocialMessages() {
  const { chats, getPerson, now, open } = useSocialContext()
  const last = (messages: readonly SocialMessage[]) => messages.at(-1)?.at ?? 0
  const sorted = chats
    .filter(({ messages }) => messages.length > 0)
    .sort((left, right) => last(right.messages) - last(left.messages))
  return (
    <AppShellContent>
      {sorted.length === 0 ? (
        <Empty className="py-(--density-gap-64)">
          <EmptyHeader>
            <EmptyTitle>No messages</EmptyTitle>
            <EmptyDescription>
              Open someone’s page and press Message to write to them.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : null}
      {sorted.map(({ personId, unread, messages }) => {
        const person = getPerson(personId)
        const message = messages.at(-1)
        const text = `${message?.isMine ? "You: " : ""}${message?.text}`
        return (
          <Pressable
            key={personId}
            accessibilityRole="button"
            accessibilityLabel={`${person?.name}, ${text}${unread > 0 ? `, ${unread} unread` : ""}`}
            className="w-full max-w-160 flex-row items-center gap-(--density-12) self-center border-b border-border px-(--density-16) py-(--density-12) active:bg-hover/50"
            onPress={() => open({ kind: "chat", id: personId })}
          >
            <SocialAvatar person={person} size="lg" />
            <View className="min-w-0 flex-1">
              <View className="flex-row items-baseline justify-between gap-(--density-12)">
                <Text weight="medium" lines={1} className="shrink">
                  {person?.name}
                </Text>
                <Text variant="sm" tone="muted">
                  {message ? formatAgo(message.at, now) : null}
                </Text>
              </View>
              <Text
                lines={1}
                tone={unread > 0 ? "default" : "muted"}
                weight={unread > 0 ? "medium" : "regular"}
              >
                {text}
              </Text>
            </View>
            {unread > 0 ? (
              <View className="h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5">
                <Text
                  variant="xs"
                  weight="medium"
                  tabular
                  className="text-primary-foreground"
                >
                  {unread}
                </Text>
              </View>
            ) : null}
          </Pressable>
        )
      })}
    </AppShellContent>
  )
}

/** One conversation, with the field to answer it. */
export function SocialChatView({ person }: { person: SocialPerson }) {
  const { chats, getDraft, now, send, setDraft } = useSocialContext()
  const { size } = useAppShell()
  const insets = useSafeAreaInsets()
  const isKeyboardOpen = useKeyboardState((state) => state.isVisible)
  const messages =
    chats.find(({ personId }) => personId === person.id)?.messages ?? []
  const key = `chat:${person.id}`
  const firstName = person.name.split(" ")[0]
  return (
    <KeyboardAvoidingView
      behavior="padding"
      automaticOffset
      style={{ flex: 1 }}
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
              <MessageScrollerContent className="w-full max-w-160 gap-(--density-6) self-center px-(--density-16) py-(--density-16)">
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
                          {isLast ? (
                            <MessageFooter>{formatAgo(at, now)}</MessageFooter>
                          ) : null}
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
      <View
        className="w-full max-w-160 self-center px-(--density-16) pb-(--density-16)"
        // Clear of the home indicator, until the keyboard covers it.
        style={
          size === "phone" && !isKeyboardOpen && insets.bottom > 16
            ? { paddingBottom: insets.bottom }
            : undefined
        }
      >
        <ChatInput
          value={getDraft(key).text}
          onValueChange={(text) => setDraft(key, { ...EMPTY_DRAFT, text })}
          onSubmit={(text) => {
            if (text.trim()) send(person.id, text.trim())
          }}
        >
          <ChatInputTextarea placeholder={`Message ${firstName}`} />
          <ChatInputFooter>
            <ChatInputActions className="ms-auto">
              <ChatInputSubmit />
            </ChatInputActions>
          </ChatInputFooter>
        </ChatInput>
      </View>
    </KeyboardAvoidingView>
  )
}
