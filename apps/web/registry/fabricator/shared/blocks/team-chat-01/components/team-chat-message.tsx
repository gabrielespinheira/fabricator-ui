"use client"

import * as React from "react"
import { Emoji } from "@fabricator-ui/icons/emoji"
import { cn } from "cn"

import {
  TeamChatMessageMenu,
  TeamChatMessageToolbar,
  TeamChatReactionPicker,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-message-actions"
import {
  TeamChatAvatar,
  TeamChatFaces,
  TeamChatProfile,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-people"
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
import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@/registry/bases/__base__/ui/attachment"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  MediaGrid,
  MediaGridItem,
} from "@/registry/bases/__base__/ui/media-grid"
import {
  Message,
  MessageMention,
  type MessageMentionData,
  MessageText,
} from "@/registry/bases/__base__/ui/message"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const SIGILS = ["@"]
const isPerson = (mention: string) =>
  mention === "@channel" || PEOPLE.some(({ id }) => `@${id}` === mention)

function renderMention({ name }: MessageMentionData) {
  const person = PEOPLE.find(({ id }) => id === name)
  return (
    <MessageMention
      sigil="@"
      className={cn(name !== ME && "bg-foreground/6 text-foreground")}
    >
      {`@${person?.name ?? name}`}
    </MessageMention>
  )
}

/** A photo on its own stays this tall, so the talk goes on around it. */
const PHOTO_HEIGHT = 176

function Files({ files }: { files: readonly TeamFile[] }) {
  const photos = files.filter(({ src }) => src)
  const documents = files.filter(({ src }) => !src)
  return (
    <div className="flex flex-col gap-(--density-8) pt-(--density-4)">
      {photos.length > 0 && (
        <MediaGrid
          maxHeight={PHOTO_HEIGHT}
          className="data-[count=2]:max-w-sm data-[count=3]:max-w-sm data-[count=4]:max-w-sm"
        >
          {photos.map(({ id, name, src }) => (
            <MediaGridItem key={id} file={{ name, src }} width={3} height={2} />
          ))}
        </MediaGrid>
      )}
      {documents.map((file) => (
        <Attachment key={file.id} className="w-full max-w-sm">
          <AttachmentMedia>
            <IconPlaceholder
              lucide="FileTextIcon"
              tabler="IconFileText"
              hugeicons="File01Icon"
              phosphor="FileTextIcon"
              remixicon="RiFileTextLine"
            />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>{file.name}</AttachmentTitle>
            <AttachmentDescription>{file.size}</AttachmentDescription>
          </AttachmentContent>
        </Attachment>
      ))}
    </div>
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
    <div className="flex flex-wrap gap-(--density-4) pt-(--density-4)">
      {message.reactions?.map((reaction) => (
        <Button
          key={reaction.emoji}
          variant="outline"
          size="xs"
          aria-pressed={reaction.personIds.includes(ME)}
          aria-label={`${reaction.personIds.length}: ${describeReaction(reaction, PEOPLE)}`}
          title={describeReaction(reaction, PEOPLE)}
          onClick={() => onReact(reaction.emoji)}
          className="rounded-full px-(--density-8) tabular-nums aria-pressed:border-primary/40 aria-pressed:bg-primary/10 aria-pressed:text-primary-text"
        >
          <Emoji aria-hidden emoji={reaction.emoji} size={14} />
          {reaction.personIds.length}
        </Button>
      ))}
      <TeamChatReactionPicker onReact={onReact} />
    </div>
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
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group/thread -ms-(--density-4) mt-(--density-4) flex min-h-(--density-32) w-full max-w-md items-center gap-(--density-8) rounded-(--radius-control) px-(--density-4) text-start type-sm transition-colors duration-feedback outline-none hover:bg-hover focus-visible:ring-1 focus-visible:ring-ring"
    >
      <TeamChatFaces personIds={personIds} />
      <span className="font-medium text-primary-text">
        {count} {count === 1 ? "reply" : "replies"}
      </span>
      {newCount > 0 && (
        <span className="rounded-full bg-primary px-(--density-6) type-xs font-medium text-primary-foreground tabular-nums">
          {newCount} new
        </span>
      )}
      <span className="truncate text-muted-foreground">
        Last at {formatListTime(lastAt, SAMPLE_NOW, SAMPLE_TIME_FORMAT)}
      </span>
    </button>
  )
}

/**
 * One message. The first of a run carries the name, the picture and the time;
 * the rest show their time in the margin under the pointer. Its actions come up
 * over its corner, and a right click or a long press opens them all.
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
  const [isActive, setActive] = React.useState(false)
  const [isMenuOpen, setMenuOpen] = React.useState(false)
  const author = getPerson(PEOPLE, message.authorId)
  const clock = formatClock(message.sentAt, SAMPLE_TIME_FORMAT)
  const isFailed = message.status === "failed"
  const react = (emoji: string) =>
    dispatch({ type: "react", roomId, messageId: message.id, emoji })
  const openReplies = hasThread
    ? () => openThread({ roomId, messageId: message.id })
    : undefined
  const actions = { message, roomId, onReact: react, onReply: openReplies }

  return (
    <TeamChatMessageMenu {...actions}>
      <Message
        size="sm"
        role="article"
        aria-label={`${author.name}, ${clock}`}
        data-mention={mentions(message.text, ME) || undefined}
        data-highlighted={isHighlighted || undefined}
        onPointerEnter={(event) => setActive(event.pointerType === "mouse")}
        onPointerLeave={() => setActive(false)}
        onFocus={() => setActive(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setActive(false)
        }}
        className={cn(
          "group/row relative flex items-start gap-(--density-12) px-(--density-16) py-(--density-4) transition-colors duration-feedback hover:bg-hover/60 data-highlighted:bg-active data-mention:bg-warning/8 data-mention:hover:bg-warning/12",
          isFirst && "mt-(--density-8)",
          isMenuOpen && "bg-hover/60"
        )}
      >
        {isFirst ? (
          <TeamChatProfile person={author} className="mt-0.5 shrink-0">
            <TeamChatAvatar person={author} />
            <span className="sr-only">About {author.name}</span>
          </TeamChatProfile>
        ) : (
          <time
            aria-hidden
            className="w-(--density-32) shrink-0 pt-[3px] text-end type-xs whitespace-nowrap text-muted-foreground tabular-nums opacity-0 group-hover/row:opacity-100"
          >
            {clock.replace(/ [AP]M$/, "")}
          </time>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {isFirst && (
            <div className="flex min-w-0 items-baseline gap-(--density-8)">
              <TeamChatProfile
                person={author}
                className="truncate type-base font-semibold hover:underline"
              >
                {author.name}
              </TeamChatProfile>
              <time
                dateTime={new Date(message.sentAt).toISOString()}
                className="shrink-0 type-xs text-muted-foreground"
              >
                {clock}
              </time>
            </div>
          )}
          {message.text && (
            <MessageText
              mentions={SIGILS}
              isKnownMention={isPerson}
              renderMention={renderMention}
              className={cn(
                "type-base",
                message.status === "sending" && "text-muted-foreground"
              )}
            >
              {message.text}
            </MessageText>
          )}
          {message.files && <Files files={message.files} />}
          {(message.reactions?.length ?? 0) > 0 && (
            <Reactions message={message} onReact={react} />
          )}
          {isFailed && (
            <div
              role="status"
              className="flex items-center gap-(--density-8) pt-(--density-4) type-sm text-destructive-text"
            >
              Not sent
              <Button
                variant="outline"
                size="xs"
                onClick={() => retry(message, { roomId, threadId })}
              >
                Try again
              </Button>
            </div>
          )}
          {openReplies && <ThreadLine message={message} onOpen={openReplies} />}
        </div>
        {(isActive || isMenuOpen) && !message.status && (
          <TeamChatMessageToolbar
            {...actions}
            onOpenChange={setMenuOpen}
            className="absolute end-(--density-16) -top-(--density-12) z-1 pointer-coarse:hidden"
          />
        )}
      </Message>
    </TeamChatMessageMenu>
  )
}
