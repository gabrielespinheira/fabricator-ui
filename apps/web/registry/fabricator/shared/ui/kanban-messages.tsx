"use client"

// What floats over the foot of a board: what went wrong or can be undone, and
// what can be done to the cards picked.
import * as React from "react"
import { cn } from "cn"

import {
  type KanbanController,
  useKanbanPart,
} from "@/registry/bases/__base__/hooks/use-kanban"
import {
  type CommandView,
  getCommandMenu,
} from "@/registry/bases/__base__/lib/command-set"
import { Button } from "@/registry/bases/__base__/ui/button"
import { ControlMenu } from "@/registry/bases/__base__/ui/control-menu"
import {
  getKanbanChoiceItems,
  getKanbanCommandIcon,
  getKanbanMoveItems,
} from "@/registry/bases/__base__/ui/kanban-actions"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type KanbanPartProps<Item> = {
  /** The board around it, by default. */
  board?: KanbanController<Item>
}

/** Holds messages and bars over the foot of the board, clear of its cards. */
function KanbanFloats({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="kanban-floats"
      className={cn(
        "cn-kanban-floats pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center",
        className
      )}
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
  const { id, items, variant, canRun } = command
  const icon = command.icon ?? getKanbanCommandIcon(id)
  const details = { source: "button", surface: "selection-bar" } as const
  const ids = [...board.selectedIds].filter((entry) => board.byId.has(entry))
  // Our words are shorter here, and an app's own are kept.
  const isMove = id === "move" && !items
  const isEdit = id === "edit" && !items
  if (isMove || isEdit || items) {
    const isOurs =
      command.label === (id === "move" ? labels.moveTo : labels.edit)
    const text = isMove && isOurs ? labels.move : command.label
    const name = isMove ? labels.moveSelected : labels.editSelected
    return (
      <ControlMenu
        label={(isMove || isEdit) && isOurs ? name : text}
        variant="ghost"
        size="sm"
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
        {icon}
        {text}
      </ControlMenu>
    )
  }
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={!canRun}
      aria-pressed={command.isToggle ? command.isActive : undefined}
      className={cn(variant === "destructive" && "cn-kanban-selection-delete")}
      onClick={() => board.runCommand(id, details)}
    >
      {icon}
      {command.label}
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
  Omit<React.ComponentProps<"div">, "children"> & {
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
    <div
      role="toolbar"
      aria-label={labels.selectedCards}
      data-slot="kanban-selection-bar"
      className={cn(
        "cn-kanban-selection-bar cn-kanban-float flex max-w-full items-center",
        className
      )}
      {...props}
    >
      <span role="status" className="cn-kanban-selection-count tabular-nums">
        {labels.selected(board.formatCount(count))}
      </span>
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
          size="icon-xs"
          aria-label={clear.label}
          onClick={() =>
            board.runCommand("clear-selection", { source: "button" })
          }
        >
          {clear.icon ?? getKanbanCommandIcon("clear-selection")}
        </Button>
      )}
    </div>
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

  if (failure)
    return (
      <div
        data-slot="kanban-error"
        data-tone="error"
        className="cn-kanban-notice cn-kanban-float flex max-w-full items-center"
      >
        <IconPlaceholder
          lucide="CircleAlertIcon"
          tabler="IconExclamationCircle"
          hugeicons="AlertCircleIcon"
          phosphor="WarningCircleIcon"
          remixicon="RiErrorWarningLine"
        />
        <p role="alert" className="min-w-0 flex-1">
          {failure.message}
        </p>
        <Button variant="outline" size="sm" onClick={board.retryChange}>
          {labels.retry}
        </Button>
        <Button variant="ghost" size="sm" onClick={board.dismissFailure}>
          {labels.dismiss}
        </Button>
      </div>
    )
  if (moveError)
    return (
      <div
        data-slot="kanban-move-error"
        data-tone="warning"
        className="cn-kanban-notice cn-kanban-float flex max-w-full items-center"
      >
        <IconPlaceholder
          lucide="TriangleAlertIcon"
          tabler="IconAlertTriangle"
          hugeicons="Alert02Icon"
          phosphor="WarningIcon"
          remixicon="RiErrorWarningLine"
        />
        <p role="status" className="min-w-0 flex-1">
          {moveError}
        </p>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={labels.dismiss}
          onClick={dismissMoveError}
        >
          {getKanbanCommandIcon("clear-selection")}
        </Button>
      </div>
    )
  if (!notice) return null
  const { action } = notice
  return (
    <div
      data-slot="kanban-notice"
      className="cn-kanban-notice cn-kanban-float flex max-w-full items-center"
    >
      <p className="min-w-0 flex-1">{notice.message}</p>
      {action && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            action.run()
            dismissNotice()
          }}
        >
          {getKanbanCommandIcon("undo")}
          {action.label}
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={labels.dismiss}
        onClick={() => dismissNotice()}
      >
        {getKanbanCommandIcon("clear-selection")}
      </Button>
    </div>
  )
}

export { KanbanFloats, KanbanNotices, KanbanSelectionBar }
