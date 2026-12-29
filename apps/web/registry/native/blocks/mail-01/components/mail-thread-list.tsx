// The threads. A press opens one; a long press starts picking, as the
// website's checkboxes do under a pointer, and while rows are picked a press
// picks another. Each avatar turns into its row's checkbox while picking, and
// pressing an avatar picks its row at any time. There is no pointer to hover,
// so the website's row shortcuts (star, archive, delete, read) are the open
// thread's header here, as they are by touch on the website.
import * as React from "react"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { MAIL_LABELS } from "@/registry/bases/__base__/blocks/mail-01/lib/mail-data"
import {
  findContact,
  formatMailTime,
  formatSnoozedUntil,
  getLatestAt,
  getParticipants,
  getSnippet,
  type MailContact,
  type MailReplyDraft,
  type MailThread,
  ME,
  type TimeFormat,
} from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import { MailAvatar } from "@/registry/native/blocks/mail-01/components/mail-avatar"
import { MailFilledStar } from "@/registry/native/blocks/mail-01/components/mail-controls"
import { mailIcons } from "@/registry/native/blocks/mail-01/components/mail-icons"
import { MailLabelMark } from "@/registry/native/blocks/mail-01/components/mail-sidebar"
import { FluidHoverList, useFluidRow } from "@/registry/native/lib/fluid-hover"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Checkbox } from "@/registry/native/ui/checkbox"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text, TextStyle } from "@/registry/native/ui/text"

type ListProps = {
  threads: MailThread[]
  contacts: MailContact[]
  replyDrafts: Record<string, MailReplyDraft>
  /** The thread shown beside the list; null where the list is the screen. */
  openId: string | null
  selectedIds: string[]
  now: number
  timeFormat: TimeFormat
  /** A press opens it, which on a phone leaves the list. */
  onOpen: (id: string) => void
  onToggleSelected: (id: string) => void
}

function getSenderLabel({
  isDraft,
  isFromMe,
  recipient,
  participants,
}: {
  isDraft: boolean
  isFromMe: boolean
  recipient: string | undefined
  participants: string
}) {
  if (isDraft) return recipient ? `Draft to ${recipient}` : "Draft"
  if (isFromMe) return `To ${recipient ?? "me"}`
  return participants
}

