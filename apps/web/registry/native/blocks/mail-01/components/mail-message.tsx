import * as React from "react"
import { FileTypeIcon } from "@fabricator-ui/icons-react-native/files"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  findContact,
  formatMailDateTime,
  formatMailTime,
  getMessageSnippet,
  type MailAttachment,
  type MailContact,
  type MailMessage,
  ME,
  splitQuote,
  type TimeFormat,
  toMailMarkdown,
} from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import { MailAvatar } from "@/registry/native/blocks/mail-01/components/mail-avatar"
import { mailIcons } from "@/registry/native/blocks/mail-01/components/mail-icons"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { useAppShell } from "@/registry/native/ui/app-shell"
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@/registry/native/ui/attachment"
import { Button } from "@/registry/native/ui/button"
import { Markdown } from "@/registry/native/ui/markdown"
import { Text } from "@/registry/native/ui/text"

/** The website's `@md/thread` and `@lg/thread`: what the thread's width fits. */
export type MailThreadColumn = { isMedium: boolean; isLarge: boolean }

/** The avatars' column: an avatar and the gap after it. */
export function useAvatarIndent() {
  const [avatar, gap] = useCSSVariable(["--density-32", "--density-10"])
  return parseNumber(avatar, 32) + parseNumber(gap, 10)
}

type MessageProps = {
  message: MailMessage
  contacts: MailContact[]
  now: number
  timeFormat: TimeFormat
  column: MailThreadColumn
}

function listNames(contacts: MailContact[], ids: string[]) {
  return ids
    .map((id) => (id === ME ? "me" : (findContact(contacts, id)?.name ?? "")))
    .join(", ")
}

/** The short time where the thread is narrow, the full date where it isn't. */
function MessageTime({
  message,
  now,
  timeFormat,
  column,
}: Pick<MessageProps, "message" | "now" | "timeFormat" | "column">) {
  return (
    <Text variant="sm" tone="muted" tabular className="shrink-0">
      {column.isLarge
        ? formatMailDateTime(message.sentAt, timeFormat)
        : formatMailTime(message.sentAt, now, timeFormat)}
    </Text>
  )
}

/** The text, with the message it quotes folded away under it. */
function MessageBody({ body }: { body: string }) {
  const { size } = useAppShell()
  const { text, attribution, quote } = splitQuote(body)
  const hasOwnText = text.trim() !== ""
  const [isQuoteOpen, setQuoteOpen] = React.useState(!hasOwnText)
  // A phone reads mail at its body size, as the website does.
  const textSize = size === "phone" ? "default" : "sm"

  return (
    // The website's 65ch, measured at its body size: 624pt.
    <View className="max-w-156 items-start gap-(--density-12)">
      {hasOwnText ? (
        <Markdown size={textSize} className="w-full">
          {toMailMarkdown(text)}
        </Markdown>
      ) : null}
      {quote !== undefined && hasOwnText ? (
        <Button
          variant="secondary"
          size="xs"
          accessibilityLabel={
            isQuoteOpen ? "Hide quoted text" : "Show quoted text"
          }
          accessibilityState={{ expanded: isQuoteOpen }}
          onPress={() => setQuoteOpen((isOpen) => !isOpen)}
        >
          <mailIcons.more />
        </Button>
      ) : null}
      {quote !== undefined && isQuoteOpen ? (
        <View className="w-full gap-(--density-8) rounded-(--radius-control) bg-hover px-(--density-16) py-(--density-12)">
          {attribution ? (
            <Text variant="sm" className="text-foreground/70">
              {attribution}
            </Text>
          ) : null}
          <Markdown size="sm" className="opacity-70">
            {toMailMarkdown(quote)}
          </Markdown>
        </View>
      ) : null}
    </View>
  )
}

function MessageAttachments({
  attachments,
  isNarrow,
  onDownload,
}: {
  attachments: MailAttachment[]
  /** Under `@md/thread` a long name wraps rather than cut. */
  isNarrow: boolean
  onDownload: (attachment: MailAttachment) => void
}) {
  const iconSize = parseNumber(useCSSVariable("--density-24"), 24)
  return (
    <View
      role="list"
      aria-label="Attachments"
      className="flex-row flex-wrap gap-(--density-8)"
    >
      {attachments.map((attachment) => (
        <View key={attachment.name} role="listitem" className="max-w-full">
          <Attachment className="max-w-full">
            <AttachmentMedia>
              <FileTypeIcon name={attachment.name} size={iconSize} />
            </AttachmentMedia>
            <AttachmentContent className="min-w-0 shrink grow-0">
              <AttachmentTitle numberOfLines={isNarrow ? undefined : 1}>
                {attachment.name}
              </AttachmentTitle>
              <AttachmentDescription>{attachment.size}</AttachmentDescription>
            </AttachmentContent>
            <AttachmentActions>
              <AttachmentAction
                size="icon-sm"
                accessibilityLabel={`Download ${attachment.name}`}
                onPress={() => onDownload(attachment)}
              >
                <mailIcons.download />
              </AttachmentAction>
            </AttachmentActions>
          </Attachment>
        </View>
      ))}
    </View>
  )
}

