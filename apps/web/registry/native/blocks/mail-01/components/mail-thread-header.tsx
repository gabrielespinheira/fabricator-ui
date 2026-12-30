import * as React from "react"
import { View } from "react-native"

import {
  canApplyMailAction,
  type MailThread,
  type SnoozeOption,
} from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import {
  MailIconButton,
  MailMenuButton,
  type MailMenuGroup,
} from "@/registry/native/blocks/mail-01/components/mail-controls"
import { mailIcons } from "@/registry/native/blocks/mail-01/components/mail-icons"
import { getSnoozeMenu } from "@/registry/native/blocks/mail-01/components/mail-list-toolbar"
import { Text } from "@/registry/native/ui/text"

export type MailThreadAction =
  "archive" | "delete" | "toggleUnread" | "spam" | "moveToInbox" | "toggleStar"

function getMoreMenu(
  thread: MailThread,
  {
    onAction,
    onReplyAll,
    onForward,
  }: {
    onAction: (action: MailThreadAction) => void
    onReplyAll?: () => void
    onForward: () => void
  }
): MailMenuGroup[] {
  const writing: MailMenuGroup = {
    id: "write",
    entries: [
      ...(onReplyAll
        ? [
            {
              id: "reply-all",
              label: "Reply all",
              icon: mailIcons.replyAll,
              onSelect: onReplyAll,
            },
          ]
        : []),
      {
        id: "forward",
        label: "Forward",
        icon: mailIcons.forward,
        onSelect: onForward,
      },
    ],
  }
  const moving: MailMenuGroup = {
    id: "move",
    entries: [
      {
        id: "star",
        label: thread.isStarred ? "Remove star" : "Star",
        icon: mailIcons.star,
        onSelect: () => onAction("toggleStar"),
      },
      ...(canApplyMailAction(thread, "moveToInbox")
        ? [
            {
              id: "inbox",
              label: thread.box === "spam" ? "Not spam" : "Move to inbox",
              icon: mailIcons.inbox,
              onSelect: () => onAction("moveToInbox"),
            },
          ]
        : []),
      ...(canApplyMailAction(thread, "spam")
        ? [
            {
              id: "spam",
              label: "Report spam",
              icon: mailIcons.spam,
              onSelect: () => onAction("spam"),
            },
          ]
        : []),
    ],
  }
  return thread.box === "drafts" ? [moving] : [writing, moving]
}

/** What can be done with the open thread, and the way to the ones around it. */
export function MailThreadHeader({
  thread,
  position,
  isPhone,
  snoozeOptions,
  onAction,
  onSnooze,
  onReplyAll,
  onForward,
  onMove,
}: {
  thread: MailThread
  position: { place: number; total: number } | null
  isPhone: boolean
  snoozeOptions: SnoozeOption[]
  onAction: (action: MailThreadAction) => void
  onSnooze: (until: number) => void
  onReplyAll?: () => void
  onForward: () => void
  onMove: (direction: "next" | "previous") => void
}) {
  return (
    <>
      <View className="shrink-0 flex-row items-center">
        {canApplyMailAction(thread, "archive") ? (
          <MailIconButton label="Archive" onPress={() => onAction("archive")}>
            <mailIcons.archive />
          </MailIconButton>
        ) : null}
        {canApplyMailAction(thread, "delete") ? (
          <MailIconButton label="Delete" onPress={() => onAction("delete")}>
            <mailIcons.trash />
          </MailIconButton>
        ) : null}
        <MailIconButton
          label={thread.isUnread ? "Mark as read" : "Mark as unread"}
          onPress={() => onAction("toggleUnread")}
        >
          {thread.isUnread ? <mailIcons.read /> : <mailIcons.unread />}
        </MailIconButton>
        {canApplyMailAction(thread, "snooze") ? (
          <MailMenuButton
            label="Snooze"
            icon={mailIcons.snooze}
            align="start"
            groups={getSnoozeMenu(snoozeOptions, onSnooze)}
          />
        ) : null}
      </View>
      <View className="ms-auto shrink-0 flex-row items-center">
        {position && !isPhone ? (
          <>
            <Text
              variant="sm"
              tone="muted"
              tabular
              className="pe-(--density-8)"
            >
              {position.place} of {position.total}
            </Text>
            <MailIconButton
              label="Previous conversation"
              isDisabled={position.place === 1}
              onPress={() => onMove("previous")}
            >
              <mailIcons.previous />
            </MailIconButton>
            <MailIconButton
              label="Next conversation"
              isDisabled={position.place === position.total}
              onPress={() => onMove("next")}
            >
              <mailIcons.next />
            </MailIconButton>
          </>
        ) : null}
        <MailMenuButton
          label="More actions"
          icon={mailIcons.more}
          groups={getMoreMenu(thread, { onAction, onReplyAll, onForward })}
        />
      </View>
    </>
  )
}