/** "tomorrow, 8:00 AM" at the start of a line. */
function capitalize(text: string) {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`
}

function ThreadRow({
  thread,
  contacts,
  replyDraft,
  isChecked,
  isSelecting,
  now,
  timeFormat,
  onOpen,
  onToggleSelected,
}: Pick<
  ListProps,
  "contacts" | "now" | "timeFormat" | "onOpen" | "onToggleSelected"
> & {
  thread: MailThread
  replyDraft: MailReplyDraft | undefined
  isChecked: boolean
  isSelecting: boolean
}) {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const [iconToken, slopToken] = useCSSVariable([
    "--density-icon-14",
    "--density-6",
  ])
  const smallIcon = parseNumber(iconToken, 14)
  const press = () =>
    isSelecting ? onToggleSelected(thread.id) : onOpen(thread.id)
  const { rowProps } = useFluidRow({ itemKey: thread.id, onActivate: press })

  // The picture is the last person who wrote other than you; mail only
  // you wrote shows who it went to.
  const lastFromOthers = thread.messages.findLast(({ fromId }) => fromId !== ME)
  const isFromMe = lastFromOthers === undefined
  const contact = findContact(
    contacts,
    lastFromOthers?.fromId ?? thread.messages.at(-1)?.toIds[0] ?? ME
  )
  const participants = getParticipants(thread, contacts)
  const hasAttachments = thread.messages.some(
    ({ attachments }) => (attachments?.length ?? 0) > 0
  )
  const sender = getSenderLabel({
    isDraft: thread.box === "drafts",
    isFromMe,
    recipient: thread.messages.at(-1)?.toIds.length ? contact?.name : undefined,
    participants: participants.label,
  })
  const draftText = replyDraft?.body.trim()
  const snippet = draftText ? `Draft: ${draftText}` : getSnippet(thread)
  const labels = MAIL_LABELS.filter(({ id }) => thread.labels.includes(id))
  const time =
    thread.snoozedUntil === undefined
      ? formatMailTime(getLatestAt(thread), now, timeFormat)
      : capitalize(formatSnoozedUntil(thread.snoozedUntil, now, timeFormat))

  // One stop for a screen reader, in the order the website's row reads.
  const label = [
    thread.isUnread ? "Unread" : undefined,
    sender,
    participants.count > 1 ? `${participants.count} messages` : undefined,
    hasAttachments ? "has attachments" : undefined,
    thread.snoozedUntil === undefined ? time : `Snoozed until ${time}`,
    `${thread.subject}. ${snippet}`,
    labels.length > 0
      ? `labelled ${labels.map(({ name }) => name).join(", ")}`
      : undefined,
    thread.isStarred ? "starred" : undefined,
  ]
    .filter(Boolean)
    .join(", ")

  return (
    <Pressable
      role="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isChecked }}
      accessibilityHint={isSelecting ? undefined : "Hold to select"}
      accessibilityActions={[
        {
          name: "select",
          label: isChecked ? "Deselect" : "Select",
        },
      ]}
      onAccessibilityAction={() => onToggleSelected(thread.id)}
      {...rowProps}
      onPress={press}
      onLongPress={() => onToggleSelected(thread.id)}
      className={cn(
        "relative flex-row items-center gap-(--density-10) rounded-(--radius-control) px-(--density-10) py-(--density-8)",
        isChecked && "bg-hover"
      )}
    >
      {thread.isUnread ? (
        <View aria-hidden className="absolute inset-y-0 start-0 justify-center">
          <View className="size-(--density-6) rounded-full bg-primary-mark" />
        </View>
      ) : null}
      {/* The avatar picks its row; while rows are picked, it's a checkbox. */}
      <Pressable
        accessible={false}
        onPress={() => onToggleSelected(thread.id)}
        hitSlop={parseNumber(slopToken, 6)}
        className="size-(--density-32) shrink-0 items-center justify-center"
      >
        {isSelecting ? (
          <Checkbox
            accessible={false}
            checked={isChecked}
            onCheckedChange={() => onToggleSelected(thread.id)}
          />
        ) : (
          <MailAvatar contact={contact} />
        )}
      </Pressable>
      <View className="min-w-0 flex-1 gap-(--density-2)">
        <View className="min-w-0 flex-row items-center gap-(--density-6)">
          <Text
            numberOfLines={1}
            weight={thread.isUnread ? "medium" : "regular"}
            className="min-w-0 shrink"
          >
            {sender}
          </Text>
          {participants.count > 1 ? (
            <Text variant="sm" tone="muted" tabular className="shrink-0">
              {participants.count}
            </Text>
          ) : null}
          <View className="ms-auto shrink-0 flex-row items-center gap-(--density-6) ps-(--density-8)">
            {hasAttachments ? (
              <TextStyle className="text-muted-foreground">
                <mailIcons.attach size={smallIcon} />
              </TextStyle>
            ) : null}
            <Text
              variant="sm"
              tone={thread.isUnread ? "default" : "muted"}
              tabular
              numberOfLines={1}
            >
              {time}
            </Text>
          </View>
        </View>
        <View
          className={cn(
            "min-w-0 flex-row gap-(--density-8)",
            isPhone ? "items-end" : "items-center"
          )}
        >
          {/* On a phone a subject is read here, so it gets a second line. */}
          <Text
            tone="muted"
            numberOfLines={isPhone ? 2 : 1}
            className="min-w-0 flex-1"
          >
            <Text
              weight={thread.isUnread ? "medium" : "regular"}
              className="text-foreground"
            >
              {thread.subject}
            </Text>{" "}
            {draftText ? (
              <>
                <Text className="text-foreground">Draft:</Text> {draftText}
              </>
            ) : (
              snippet
            )}
          </Text>
          {labels.length > 0 ? (
            <View
              aria-hidden
              className="shrink-0 flex-row items-center gap-(--density-4) py-(--density-4)"
            >
              {labels.map(({ id }) => (
                <MailLabelMark key={id} id={id} />
              ))}
            </View>
          ) : null}
          {thread.isStarred ? (
            <View aria-hidden className="shrink-0 py-(--density-2)">
              <TextStyle className="text-foreground">
                <MailFilledStar size={smallIcon} />
              </TextStyle>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  )
}

/**
 * The threads, newest first. The open one is selected, and one highlight
 * glides to the row under a finger.
 */
export function MailThreadList({
  threads,
  replyDrafts,
  openId,
  selectedIds,
  ...rowProps
}: ListProps) {
  const isSelecting = selectedIds.length > 0
  return (
    <FluidHoverList
      // A long press picks rows here, so a hold doesn't drag the highlight.
      track="none"
      selected={openId ?? undefined}
      aria-label="Conversations"
      className="gap-px"
    >
      {threads.map((thread) => (
        <ThreadRow
          key={thread.id}
          thread={thread}
          replyDraft={replyDrafts[thread.id]}
          isChecked={selectedIds.includes(thread.id)}
          isSelecting={isSelecting}
          {...rowProps}
        />
      ))}
    </FluidHoverList>
  )
}

const SKELETON_ROWS = 8

/**
 * The list while an account's mail loads: a block in each row's place. The
 * row's lines are there and empty, so it is as tall as they are at any text
 * size.
 */
export function MailThreadListSkeleton() {
  const { size } = useAppShell()
  return (
    <View
      accessible
      role="progressbar"
      accessibilityLabel="Loading mail"
      className="gap-px"
    >
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <View key={index} className="gap-(--density-2) py-(--density-8)">
          <Text> </Text>
          <Text>{size === "phone" ? " \n " : " "}</Text>
          <Skeleton className="absolute inset-x-(--density-10) inset-y-(--density-4) rounded-(--radius-control)" />
        </View>
      ))}
    </View>
  )
}
