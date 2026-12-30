import * as React from "react"
import { Emoji } from "@fabricator-ui/icons-react-native/emoji"
import { cn } from "cn"
import * as Clipboard from "expo-clipboard"
import { Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  QUICK_REACTIONS,
  VOICE_PEAKS,
  VOICE_SOURCE,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-chat-data"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  ME,
  type SaasChatMessage,
  type SaasLink,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { SaasEmojiDrawer } from "@/registry/native/blocks/saas-01/components/saas-emoji"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/native/blocks/saas-01/components/saas-icons"
import {
  PersonAvatar,
  SaasIcon,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { AudioPlayer } from "@/registry/native/ui/audio-player"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/registry/native/ui/context-menu"
import {
  Message,
  MessageAvatar,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageReactions,
} from "@/registry/native/ui/message"
import { Text, TextStyle } from "@/registry/native/ui/text"

const NBSP = "\u00a0"

export function SaasChatBubble({
  message,
  isFirst,
  isGroup,
  onReact,
  onReply,
}: {
  message: SaasChatMessage
  /** The first of a run by one person carries their name and picture. */
  isFirst: boolean
  isGroup: boolean
  onReact: (emoji: string) => void
  onReply: () => void
}) {
  const isMine = message.author === ME
  const { name } = PEOPLE[message.author]
  const reactions = message.reactions ?? []

  return (
    <MessageMenu message={message} onReact={onReact} onReply={onReply}>
      <Message
        align={isMine ? "end" : "start"}
        className={cn(isFirst && "mt-(--density-8)")}
      >
        {isGroup && !isMine ? (
          <MessageAvatar className="self-start bg-transparent">
            {isFirst ? <PersonAvatar id={message.author} /> : null}
          </MessageAvatar>
        ) : null}
        <MessageContent>
          <MessageBubble
            align={isMine ? "end" : "start"}
            className={cn(
              "max-w-[min(85%,512px)]",
              reactions.length > 0 && "mb-(--density-20)"
            )}
          >
            <MessageBubbleContent
              className={cn(
                "gap-(--density-6) px-(--density-10) py-(--density-8)",
                // Yours carry the theme's own colour.
                isMine
                  ? "bg-primary active:bg-primary dark:bg-primary dark:active:bg-primary"
                  : "bg-surface-3 shadow-surface-1 active:bg-surface-3 dark:bg-surface-4 dark:active:bg-surface-4"
              )}
            >
              <TextStyle
                className={
                  isMine ? "text-primary-foreground" : "text-foreground"
                }
              >
                {isGroup && !isMine && isFirst ? (
                  <Text variant="sm" weight="medium" tone="muted">
                    {name}
                  </Text>
                ) : null}
                {message.replyTo ? (
                  <SaasQuote reply={message.replyTo} isMine={isMine} />
                ) : null}
                {message.link ? (
                  <SaasLinkCard link={message.link} isMine={isMine} />
                ) : null}
                {message.voice === undefined ? null : (
                  <AudioPlayer
                    variant="compact"
                    src={VOICE_SOURCE}
                    peaks={VOICE_PEAKS}
                    preload="none"
                    title={`Voice message from ${name}, ${message.voice} seconds`}
                    className="w-60 max-w-full bg-transparent shadow-none"
                  />
                )}
                {message.text ? (
                  <View>
                    <Text accessibilityLabel={message.text}>
                      {`${message.text} `}
                      {/* Keeps the last line clear of the time. */}
                      <Text variant="xs" tabular className="text-transparent">
                        {NBSP.repeat(message.receipt ? 9 : 3) + message.time}
                      </Text>
                    </Text>
                    <MessageTime
                      message={message}
                      isMine={isMine}
                      className="absolute end-0 bottom-0"
                    />
                  </View>
                ) : (
                  <MessageTime
                    message={message}
                    isMine={isMine}
                    className="self-end"
                  />
                )}
              </TextStyle>
            </MessageBubbleContent>
            {reactions.length > 0 ? (
              <MessageReactions
                align={isMine ? "end" : "start"}
                className="px-0"
              >
                {reactions.map((reaction) => (
                  <Reaction
                    key={reaction.emoji}
                    {...reaction}
                    onPress={() => onReact(reaction.emoji)}
                  />
                ))}
              </MessageReactions>
            ) : null}
          </MessageBubble>
        </MessageContent>
      </Message>
    </MessageMenu>
  )
}

function MessageTime({
  message: { time, receipt },
  isMine,
  className,
}: {
  message: SaasChatMessage
  isMine: boolean
  className: string
}) {
  const isRead = receipt === "read"
  return (
    <TextStyle
      className={
        isMine ? "text-primary-foreground/80" : "text-muted-foreground"
      }
    >
      <View
        accessible
        accessibilityLabel={
          receipt ? `${time}, ${isRead ? "read" : "sent"}` : time
        }
        className={cn("flex-row items-center gap-(--density-4)", className)}
      >
        <Text variant="xs" tabular>
          {time}
        </Text>
        {receipt ? (
          <SaasIcon size={14}>
            {isRead ? saasIcons.read : saasIcons.check}
          </SaasIcon>
        ) : null}
      </View>
    </TextStyle>
  )
}

function Reaction({
  emoji,
  count,
  isMine = false,
  onPress,
}: {
  emoji: string
  count: number
  isMine?: boolean
  onPress: () => void
}) {
  const height = parseNumber(useCSSVariable("--density-24"), 24)
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${emoji}, ${count}`}
      accessibilityState={{ checked: isMine }}
      hitSlop={getTouchSlop(height)}
      onPress={onPress}
      className={cn(
        "h-full flex-row items-center gap-(--density-4) rounded-full px-(--density-8) active:bg-active",
        isMine && "bg-active"
      )}
    >
      <Emoji emoji={emoji} aria-hidden />
      <Text aria-hidden tabular className="text-foreground">
        {count}
      </Text>
    </Pressable>
  )
}

function SaasQuote({
  reply,
  isMine,
}: {
  reply: NonNullable<SaasChatMessage["replyTo"]>
  isMine: boolean
}) {
  return (
    <View
      accessible
      className={cn(
        "min-w-0 rounded-(--radius-mark) border-s-2 px-(--density-8) py-(--density-4)",
        isMine
          ? "border-primary-foreground/50 bg-primary-foreground/10"
          : "border-foreground/50 bg-hover"
      )}
    >
      <Text variant="sm" weight="medium">
        {reply.author === ME ? "You" : PEOPLE[reply.author].name}
      </Text>
      <Text variant="sm" numberOfLines={1}>
        {reply.text}
      </Text>
    </View>
  )
}

/** A record in another app, shown the way chats preview a link. */
function SaasLinkCard({ link, isMine }: { link: SaasLink; isMine: boolean }) {
  const { open } = useSaas()
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${link.title}, ${link.detail}`}
      onPress={() => open(link.app, link.recordId)}
      className={cn(
        "min-w-0 flex-row items-center gap-(--density-10) rounded-(--radius-mark) p-(--density-8)",
        isMine
          ? "bg-primary-foreground/10 active:bg-primary-foreground/15"
          : "bg-hover active:bg-active"
      )}
    >
      {APP_ICONS[link.app]}
      <View className="min-w-0 shrink">
        <Text variant="sm" weight="medium" numberOfLines={1}>
          {link.title}
        </Text>
        <Text variant="sm" numberOfLines={1} className="opacity-80">
          {link.detail}
        </Text>
      </View>
    </Pressable>
  )
}

