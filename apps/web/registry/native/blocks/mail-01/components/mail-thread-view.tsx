import * as React from "react"
import { type TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import { MAIL_LABELS } from "@/registry/bases/__base__/blocks/mail-01/lib/mail-data"
import {
  findContact,
  formatSnoozedUntil,
  getReplyRecipientIds,
  getShortName,
  type MailAttachment,
  type MailContact,
  type MailReplyDraft,
  type MailThread,
  ME,
  type TimeFormat,
} from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import { MailAvatar } from "@/registry/native/blocks/mail-01/components/mail-avatar"
import {
  MailFilledStar,
  MailIconButton,
} from "@/registry/native/blocks/mail-01/components/mail-controls"
import { mailIcons } from "@/registry/native/blocks/mail-01/components/mail-icons"
import {
  MailCollapsedMessage,
  MailOpenMessage,
  type MailThreadColumn,
  useAvatarIndent,
} from "@/registry/native/blocks/mail-01/components/mail-message"
import { MailReplyBox } from "@/registry/native/blocks/mail-01/components/mail-reply-box"
import { MailLabelMark } from "@/registry/native/blocks/mail-01/components/mail-sidebar"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { AppShellPageTitle, useAppShell } from "@/registry/native/ui/app-shell"
import { Badge } from "@/registry/native/ui/badge"
import { Button } from "@/registry/native/ui/button"
import { Text, TextStyle } from "@/registry/native/ui/text"

const EMPTY_REPLY: MailReplyDraft = { body: "", mode: "reply", files: [] }

/** Why a thread can't be answered where it is, with the way out. */
function ClosedThreadNote({
  text,
  action,
  indent,
  onAction,
}: {
  text: string
  action: string
  indent: number
  onAction: () => void
}) {
  return (
    <View
      className="flex-row flex-wrap items-center justify-between gap-(--density-8) rounded-(--radius-control) bg-hover py-(--density-8) ps-(--density-16) pe-(--density-8)"
      style={{ marginStart: indent }}
    >
      <Text className="min-w-0 shrink text-foreground/70">{text}</Text>
      <Button variant="outline" size="sm" onPress={onAction}>
        {action}
      </Button>
    </View>
  )
}

/**
 * The open thread at a reading width: its subject, earlier messages folded to
 * a line each, the latest open, and the answer ready underneath.
 */
export function MailThreadView({
  thread,
  contacts,
  now,
  timeFormat,
  replyRef,
  replyDraft,
  onReplyDraftChange,
  onReply,
  onForward,
  onEditDraft,
  onMoveToInbox,
  onStar,
  onDownload,
  onNewMessage,
}: {
  thread: MailThread
  contacts: MailContact[]
  now: number
  timeFormat: TimeFormat
  replyRef: React.RefObject<React.ComponentRef<typeof TextInput> | null>
  replyDraft: MailReplyDraft | undefined
  onReplyDraftChange: (draft: MailReplyDraft | null) => void
  onReply: (draft: MailReplyDraft) => Promise<string | undefined>
  onForward: () => void
  onEditDraft: () => void
  onMoveToInbox: () => void
  onStar: () => void
  onDownload: (attachment: MailAttachment) => void
  /** A message arrived or went out while it was open. */
  onNewMessage: () => void
}) {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const insets = useSafeAreaInsets()
  const bottomGap = parseNumber(useCSSVariable("--density-16"), 16)
  const indent = useAvatarIndent()
  const { width, onLayout } = useContentWidth()
  // The website's container: the column less its padding.
  const column: MailThreadColumn = {
    isMedium: reaches(width, "md"),
    isLarge: reaches(width, "lg"),
  }
  // Folding is about what was here when the thread opened: the latest message
  // and anything that arrives or is sent afterwards stay open.
  const [foldedIds, setFoldedIds] = React.useState(() =>
    thread.messages.slice(0, -1).map(({ id }) => id)
  )
  const messageCount = React.useRef(thread.messages.length)
  const { length } = thread.messages
  React.useEffect(() => {
    const hasNew = length > messageCount.current
    messageCount.current = length
    if (hasNew) onNewMessage()
  }, [length, onNewMessage])

  const latest = thread.messages.at(-1)
  if (!latest) return null

  const draft = replyDraft ?? EMPTY_REPLY
  const replyIds = getReplyRecipientIds(latest, "reply")
  const replyAllIds = getReplyRecipientIds(latest, "replyAll")
  const getNames = (ids: string[]) =>
    ids.map((id) => findContact(contacts, id)?.name ?? "").join(", ")
  const [recipientId = ME] = replyIds
  const recipient = findContact(contacts, recipientId)
  const labels = MAIL_LABELS.filter(({ id }) => thread.labels.includes(id))
  const isDraft = thread.box === "drafts"
  const noteIndent = column.isMedium ? indent : 0

  return (
    <View
      className="w-full max-w-3xl gap-(--density-gap-24) self-center px-(--density-16) pt-(--density-12) md:px-(--density-gap-24)"
      // The reply clears a phone's home indicator, as the website's does.
      style={{
        paddingBottom: isPhone ? Math.max(bottomGap, insets.bottom) : bottomGap,
      }}
    >
      <View onLayout={onLayout} className="gap-(--density-6)">
        <View className="flex-row items-start gap-(--density-8)">
          <AppShellPageTitle className="min-w-0 flex-1">
            {thread.subject}
          </AppShellPageTitle>
          <MailIconButton
            label="Star"
            isPressed={thread.isStarred}
            onPress={onStar}
            className="-me-(--density-6)"
          >
            {thread.isStarred ? (
              <TextStyle className="text-foreground">
                <MailFilledStar />
              </TextStyle>
            ) : (
              <mailIcons.star />
            )}
          </MailIconButton>
        </View>
        {labels.length > 0 || isDraft || thread.snoozedUntil !== undefined ? (
          <View className="flex-row flex-wrap items-center gap-x-(--density-12) gap-y-(--density-6)">
            {isDraft ? <Badge variant="outline">Draft</Badge> : null}
            {thread.snoozedUntil !== undefined ? (
              <Badge variant="info">
                {`Snoozed until ${formatSnoozedUntil(thread.snoozedUntil, now, timeFormat)}`}
              </Badge>
            ) : null}
            {labels.map(({ id, name }) => (
              <View
                key={id}
                className="flex-row items-center gap-(--density-6)"
              >
                <MailLabelMark id={id} />
                <Text variant="sm" tone="muted">
                  {name}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <View className="gap-(--density-8)">
        {thread.messages.map((message, index) => {
          const props = { message, contacts, now, timeFormat, column }
          if (foldedIds.includes(message.id)) {
            return (
              <MailCollapsedMessage
                key={message.id}
                {...props}
                onExpand={() =>
                  setFoldedIds((ids) => ids.filter((id) => id !== message.id))
                }
              />
            )
          }
          return (
            <View
              key={message.id}
              className={index < length - 1 ? "pb-(--density-16)" : undefined}
            >
              <MailOpenMessage
                {...props}
                onCollapse={
                  length > 1
                    ? () => setFoldedIds((ids) => [...ids, message.id])
                    : undefined
                }
                onDownload={onDownload}
              />
            </View>
          )
        })}
      </View>
      {isDraft ? (
        <View className="items-start" style={{ paddingStart: noteIndent }}>
          <Button onPress={onEditDraft}>
            <mailIcons.edit />
            Continue writing
          </Button>
        </View>
      ) : thread.box === "trash" ? (
        <ClosedThreadNote
          text="This conversation is in Trash."
          action="Move to inbox"
          indent={noteIndent}
          onAction={onMoveToInbox}
        />
      ) : thread.box === "spam" ? (
        <ClosedThreadNote
          text="Reported as spam. Don't open links or files in it."
          action="Not spam"
          indent={noteIndent}
          onAction={onMoveToInbox}
        />
      ) : (
        <View className="flex-row items-start gap-(--density-10)">
          {column.isMedium ? (
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              className="shrink-0 pt-(--density-6)"
            >
              <MailAvatar contact={findContact(contacts, ME)} />
            </View>
          ) : null}
          <MailReplyBox
            inputRef={replyRef}
            recipient={getShortName(recipient)}
            replyAllCount={replyAllIds.length}
            recipients={getNames(
              draft.mode === "replyAll" ? replyAllIds : replyIds
            )}
            draft={draft}
            onDraftChange={onReplyDraftChange}
            onSend={onReply}
            onForward={onForward}
          />
        </View>
      )}
    </View>
  )
}
