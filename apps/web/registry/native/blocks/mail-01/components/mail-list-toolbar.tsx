import * as React from "react"
import { type TextInput, View } from "react-native"

import {
  type MailThreadMove,
  type SnoozeOption,
} from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import {
  MailFilterList,
  MailIconButton,
  MailMenuButton,
  type MailMenuGroup,
} from "@/registry/native/blocks/mail-01/components/mail-controls"
import { mailIcons } from "@/registry/native/blocks/mail-01/components/mail-icons"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Checkbox } from "@/registry/native/ui/checkbox"
import { InputSearch } from "@/registry/native/ui/input-group"
import { Text } from "@/registry/native/ui/text"

export type MailBulkAction =
  "archive" | "moveToInbox" | "delete" | "markRead" | "markUnread"

/** "Snooze until" as a menu's rows, for the toolbar and the open thread. */
export function getSnoozeMenu(
  options: SnoozeOption[],
  onSnooze: (until: number) => void
): MailMenuGroup[] {
  return [
    {
      id: "snooze",
      label: "Snooze until",
      entries: options.map(({ id, label, detail, until }) => ({
        id,
        label,
        detail,
        icon: mailIcons.snooze,
        onSelect: () => onSnooze(until),
      })),
    },
  ]
}

export type MailSelection = {
  selectedCount: number
  isAllSelected: boolean
  areSelectedRead: boolean
  /** What every selected conversation can do. */
  moves: MailThreadMove[]
  snoozeOptions: SnoozeOption[]
  onSelectAll: (isSelected: boolean) => void
  onClearSelection: () => void
  onBulkAction: (action: MailBulkAction) => void
  onSnooze: (until: number) => void
}

function SelectionBar({
  selectedCount,
  isAllSelected,
  areSelectedRead,
  moves,
  snoozeOptions,
  onSelectAll,
  onClearSelection,
  onBulkAction,
  onSnooze,
}: MailSelection) {
  const { size } = useAppShell()
  return (
    <>
      {/* In the avatars' column, as each row's checkbox is. */}
      <View className="size-(--density-32) shrink-0 items-center justify-center">
        <Checkbox
          checked={isAllSelected}
          indeterminate={!isAllSelected}
          onCheckedChange={onSelectAll}
          accessibilityLabel="Select all conversations"
        />
      </View>
      <Text
        weight="medium"
        tabular
        numberOfLines={1}
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${selectedCount} selected`}
        className="min-w-0 shrink"
      >
        {size === "phone" ? selectedCount : `${selectedCount} selected`}
      </Text>
      <View className="ms-auto -me-(--density-6) shrink-0 flex-row items-center">
        {moves.includes("archive") ? (
          <MailIconButton
            label="Archive"
            onPress={() => onBulkAction("archive")}
          >
            <mailIcons.archive />
          </MailIconButton>
        ) : null}
        {moves.includes("moveToInbox") ? (
          <MailIconButton
            label="Move to inbox"
            onPress={() => onBulkAction("moveToInbox")}
          >
            <mailIcons.inbox />
          </MailIconButton>
        ) : null}
        {moves.includes("delete") ? (
          <MailIconButton label="Delete" onPress={() => onBulkAction("delete")}>
            <mailIcons.trash />
          </MailIconButton>
        ) : null}
        <MailIconButton
          label={areSelectedRead ? "Mark as unread" : "Mark as read"}
          onPress={() =>
            onBulkAction(areSelectedRead ? "markUnread" : "markRead")
          }
        >
          {areSelectedRead ? <mailIcons.unread /> : <mailIcons.read />}
        </MailIconButton>
        {moves.includes("snooze") ? (
          <MailMenuButton
            label="Snooze"
            icon={mailIcons.snooze}
            groups={getSnoozeMenu(snoozeOptions, onSnooze)}
          />
        ) : null}
        <MailIconButton label="Clear selection" onPress={onClearSelection}>
          <mailIcons.close />
        </MailIconButton>
      </View>
    </>
  )
}

/**
 * What the list shows: a search and one of three filters or, while rows are
 * selected, how many there are and what can be done to them.
 */
export function MailListToolbar({
  searchRef,
  query,
  onQueryChange,
  selection,
}: {
  searchRef: React.RefObject<React.ComponentRef<typeof TextInput> | null>
  query: string
  onQueryChange: (query: string) => void
  /** While nothing is selected, null. */
  selection: MailSelection | null
}) {
  return (
    <View className="shrink-0 gap-(--density-8) px-(--density-16) pb-(--density-8)">
      <View accessibilityRole="search">
        <InputSearch
          ref={searchRef}
          accessibilityLabel="Search mail"
          placeholder="Search mail"
          value={query}
          onValueChange={onQueryChange}
          returnKeyType="search"
        />
      </View>
      <View className="flex-row items-center gap-(--density-10)">
        {selection ? <SelectionBar {...selection} /> : <MailFilterList />}
      </View>
    </View>
  )
}