/** A message folded to one line; pressing it opens it. */
export function MailCollapsedMessage({
  message,
  contacts,
  now,
  timeFormat,
  column,
  onExpand,
}: MessageProps & { onExpand: () => void }) {
  const sender = findContact(contacts, message.fromId)
  const name = message.fromId === ME ? "Me" : (sender?.name ?? "")
  const snippet = getMessageSnippet(message)
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${name}, ${formatMailDateTime(message.sentAt, timeFormat)}. ${snippet}`}
      accessibilityState={{ expanded: false }}
      onPress={onExpand}
      // Pulled out by its own padding, so its avatar and time line up with
      // the open messages'.
      className="-mx-(--density-8) flex-row items-center gap-(--density-10) rounded-(--radius-control) px-(--density-8) py-(--density-4) active:bg-hover"
    >
      <MailAvatar contact={sender} />
      <View
        className={cn(
          "min-w-0 flex-1",
          column.isMedium ? "flex-row items-baseline gap-(--density-8)" : ""
        )}
      >
        <Text weight="medium" numberOfLines={1} className="shrink-0">
          {name}
        </Text>
        <Text tone="muted" numberOfLines={1} className="min-w-0 shrink">
          {snippet}
        </Text>
      </View>
      <MessageTime
        message={message}
        now={now}
        timeFormat={timeFormat}
        column={column}
      />
    </Pressable>
  )
}

/** A message to read: who, to whom, when, the text and its files. */
export function MailOpenMessage({
  message,
  contacts,
  now,
  timeFormat,
  column,
  onCollapse,
  onDownload,
}: MessageProps & {
  onCollapse?: () => void
  onDownload: (attachment: MailAttachment) => void
}) {
  const indent = useAvatarIndent()
  const sender = findContact(contacts, message.fromId)
  const name = message.fromId === ME ? "Me" : (sender?.name ?? "Unknown sender")
  const recipients = `to ${listNames(contacts, message.toIds)}${
    message.ccIds?.length ? `, cc ${listNames(contacts, message.ccIds)}` : ""
  }`

  const heading = (
    <>
      <MailAvatar contact={sender} />
      <View className="min-w-0 flex-1">
        <View className="min-w-0 flex-row items-baseline gap-(--density-6)">
          <Text
            weight="medium"
            numberOfLines={column.isMedium ? 1 : undefined}
            className="min-w-0 shrink"
          >
            {name}
          </Text>
          {column.isMedium && sender?.email ? (
            <Text
              variant="sm"
              tone="muted"
              numberOfLines={1}
              className="min-w-0 shrink"
            >
              {sender.email}
            </Text>
          ) : null}
        </View>
        <Text variant="sm" tone="muted" numberOfLines={1}>
          {recipients}
        </Text>
      </View>
      <MessageTime
        message={message}
        now={now}
        timeFormat={timeFormat}
        column={column}
      />
    </>
  )

  return (
    <View className="gap-(--density-12)">
      {onCollapse ? (
        <Pressable
          role="button"
          accessibilityLabel={`From ${name}, ${formatMailDateTime(message.sentAt, timeFormat)}, ${recipients}`}
          accessibilityState={{ expanded: true }}
          onPress={onCollapse}
          className="-mx-(--density-8) flex-row items-start gap-(--density-10) rounded-(--radius-control) px-(--density-8) py-(--density-6) active:bg-hover"
        >
          {heading}
        </Pressable>
      ) : (
        <View
          accessible
          accessibilityLabel={`From ${name}, ${formatMailDateTime(message.sentAt, timeFormat)}, ${recipients}`}
          className="flex-row items-start gap-(--density-10) py-(--density-6)"
        >
          {heading}
        </View>
      )}
      {/* Under the name, so the avatars stand in a column of their own. */}
      <View
        className="gap-(--density-16)"
        style={column.isMedium ? { paddingStart: indent } : undefined}
      >
        <MessageBody body={message.body} />
        {message.attachments && message.attachments.length > 0 ? (
          <MessageAttachments
            attachments={message.attachments}
            isNarrow={!column.isMedium}
            onDownload={onDownload}
          />
        ) : null}
      </View>
    </View>
  )
}
