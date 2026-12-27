"use client"

import * as React from "react"

import { SaasChatBubble } from "@/registry/bases/__base__/blocks/saas-01/components/saas-chat-message"
import { SaasComposer } from "@/registry/bases/__base__/blocks/saas-01/components/saas-composer"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  SaasWaiting,
  SaasWaitingRows,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import {
  PersonAvatar,
  SaasHeader,
  SaasIconButton,
  SaasList,
  SaasPanes,
  SaasRow,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { useSaasChat } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas-chat"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  ME,
  type SaasChat,
  type SaasChatMessage,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  AppShellContent,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import { Avatar, AvatarFallback } from "@/registry/bases/__base__/ui/avatar"
import { Badge } from "@/registry/bases/__base__/ui/badge"
import {
  ChatInputButton,
  ChatInputHeader,
} from "@/registry/bases/__base__/ui/chat-input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/registry/bases/__base__/ui/input-group"
import { Marker, MarkerContent } from "@/registry/bases/__base__/ui/marker"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/registry/bases/__base__/ui/message-scroller"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

const FILTERS = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "groups", label: "Groups" },
] as const

type Filter = (typeof FILTERS)[number]["value"]

const firstName = (name: string) => name.split(" ")[0] ?? name

function getPreview(chat: SaasChat) {
  const last = chat.messages.at(-1)
  if (!last) return "No messages yet"
  const text = last.text ?? (last.voice ? "Voice message" : last.link?.title)
  const isNamed = !chat.personId && last.author !== ME
  return isNamed ? `${firstName(PEOPLE[last.author].name)}: ${text}` : text
}

function ChatAvatar({ chat }: { chat: SaasChat }) {
  if (chat.personId) return <PersonAvatar id={chat.personId} size="lg" />
  return (
    <Avatar size="lg">
      <AvatarFallback className="[&_svg]:size-(--density-icon-18)">
        {saasIcons.group}
      </AvatarFallback>
    </Avatar>
  )
}

export default function SaasMessages() {
  const { state } = useSaas()
  const { isLoading } = useSaasQuery("messages")
  const chat = state.chats.find(({ id }) => id === state.open.messages)

  return (
    <>
      <SaasHeader title="Messages" detail={chat?.name} />
      <AppShellContent className="flex flex-col overflow-hidden">
        <SaasPanes
          listLabel="Chats"
          listWidth="w-80"
          list={<ChatList isLoading={isLoading} />}
        >
          {isLoading ? (
            <WaitingChat />
          ) : (
            chat && <OpenChat key={chat.id} chat={chat} />
          )}
        </SaasPanes>
      </AppShellContent>
    </>
  )
}