/** What a long press on a message offers: the quick reactions over the rest. */
function MessageMenu({
  message,
  onReact,
  onReply,
  children,
}: {
  message: SaasChatMessage
  onReact: (emoji: string) => void
  onReply: () => void
  children: React.ReactNode
}) {
  const [isPicking, setPicking] = React.useState(false)
  const { text } = message

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger accessible={false}>{children}</ContextMenuTrigger>
        <ContextMenuContent className="min-w-64">
          <View
            role="toolbar"
            aria-label="Reactions"
            className="flex-row justify-between"
          >
            {QUICK_REACTIONS.map((emoji) => (
              <ContextMenuItem
                key={emoji}
                accessibilityLabel={`React with ${emoji}`}
                onPress={() => onReact(emoji)}
                className="size-(--density-40) justify-center px-0"
              >
                <Emoji emoji={emoji} size={24} aria-hidden />
              </ContextMenuItem>
            ))}
            <ContextMenuItem
              accessibilityLabel="Find another reaction"
              onPress={() => setPicking(true)}
              className="size-(--density-40) justify-center px-0"
            >
              {saasIcons.react}
            </ContextMenuItem>
          </View>
          <ContextMenuSeparator />
          <ContextMenuGroup>
            <ContextMenuItem onPress={onReply}>
              {saasIcons.comment}
              Reply
            </ContextMenuItem>
            {text ? (
              <ContextMenuItem
                onPress={() => {
                  Clipboard.setStringAsync(text).then(
                    () => notifySaas("Text copied"),
                    () => notifySaas("The text couldn’t be copied")
                  )
                }}
              >
                {saasIcons.doc}
                Copy text
              </ContextMenuItem>
            ) : null}
          </ContextMenuGroup>
        </ContextMenuContent>
      </ContextMenu>
      <SaasEmojiDrawer
        label="Find another reaction"
        isOpen={isPicking}
        onOpenChange={setPicking}
        onPick={onReact}
      />
    </>
  )
}
