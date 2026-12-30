// What floats over the foot of a board: what went wrong or can be undone, and
// what can be done to the cards picked.
import * as React from "react"
import {
  CircleAlertIcon,
  TriangleAlertIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  type KanbanController,
  useKanbanPart,
} from "@/registry/fabricator/shared/hooks/use-kanban"
import {
  type CommandView,
  getCommandMenu,
} from "@/registry/fabricator/shared/lib/command-set"
import { useKanbanFrame } from "@/registry/native/lib/kanban-frame"
import { Button } from "@/registry/native/ui/button"
import {
  getKanbanChoiceItems,
  getKanbanCommandIcon,
  getKanbanMoveItems,
  KanbanSheetButton,
} from "@/registry/native/ui/kanban-actions"
import { Text } from "@/registry/native/ui/text"

type KanbanPartProps<Item> = {
  /** The board around it, by default. */
  board?: KanbanController<Item>
}

/** Holds messages and bars over the foot of the board, clear of its cards. */
function KanbanFloats({
  className,
  style,
  ...props
}: React.ComponentProps<typeof View>) {
  const { bottomInset } = useKanbanFrame()
  return (
    <View
      pointerEvents="box-none"
      data-slot="kanban-floats"
      className={cn(
        "cn-kanban-floats absolute inset-x-0 bottom-0 items-center",
        className
      )}
      style={[bottomInset > 0 && { bottom: bottomInset }, style]}
      {...props}
    />
  )
}

/** One command of the selection bar, as a button or a menu. */
function KanbanSelectionCommand<Item>({
  board,
  command,
}: {
  board: KanbanController<Item>
  command: CommandView
}) {
  const { labels } = board
  const { id, items, canRun } = command
  const icon = command.icon ?? getKanbanCommandIcon(id)
  const details = { source: "button", surface: "selection-bar" } as const
  const ids = [...board.selectedIds].filter((entry) => board.byId.has(entry))
  const isMove = id === "move" && !items
  const isEdit = id === "edit" && !items
  // A phone has room for icons; a command without one keeps its text.
  const content = icon ?? <Text>{command.label}</Text>
  const size = icon ? "icon" : "sm"
  if (isMove || isEdit || items) {
    // The names of ours say what they are about, and an app's own are kept.
    const name =
      isMove && command.label === labels.moveTo
        ? labels.moveSelected
        : isEdit && command.label === labels.edit
          ? labels.editSelected
          : command.label
    return (
      <KanbanSheetButton
        label={name}
        size={size}
        groups={
          items
            ? getCommandMenu(items, (entry) => board.runCommand(entry, details))
            : [
                {
                  id,
                  items: isMove
                    ? getKanbanMoveItems(board, ids)
                    : getKanbanChoiceItems(board, ids),
                },
              ]
        }
      >
        {content}
      </KanbanSheetButton>
    )
  }
  return (
    <Button
      variant="ghost"
      size={size}
      disabled={!canRun}
      accessibilityLabel={command.label}
      accessibilityState={
        command.isToggle ? { selected: command.isActive } : undefined
      }
      onPress={() => board.runCommand(id, details)}
    >
      {content}
    </Button>
  )
}

