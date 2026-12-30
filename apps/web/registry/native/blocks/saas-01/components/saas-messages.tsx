import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"
import { KeyboardAvoidingView } from "react-native-keyboard-controller"

import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { useSaasChat } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas-chat"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  CHAT_FILTERS,
  type ChatFilter,
  describeMembers,
  filterChats,
  getChatPreview,
  getFirstName,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-lists"
import {
  ME,
  type SaasChat,
  type SaasChatMessage,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { SaasChatBubble } from "@/registry/native/blocks/saas-01/components/saas-chat-message"
import { SaasComposer } from "@/registry/native/blocks/saas-01/components/saas-composer"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/native/blocks/saas-01/components/saas-icons"
import {
  SaasWaiting,
  SaasWaitingRows,
} from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  PersonAvatar,
  SaasFoot,
  SaasHeader,
  SaasIcon,
  SaasIconButton,
  SaasList,
  SaasRow,
  SaasSubSidebar,
  useSaasListPage,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Avatar } from "@/registry/native/ui/avatar"
import { Badge } from "@/registry/native/ui/badge"
import {
  ChatInputButton,
  ChatInputHeader,
  type ChatInputTextarea,
} from "@/registry/native/ui/chat-input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { InputSearch } from "@/registry/native/ui/input-group"
import { Marker, MarkerContent } from "@/registry/native/ui/marker"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
} from "@/registry/native/ui/message-scroller"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text, TextStyle } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

function ChatAvatar({ chat }: { chat: SaasChat }) {
  if (chat.personId) return <PersonAvatar id={chat.personId} size="lg" />
  return <Avatar size="lg" alt="" fallback={saasIcons.group} />
}

export function SaasMessages() {
  const { state } = useSaas()
  const { isLoading } = useSaasQuery("messages")
  const isListPage = useSaasListPage()
  const chat = state.chats.find(({ id }) => id === state.open.messages)

  return (
    <>
      <ChatList isLoading={isLoading} />
      <SaasHeader title="Messages" detail={chat?.name} />
      {isListPage ? null : isLoading ? (
        <WaitingChat />
      ) : chat ? (
        <OpenChat key={chat.id} chat={chat} />
      ) : null}
    </>
  )
}

