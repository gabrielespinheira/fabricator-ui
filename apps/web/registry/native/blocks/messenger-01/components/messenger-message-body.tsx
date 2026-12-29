import * as React from "react"
import { DownloadIcon } from "@fabricator-ui/icons-react-native"
import { Emoji } from "@fabricator-ui/icons-react-native/emoji"
import { FileTypeIcon } from "@fabricator-ui/icons-react-native/files"
import { Image, Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  type ChatMessage,
  describeBody,
  describeFile,
  describeReaction,
  formatDuration,
  ME,
  type Person,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { AspectRatio } from "@/registry/native/ui/aspect-ratio"
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@/registry/native/ui/attachment"
import { AudioPlayer } from "@/registry/native/ui/audio-player"
import {
  MessageBubble,
  MessageBubbleContent,
  MessageReactions,
} from "@/registry/native/ui/message"
import { Text, TextStyle } from "@/registry/native/ui/text"

export type Photo = { src: string; alt: string; caption?: string }

// Files and voice messages are drawn on the bubble's own fill, at the
// website's widths. Their captions take the bubble's text colour: muted text
// is too faint on a wash.
const MEDIA = "w-72 p-0"

function Reactions({
  message,
  people,
  isMine,
  onReact,
}: {
  message: ChatMessage
  people: Person[]
  isMine: boolean
  onReact: (emoji: string) => void
}) {
  const height = parseNumber(useCSSVariable("--density-24"), 24)
  const reactions = message.reactions ?? []
  if (reactions.length === 0) return null
  return (
    <MessageReactions align={isMine ? "start" : "end"} className="px-0">
      {reactions.map((reaction) => (
        <Pressable
          key={reaction.emoji}
          role="button"
          accessibilityLabel={describeReaction(reaction, people)}
          accessibilityState={{ checked: reaction.personIds.includes(ME) }}
          hitSlop={getTouchSlop(height)}
          onPress={() => onReact(reaction.emoji)}
          className="h-full flex-row items-center gap-(--density-4) rounded-full px-(--density-8) active:bg-active"
        >
          <Emoji emoji={reaction.emoji} aria-hidden />
          {reaction.personIds.length > 1 ? (
            <Text aria-hidden tabular className="text-foreground">
              {reaction.personIds.length}
            </Text>
          ) : null}
        </Pressable>
      ))}
    </MessageReactions>
  )
}

function Quote({
  original,
  people,
  onShow,
}: {
  original: ChatMessage | undefined
  people: Person[]
  onShow: (id: string) => void
}) {
  if (!original) {
    return (
      <View className="corner-curve -mx-(--density-6) mb-(--density-6) rounded-(--radius-control) bg-hover px-(--density-8) py-(--density-6)">
        <Text variant="sm" className="text-foreground/70">
          This message was deleted
        </Text>
      </View>
    )
  }
  const author = people.find((person) => person.id === original.senderId)
  const name = original.senderId === ME ? "You" : (author?.name ?? "Someone")
  const text = describeBody(original.body)
  return (
    <Pressable
      role="button"
      accessibilityLabel={`Show the message this answers: ${name}, ${text}`}
      onPress={() => onShow(original.id)}
      className="corner-curve -mx-(--density-6) mb-(--density-6) rounded-(--radius-control) bg-hover px-(--density-8) py-(--density-6) active:bg-active"
    >
      <Text variant="sm" weight="medium">
        {name}
      </Text>
      <Text variant="sm" numberOfLines={1} className="text-foreground/70">
        {text}
      </Text>
    </Pressable>
  )
}

function FileBody({
  name,
  size,
  onDownload,
}: {
  name: string
  size: string
  onDownload: () => void
}) {
  // The website's size-6: a file's type reads at a glance in a bubble.
  const iconSize = parseNumber(useCSSVariable("--density-24"), 24)
  return (
    <Attachment className="w-full border-0 bg-transparent shadow-none">
      <AttachmentMedia>
        <FileTypeIcon name={name} size={iconSize} />
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle numberOfLines={2}>{name}</AttachmentTitle>
        <TextStyle className="text-foreground/70">
          <AttachmentDescription>
            {describeFile(name, size)}
          </AttachmentDescription>
        </TextStyle>
      </AttachmentContent>
      <AttachmentActions>
        <AttachmentAction
          size="icon-sm"
          accessibilityLabel={`Download ${name}`}
          onPress={onDownload}
        >
          <DownloadIcon />
        </AttachmentAction>
      </AttachmentActions>
    </Attachment>
  )
}

function PhotoBody({
  photo,
  onOpen,
}: {
  photo: Photo
  onOpen: (photo: Photo) => void
}) {
  return (
    <>
      <Pressable
        role="button"
        accessibilityLabel={`Open photo: ${photo.alt}`}
        onPress={() => onOpen(photo)}
        className="w-full"
      >
        <AspectRatio ratio={4 / 3}>
          <Image
            source={{ uri: photo.src }}
            resizeMode="cover"
            className="size-full"
          />
        </AspectRatio>
      </Pressable>
      {photo.caption ? (
        <Text className="px-(--density-14) py-(--density-8)">
          {photo.caption}
        </Text>
      ) : null}
    </>
  )
}

/**
 * One message's content in a bubble, mine tinted at the end edge: text, a
 * photo to its edges, a file or a voice message. Reactions hang below it.
 */
export function MessengerMessageBody({
  message,
  original,
  people,
  senderName,
  maxWidth,
  onReact,
  onOpenPhoto,
  onDownload,
  onShowOriginal,
}: {
  message: ChatMessage
  /** The message this one answers, while it is still there. */
  original: ChatMessage | undefined
  people: Person[]
  senderName: string
  /** The website's cap on a wide transcript, which leaves room beside it. */
  maxWidth: number | undefined
  onReact: (emoji: string) => void
  onOpenPhoto: (photo: Photo) => void
  onDownload: (name: string) => void
  onShowOriginal: (id: string) => void
}) {
  const { body } = message
  const isMine = message.senderId === ME
  const hasReactions = (message.reactions?.length ?? 0) > 0

  return (
    <MessageBubble
      variant={isMine ? "tinted" : "muted"}
      align={isMine ? "end" : "start"}
      // Reactions hang below the bubble, so it keeps clear of the time and
      // the next message.
      className={hasReactions ? "mb-(--density-20)" : undefined}
      style={maxWidth === undefined ? undefined : { maxWidth }}
    >
      {body.kind === "text" && (
        <MessageBubbleContent>
          {message.replyToId ? (
            <Quote
              original={original}
              people={people}
              onShow={onShowOriginal}
            />
          ) : null}
          <Text>{body.text}</Text>
        </MessageBubbleContent>
      )}
      {body.kind === "image" && (
        <MessageBubbleContent className="w-80 border-0 p-0">
          <PhotoBody photo={body} onOpen={onOpenPhoto} />
        </MessageBubbleContent>
      )}
      {body.kind === "file" && (
        <MessageBubbleContent className={MEDIA}>
          <FileBody
            name={body.name}
            size={body.size}
            onDownload={() => onDownload(body.name)}
          />
        </MessageBubbleContent>
      )}
      {body.kind === "voice" && (
        <MessageBubbleContent className={MEDIA}>
          <AudioPlayer
            variant="compact"
            src={body.src}
            peaks={body.peaks}
            title={`Voice message from ${senderName}, ${formatDuration(body.duration)}`}
            className="bg-transparent shadow-none"
          />
        </MessageBubbleContent>
      )}
      <Reactions
        message={message}
        people={people}
        isMine={isMine}
        onReact={onReact}
      />
    </MessageBubble>
  )
}
