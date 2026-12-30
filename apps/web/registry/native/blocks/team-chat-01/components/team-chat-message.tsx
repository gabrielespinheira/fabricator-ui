import * as React from "react"
import { FileTextIcon } from "@fabricator-ui/icons-react-native"
import { Emoji } from "@fabricator-ui/icons-react-native/emoji"
import { cn } from "cn"
import { Pressable, View } from "react-native"

import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import {
  PEOPLE,
  SAMPLE_NOW,
  SAMPLE_TIME_FORMAT,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  describeReaction,
  formatClock,
  formatListTime,
  getPerson,
  getThreadSummary,
  ME,
  mentions,
  type TeamFile,
  type TeamMessage,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { TeamChatEmojiButton } from "@/registry/native/blocks/team-chat-01/components/team-chat-emoji-drawer"
import { TeamChatMessageMenu } from "@/registry/native/blocks/team-chat-01/components/team-chat-message-menu"
import {
  TeamChatFaces,
  TeamChatProfile,
} from "@/registry/native/blocks/team-chat-01/components/team-chat-people"
import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@/registry/native/ui/attachment"
import { Button } from "@/registry/native/ui/button"
import { MediaGrid, MediaGridItem } from "@/registry/native/ui/media-grid"
import {
  Message,
  MessageMention,
  type MessageMentionData,
  MessageText,
} from "@/registry/native/ui/message"
import { Text } from "@/registry/native/ui/text"

const SIGILS = ["@"]
const isPerson = (mention: string) =>
  mention === "@channel" || PEOPLE.some(({ id }) => `@${id}` === mention)

function renderMention({ name }: MessageMentionData) {
  const person = PEOPLE.find(({ id }) => id === name)
  return <MessageMention sigil="@">{`@${person?.name ?? name}`}</MessageMention>
}

/** A photo on its own stays this tall, so the talk goes on around it. */
const PHOTO_HEIGHT = 176

function Files({ files }: { files: readonly TeamFile[] }) {
  const photos = files.filter(({ src }) => src)
  const documents = files.filter(({ src }) => !src)
  return (
    <View className="gap-(--density-8) pt-(--density-4)">
      {photos.length > 0 ? (
        <MediaGrid maxHeight={PHOTO_HEIGHT} className="max-w-sm">
          {photos.map(({ id, name, src }) => (
            <MediaGridItem key={id} file={{ name, src }} width={3} height={2} />
          ))}
        </MediaGrid>
      ) : null}
      {documents.map((file) => (
        <Attachment key={file.id} className="max-w-sm self-stretch">
          <AttachmentMedia>
            <FileTextIcon />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>{file.name}</AttachmentTitle>
            <AttachmentDescription>{file.size}</AttachmentDescription>
          </AttachmentContent>
        </Attachment>
      ))}
    </View>
  )
}

function Reactions({
  message,
  onReact,
}: {
  message: TeamMessage
  onReact: (emoji: string) => void
}) {
  return (
    <View className="flex-row flex-wrap items-center gap-(--density-4) pt-(--density-4)">
      {message.reactions?.map((reaction) => {
        const isMine = reaction.personIds.includes(ME)
        return (
          <Button
            key={reaction.emoji}
            variant="outline"
            size="xs"
            hitSlop={6}
            accessibilityLabel={describeReaction(reaction, PEOPLE)}
            accessibilityState={{ selected: isMine }}
            onPress={() => onReact(reaction.emoji)}
            className={cn(
              "rounded-full px-(--density-8)",
              isMine && "border-primary/40 bg-primary/10"
            )}
          >
            <Emoji emoji={reaction.emoji} size={14} aria-hidden />
            <Text variant="xs" weight="medium">
              {String(reaction.personIds.length)}
            </Text>
          </Button>
        )
      })}
      <TeamChatEmojiButton
        label="Add a reaction"
        size="icon-xs"
        onPick={onReact}
      />
    </View>
  )
}

/** The line under a message that opens its thread. */
function ThreadLine({
  message,
  onOpen,
}: {
  message: TeamMessage
  onOpen: () => void
}) {
  const summary = getThreadSummary(message)
  if (!summary) return null
  const { count, lastAt, personIds, newCount } = summary
  const replies = `${count} ${count === 1 ? "reply" : "replies"}`
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${replies}${newCount > 0 ? `, ${newCount} new` : ""}`}
      hitSlop={6}
      onPress={onOpen}
      className="mt-(--density-4) min-h-(--density-32) flex-row items-center gap-(--density-8) active:opacity-70"
    >
      <TeamChatFaces personIds={personIds} />
      <Text variant="sm" weight="medium" className="text-primary-text">
        {replies}
      </Text>
      {newCount > 0 ? (
        <View className="rounded-full bg-primary px-(--density-6)">
          <Text
            variant="xs"
            weight="medium"
            className="text-primary-foreground"
          >
            {`${newCount} new`}
          </Text>
        </View>
      ) : null}
      <Text
        variant="sm"
        tone="muted"
        numberOfLines={1}
        className="min-w-0 shrink"
      >
        {`Last at ${formatListTime(lastAt, SAMPLE_NOW, SAMPLE_TIME_FORMAT)}`}
      </Text>
    </Pressable>
  )
}

/**
 * One message. The first of a run carries the name, the picture and the time.
 * A long press opens everything there is to do with it.
 */
export function TeamChatMessage({
  message,
  roomId,
  threadId,
  isFirst,
  hasThread = true,
  isHighlighted = false,
}: {
  message: TeamMessage
  roomId: string
  /** The message whose thread this one answers in. */
  threadId?: string
  isFirst: boolean
  /** In a thread there's no thread to open. */
  hasThread?: boolean
  isHighlighted?: boolean
}) {
  const { dispatch, openThread, retry } = useTeamChatContext()
  const author = getPerson(PEOPLE, message.authorId)
  const react = (emoji: string) =>
    dispatch({ type: "react", roomId, messageId: message.id, emoji })
  const openReplies = hasThread
    ? () => openThread({ roomId, messageId: message.id })
    : undefined

  return (
    <TeamChatMessageMenu
      message={message}
      roomId={roomId}
      onReact={react}
      onReply={openReplies}
    >
      <Message
        size="sm"
        className={cn(
          "w-full flex-row items-start gap-(--density-12) px-(--density-16) py-(--density-4)",
          isFirst && "mt-(--density-8)",
          mentions(message.text, ME) && "bg-warning/8",
          isHighlighted && "bg-active"
        )}
      >
        {isFirst ? (
          <TeamChatProfile person={author} />
        ) : (
          <View className="w-(--density-32) shrink-0" />
        )}
        <View className="min-w-0 flex-1">
          {isFirst ? (
            <View className="flex-row items-baseline gap-(--density-8)">
              <Text
                weight="semibold"
                numberOfLines={1}
                className="min-w-0 shrink"
              >
                {author.name}
              </Text>
              <Text variant="xs" tone="muted" className="shrink-0">
                {formatClock(message.sentAt, SAMPLE_TIME_FORMAT)}
              </Text>
            </View>
          ) : null}
          {message.text ? (
            <MessageText
              mentions={SIGILS}
              isKnownMention={isPerson}
              renderMention={renderMention}
              className={cn(message.status === "sending" && "opacity-60")}
            >
              {message.text}
            </MessageText>
          ) : null}
          {message.files ? <Files files={message.files} /> : null}
          {(message.reactions?.length ?? 0) > 0 ? (
            <Reactions message={message} onReact={react} />
          ) : null}
          {message.status === "failed" ? (
            <View
              accessibilityLiveRegion="polite"
              className="flex-row items-center gap-(--density-8) pt-(--density-4)"
            >
              <Text variant="sm" className="text-destructive-text">
                Not sent
              </Text>
              <Button
                variant="outline"
                size="xs"
                hitSlop={6}
                onPress={() => retry(message, { roomId, threadId })}
              >
                Try again
              </Button>
            </View>
          ) : null}
          {openReplies ? (
            <ThreadLine message={message} onOpen={openReplies} />
          ) : null}
        </View>
      </Message>
    </TeamChatMessageMenu>
  )
}