/** What can be done to the cards picked, while any are. */
function KanbanSelectionBar<Item>({
  board: ownBoard,
  className,
  children,
  ...props
}: KanbanPartProps<Item> &
  Omit<React.ComponentProps<typeof View>, "children"> & {
    /** Your own buttons, before the ones that remove cards. */
    children?: React.ReactNode
  }) {
  const board = useKanbanPart("KanbanSelectionBar", ownBoard)
  const count = [...board.selectedIds].filter((id) => board.byId.has(id)).length
  if (!count) return null
  const { labels } = board
  const commands = board.getCommands("selection-bar", {
    source: "button",
    surface: "selection-bar",
  })
  const isDanger = ({ variant }: CommandView) => variant === "destructive"
  const clear = board.getCommand("clear-selection")
  return (
    <View
      accessibilityLabel={labels.selectedCards}
      data-slot="kanban-selection-bar"
      className={cn(
        "cn-kanban-selection-bar cn-kanban-float flex-row items-center",
        className
      )}
      {...props}
    >
      <Text numberOfLines={1} className="cn-kanban-selection-count">
        {labels.selected(board.formatCount(count))}
      </Text>
      {commands
        .filter((command) => !isDanger(command))
        .map((command) => (
          <KanbanSelectionCommand
            key={command.id}
            board={board}
            command={command}
          />
        ))}
      {children}
      {commands.filter(isDanger).map((command) => (
        <KanbanSelectionCommand
          key={command.id}
          board={board}
          command={command}
        />
      ))}
      {clear && (
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel={clear.label}
          onPress={() =>
            board.runCommand("clear-selection", { source: "button" })
          }
        >
          {clear.icon ?? getKanbanCommandIcon("clear-selection")}
        </Button>
      )}
    </View>
  )
}

/** One line at the foot of the board: what went wrong, or what can be undone. */
function KanbanNotices<Item>({
  board: ownBoard,
  duration = 6000,
}: KanbanPartProps<Item> & {
  /**
   * How long a message stays, in milliseconds. `Infinity` keeps it until it's
   * dismissed, as a failed save always is.
   */
  duration?: number
}) {
  const board = useKanbanPart("KanbanNotices", ownBoard)
  const { moveError, notice, failure, dismissMoveError, dismissNotice } = board
  const { labels } = board
  const noticeId = notice?.id
  React.useEffect(() => {
    if ((!moveError && noticeId === undefined) || !Number.isFinite(duration))
      return
    const timer = setTimeout(() => {
      if (moveError) dismissMoveError()
      else dismissNotice()
    }, duration)
    return () => clearTimeout(timer)
  }, [duration, moveError, noticeId, dismissMoveError, dismissNotice])
  const [destructive, warning] = useCSSVariable(["--destructive", "--warning"])

  if (failure)
    return (
      <View
        data-slot="kanban-error"
        className="cn-kanban-notice cn-kanban-float flex-row items-center"
      >
        <CircleAlertIcon size={18} color={String(destructive)} />
        <Text
          accessibilityRole="alert"
          className="cn-kanban-notice-text shrink"
        >
          {failure.message}
        </Text>
        <Button variant="outline" size="sm" onPress={board.retryChange}>
          {labels.retry}
        </Button>
        <Button variant="ghost" size="sm" onPress={board.dismissFailure}>
          {labels.dismiss}
        </Button>
      </View>
    )
  if (moveError)
    return (
      <View
        data-slot="kanban-move-error"
        className="cn-kanban-notice cn-kanban-float flex-row items-center"
      >
        <TriangleAlertIcon size={18} color={String(warning)} />
        <Text
          accessibilityLiveRegion="polite"
          className="cn-kanban-notice-text shrink"
        >
          {moveError}
        </Text>
        <Button
          variant="ghost"
          size="icon-sm"
          accessibilityLabel={labels.dismiss}
          onPress={dismissMoveError}
        >
          <XIcon />
        </Button>
      </View>
    )
  if (!notice) return null
  const { action } = notice
  return (
    <View
      data-slot="kanban-notice"
      className="cn-kanban-notice cn-kanban-float flex-row items-center"
    >
      <Text numberOfLines={2} className="cn-kanban-notice-text shrink">
        {notice.message}
      </Text>
      {action && (
        <Button
          variant="ghost"
          size="sm"
          onPress={() => {
            action.run()
            dismissNotice()
          }}
        >
          {getKanbanCommandIcon("undo")}
          {action.label}
        </Button>
      )}
    </View>
  )
}

export { KanbanFloats, KanbanNotices, KanbanSelectionBar }