function ChatList({ isLoading }: { isLoading: boolean }) {
  const { state, open } = useSaas()
  const { size } = useAppShell()
  const [filter, setFilter] = React.useState<ChatFilter>("all")
  const [search, setSearch] = React.useState("")
  const chats = filterChats(state.chats, filter, search)
  // While the list is a phone's page, nothing is open in it.
  const currentId =
    size !== "phone" || state.isDetail ? state.open.messages : undefined

  return (
    <SaasSubSidebar
      label="Messages"
      filters={
        <>
          <InputSearch
            accessibilityLabel="Search chats"
            placeholder="Search"
            value={search}
            onValueChange={setSearch}
          />
          <ToggleGroup
            aria-label="Show"
            size="sm"
            value={[filter]}
            onValueChange={([next]) => {
              const option = CHAT_FILTERS.find(({ value }) => value === next)
              if (option) setFilter(option.value)
            }}
          >
            {CHAT_FILTERS.map(({ value, label }) => (
              <ToggleGroupItem key={value} value={value}>
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </>
      }
    >
      {isLoading ? (
        <SaasWaitingRows />
      ) : chats.length === 0 ? (
        <Text
          tone="muted"
          className="px-(--density-8) py-(--density-gap-24) text-center"
        >
          {filter === "unread" && !search.trim()
            ? "You’re all caught up"
            : "No chats"}
        </Text>
      ) : (
        <SaasList selected={currentId}>
          {chats.map((chat) => {
            const receipt = chat.messages.at(-1)?.receipt
            const preview = getChatPreview(chat)
            return (
              <SaasRow
                key={chat.id}
                id={chat.id}
                accessibilityLabel={[
                  chat.name,
                  chat.unread > 0 ? `${chat.unread} unread` : "",
                  preview,
                  chat.time,
                ]
                  .filter(Boolean)
                  .join(", ")}
                media={<ChatAvatar chat={chat} />}
                title={chat.name}
                meta={chat.time}
                description={
                  <TextStyle className="text-muted-foreground">
                    <View className="min-w-0 flex-row items-center gap-(--density-4)">
                      {receipt ? (
                        <SaasIcon size={14}>
                          {receipt === "read"
                            ? saasIcons.read
                            : saasIcons.check}
                        </SaasIcon>
                      ) : null}
                      <Text
                        variant="sm"
                        numberOfLines={1}
                        className="min-w-0 flex-1"
                      >
                        {preview}
                      </Text>
                    </View>
                  </TextStyle>
                }
                end={
                  chat.unread > 0 ? (
                    <Badge>{chat.unread}</Badge>
                  ) : chat.isPinned ? (
                    <TextStyle className="text-muted-foreground">
                      <SaasIcon size={14}>{saasIcons.pin}</SaasIcon>
                    </TextStyle>
                  ) : null
                }
                isCurrent={chat.id === currentId}
                onPress={() => open("messages", chat.id)}
              />
            )
          })}
        </SaasList>
      )}
    </SaasSubSidebar>
  )
}

/** The chat's own room, before anyone is in it. */
function WaitingChat() {
  return (
    <SaasWaiting className="pb-safe-or-4 min-h-0 flex-1 overflow-hidden px-(--density-16)">
      <Skeleton className="h-(--density-40) w-56 shrink-0" />
      <View className="w-full max-w-4xl flex-1 justify-end gap-(--density-gap-12) self-center">
        <Skeleton className="h-16 w-3/5 rounded-(--radius-surface)" />
        <Skeleton className="h-10 w-2/5 self-end rounded-(--radius-surface)" />
        <Skeleton className="h-24 w-1/2 rounded-(--radius-surface)" />
        <Skeleton className="mt-(--density-gap-12) h-(--density-48) rounded-(--radius-surface)" />
      </View>
    </SaasWaiting>
  )
}

function OpenChat({ chat }: { chat: SaasChat }) {
  const { state, dispatch } = useSaas()
  const { size } = useAppShell()
  const { send, typingId } = useSaasChat(chat)
  const [draft, setDraft] = React.useState("")
  const [reply, setReply] = React.useState<SaasChatMessage>()
  const fieldRef =
    React.useRef<React.ComponentRef<typeof ChatInputTextarea>>(null)
  const isGroup = !chat.personId
  const { id, unread } = chat

  React.useEffect(() => {
    if (unread > 0) dispatch({ type: "chat-read", id })
  }, [dispatch, id, unread])

  const presence = typingId
    ? `${getFirstName(PEOPLE[typingId].name)} is typing…`
    : isGroup
      ? describeMembers(chat)
      : "Online"

  return (
    <>
      <View
        className={cn(
          "shrink-0 flex-row items-center gap-(--density-10) px-(--density-16) pb-(--density-8)",
          size !== "phone" && "min-h-(--density-48)"
        )}
      >
        {size === "phone" ? null : <ChatAvatar chat={chat} />}
        <View className="min-w-0 flex-1">
          {size === "phone" ? null : (
            <Text
              role="heading"
              aria-level={2}
              weight="medium"
              numberOfLines={1}
            >
              {chat.name}
            </Text>
          )}
          <Text
            variant="sm"
            tone="muted"
            numberOfLines={1}
            accessibilityLiveRegion="polite"
          >
            {presence}
          </Text>
        </View>
      </View>
      <KeyboardAvoidingView
        behavior="padding"
        automaticOffset
        style={{ flex: 1, minHeight: 0 }}
      >
        <MessageScrollerProvider autoScroll defaultScrollPosition="end">
          <MessageScroller className="min-h-0 flex-1">
            <MessageScrollerViewport aria-label={`Messages in ${chat.name}`}>
              <Transcript
                chat={chat}
                typing={
                  typingId &&
                  `${getFirstName(PEOPLE[typingId].name)} is typing…`
                }
                onReply={(message) => {
                  setReply(message)
                  // The menu has to be gone before a field can take focus.
                  setTimeout(() => fieldRef.current?.focus(), 400)
                }}
              />
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
        <SaasFoot className="max-w-4xl px-(--density-16)">
          <SaasComposer
            label="Type a message"
            draft={draft}
            onDraftChange={setDraft}
            fieldRef={fieldRef}
            onSend={(text) => {
              send({
                text,
                replyTo: reply && {
                  author: reply.author,
                  text: reply.text ?? "Voice message",
                },
              })
              setReply(undefined)
            }}
            tools={
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <ChatInputButton accessibilityLabel="Share from Assets" />
                  }
                >
                  {saasIcons.attach}
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="start" className="w-64">
                  {state.assets
                    .filter(({ isTrashed }) => !isTrashed)
                    .slice(0, 6)
                    .map((asset) => (
                      <DropdownMenuItem
                        key={asset.id}
                        onPress={() =>
                          send({
                            link: {
                              app: "assets",
                              recordId: asset.id,
                              title: asset.name,
                              detail: asset.size ?? "Assets",
                            },
                          })
                        }
                      >
                        {APP_ICONS.assets}
                        <Text numberOfLines={1} className="min-w-0 flex-1">
                          {asset.name}
                        </Text>
                      </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
            }
          >
            {reply ? (
              <ChatInputHeader className="flex-row items-center pe-(--density-8) pt-(--density-8)">
                <View className="min-w-0 flex-1">
                  <Text variant="sm" weight="medium" numberOfLines={1}>
                    Reply to{" "}
                    {reply.author === ME
                      ? "yourself"
                      : PEOPLE[reply.author].name}
                  </Text>
                  <Text variant="sm" tone="muted" numberOfLines={1}>
                    {reply.text ?? "Voice message"}
                  </Text>
                </View>
                <SaasIconButton
                  label="Cancel reply"
                  onPress={() => setReply(undefined)}
                >
                  {saasIcons.close}
                </SaasIconButton>
              </ChatInputHeader>
            ) : null}
          </SaasComposer>
        </SaasFoot>
      </KeyboardAvoidingView>
    </>
  )
}

function Transcript({
  chat: { id, messages, personId },
  typing,
  onReply,
}: {
  chat: SaasChat
  typing: string | undefined
  onReply: (message: SaasChatMessage) => void
}) {
  const { dispatch } = useSaas()
  const { scrollToEnd } = useMessageScroller()

  // What I send is shown, wherever I had scrolled to.
  const last = messages.at(-1)
  const sentId = last?.author === ME ? last.id : undefined
  const shownId = React.useRef(sentId)
  React.useEffect(() => {
    if (!sentId || shownId.current === sentId) return
    shownId.current = sentId
    scrollToEnd()
  }, [sentId, scrollToEnd])

  return (
    <MessageScrollerContent className="w-full max-w-4xl gap-(--density-4) self-center px-(--density-16) py-(--density-16)">
      {messages.map((message, index) => {
        const before = messages[index - 1]
        const isYesterday = message.time === "Yesterday"
        const isNewDay =
          !before || (before.time === "Yesterday") !== isYesterday
        return (
          <React.Fragment key={message.id}>
            {isNewDay ? (
              <MessageScrollerItem key={`day-${message.id}`}>
                <Marker className="justify-center">
                  <MarkerContent>
                    {isYesterday ? "Yesterday" : "Today"}
                  </MarkerContent>
                </Marker>
              </MessageScrollerItem>
            ) : null}
            <MessageScrollerItem key={message.id} messageId={message.id}>
              <SaasChatBubble
                message={message}
                isFirst={isNewDay || before?.author !== message.author}
                isGroup={!personId}
                onReact={(emoji) =>
                  dispatch({
                    type: "chat-react",
                    id,
                    messageId: message.id,
                    emoji,
                  })
                }
                onReply={() => onReply(message)}
              />
            </MessageScrollerItem>
          </React.Fragment>
        )
      })}
      {typing ? (
        <MessageScrollerItem key="typing">
          <Marker role="status">
            <MarkerContent className="shimmer">{typing}</MarkerContent>
          </Marker>
        </MessageScrollerItem>
      ) : null}
    </MessageScrollerContent>
  )
}