function ChatList({ isLoading }: { isLoading: boolean }) {
  const { state, open } = useSaas()
  const { size } = useAppShell()
  const [filter, setFilter] = React.useState<Filter>("all")
  const [search, setSearch] = React.useState("")
  const query = search.trim().toLowerCase()
  const chats = state.chats.filter(
    (chat) =>
      (filter === "all" ||
        (filter === "unread" ? chat.unread > 0 : !chat.personId)) &&
      (!query ||
        chat.name.toLowerCase().includes(query) ||
        chat.messages.some(({ text }) => text?.toLowerCase().includes(query)))
  )

  return (
    <>
      <div className="flex flex-col gap-(--density-gap-8) px-(--density-8) pb-(--density-8)">
        <InputGroup>
          <InputGroupAddon>{saasIcons.search}</InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Search chats"
            placeholder="Search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </InputGroup>
        <ToggleGroup
          aria-label="Show"
          size="sm"
          value={[filter]}
          onValueChange={([next]) => {
            const option = FILTERS.find(({ value }) => value === next)
            if (option) setFilter(option.value)
          }}
        >
          {FILTERS.map(({ value, label }) => (
            <ToggleGroupItem key={value} value={value}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-(--density-8) pb-(--density-8)">
        {isLoading ? (
          <SaasWaitingRows />
        ) : chats.length === 0 ? (
          <p className="px-(--density-8) py-(--density-gap-24) text-center text-muted-foreground">
            {filter === "unread" && !query
              ? "You’re all caught up"
              : "No chats"}
          </p>
        ) : (
          <SaasList>
            {chats.map((chat) => {
              const last = chat.messages.at(-1)
              return (
                <SaasRow
                  key={chat.id}
                  media={<ChatAvatar chat={chat} />}
                  title={chat.name}
                  meta={chat.time}
                  description={
                    <span className="flex min-w-0 items-center gap-(--density-4) [&_svg]:size-(--density-icon-14) [&_svg]:shrink-0">
                      {last?.receipt &&
                        (last.receipt === "read"
                          ? saasIcons.read
                          : saasIcons.check)}
                      <span className="truncate">{getPreview(chat)}</span>
                    </span>
                  }
                  end={
                    chat.unread > 0 ? (
                      <Badge className="tabular-nums">
                        {chat.unread}
                        <span className="sr-only"> unread</span>
                      </Badge>
                    ) : (
                      chat.isPinned && (
                        <span
                          aria-hidden
                          className="text-muted-foreground [&_svg]:size-(--density-icon-14)"
                        >
                          {saasIcons.pin}
                        </span>
                      )
                    )
                  }
                  // A phone shows the list alone, so nothing is open in it.
                  isCurrent={
                    size !== "phone" && chat.id === state.open.messages
                  }
                  onClick={() => open("messages", chat.id)}
                />
              )
            })}
          </SaasList>
        )}
      </div>
    </>
  )
}

/** The chat's own room, before anyone is in it. */
function WaitingChat() {
  return (
    <>
      <SaasWaiting className="flex min-h-(--density-48) items-start px-(--density-16) pb-(--density-8)">
        <Skeleton className="h-(--density-40) w-56" />
      </SaasWaiting>
      <div className="flex min-h-0 flex-1 flex-col justify-end overflow-hidden">
        <SaasWaiting className="mx-auto flex w-full max-w-4xl flex-col gap-(--density-gap-12) p-(--density-16)">
          <Skeleton className="h-16 w-3/5 rounded-(--radius-surface)" />
          <Skeleton className="h-10 w-2/5 self-end rounded-(--radius-surface)" />
          <Skeleton className="h-24 w-1/2 rounded-(--radius-surface)" />
          <Skeleton className="mt-(--density-gap-12) h-(--density-48) w-full rounded-(--radius-surface)" />
        </SaasWaiting>
      </div>
    </>
  )
}

function OpenChat({ chat }: { chat: SaasChat }) {
  const { state, dispatch } = useSaas()
  const { size } = useAppShell()
  const { send, typingId } = useSaasChat(chat)
  const [draft, setDraft] = React.useState("")
  const [reply, setReply] = React.useState<SaasChatMessage>()
  const fieldRef = React.useRef<HTMLTextAreaElement>(null)
  const isGroup = !chat.personId
  const { id, unread } = chat

  React.useEffect(() => {
    if (unread > 0) dispatch({ type: "chat-read", id })
  }, [dispatch, id, unread])

  const presence = typingId
    ? `${firstName(PEOPLE[typingId].name)} is typing…`
    : isGroup
      ? `${chat.memberIds.map((member) => firstName(PEOPLE[member].name)).join(", ")} and you`
      : "Online"

  return (
    <>
      <div className="flex min-h-(--density-48) items-center gap-(--density-10) px-(--density-16) pb-(--density-8)">
        {size !== "phone" && <ChatAvatar chat={chat} />}
        <div className="min-w-0 flex-1">
          {size !== "phone" && (
            <h2 className="truncate font-medium">{chat.name}</h2>
          )}
          <p
            aria-live="polite"
            className="truncate text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground"
          >
            {presence}
          </p>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <MessageScrollerProvider autoScroll defaultScrollPosition="end">
          <MessageScroller className="min-h-0 flex-1">
            <MessageScrollerViewport aria-label={`Messages in ${chat.name}`}>
              <MessageScrollerContent className="mx-auto w-full max-w-4xl gap-(--density-4) px-(--density-16) py-(--density-16)">
                {chat.messages.map((message, index) => {
                  const before = chat.messages[index - 1]
                  const isYesterday = message.time === "Yesterday"
                  const isNewDay =
                    !before || (before.time === "Yesterday") !== isYesterday
                  return (
                    <React.Fragment key={message.id}>
                      {isNewDay && (
                        <MessageScrollerItem>
                          <Marker className="justify-center">
                            <MarkerContent className="rounded-full bg-surface-3 px-(--density-10) py-(--density-4) shadow-surface-1">
                              {isYesterday ? "Yesterday" : "Today"}
                            </MarkerContent>
                          </Marker>
                        </MessageScrollerItem>
                      )}
                      <MessageScrollerItem messageId={message.id}>
                        <SaasChatBubble
                          message={message}
                          isFirst={
                            isNewDay || before?.author !== message.author
                          }
                          isGroup={isGroup}
                          onReact={(emoji) =>
                            dispatch({
                              type: "chat-react",
                              id,
                              messageId: message.id,
                              emoji,
                            })
                          }
                          onReply={() => {
                            setReply(message)
                            // The menu gives focus back as it closes.
                            window.setTimeout(
                              () => fieldRef.current?.focus(),
                              200
                            )
                          }}
                        />
                      </MessageScrollerItem>
                    </React.Fragment>
                  )
                })}
                {typingId && (
                  <MessageScrollerItem>
                    <Marker>
                      <MarkerContent className="motion-shimmer">
                        {firstName(PEOPLE[typingId].name)} is typing…
                      </MarkerContent>
                    </Marker>
                  </MessageScrollerItem>
                )}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
        <div className="mx-auto w-full max-w-4xl px-(--density-16) pb-(--density-16)">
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
                  render={<ChatInputButton aria-label="Share from Assets" />}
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
                        onClick={() =>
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
                        <span className="truncate">{asset.name}</span>
                      </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
            }
          >
            {reply && (
              <ChatInputHeader className="flex-nowrap pe-(--density-8) pt-(--density-8)">
                <span className="flex min-w-0 flex-1 flex-col text-(length:--type-sm-size) leading-(--type-sm-leading)">
                  <span className="font-medium">
                    Reply to{" "}
                    {reply.author === ME
                      ? "yourself"
                      : PEOPLE[reply.author].name}
                  </span>
                  <span className="truncate text-muted-foreground">
                    {reply.text ?? "Voice message"}
                  </span>
                </span>
                <SaasIconButton
                  label="Cancel reply"
                  onClick={() => setReply(undefined)}
                >
                  {saasIcons.close}
                </SaasIconButton>
              </ChatInputHeader>
            )}
          </SaasComposer>
        </div>
      </div>
    </>
  )
}
