"use client"

// A Data Table's commands as buttons and menus: the icon of each one we ship,
// the rows of a panel, the menu that every row shares, and the button that
// opens it.
import * as React from "react"
import { type Row, type RowData } from "@tanstack/react-table"
import { cn } from "cn"

import { type DataTableFeatures } from "@/registry/bases/__base__/hooks/use-data-table"
import {
  type CommandView,
  getCommandMenu,
} from "@/registry/bases/__base__/lib/command-set"
import { Button } from "@/registry/bases/__base__/ui/button"
import { ControlMenu } from "@/registry/bases/__base__/ui/control-menu"
import {
  type DataTableTable,
  formatCount,
  getLabels,
  useDataTableRowScope,
} from "@/registry/bases/__base__/ui/data-table-context"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** The icon of a command of ours; `isOn` for one that takes itself back. */
function getDataTableCommandIcon(id: string, isOn = false): React.ReactNode {
  switch (id) {
    case "sort-ascending":
      return (
        <IconPlaceholder
          lucide="ArrowUpIcon"
          tabler="IconArrowUp"
          hugeicons="ArrowUp01Icon"
          phosphor="ArrowUpIcon"
          remixicon="RiArrowUpLine"
        />
      )
    case "sort-descending":
      return (
        <IconPlaceholder
          lucide="ArrowDownIcon"
          tabler="IconArrowDown"
          hugeicons="ArrowDown01Icon"
          phosphor="ArrowDownIcon"
          remixicon="RiArrowDownLine"
        />
      )
    case "move-left":
      return (
        <IconPlaceholder
          lucide="ArrowLeftIcon"
          tabler="IconArrowLeft"
          hugeicons="ArrowLeft01Icon"
          phosphor="ArrowLeftIcon"
          remixicon="RiArrowLeftLine"
        />
      )
    case "move-right":
      return (
        <IconPlaceholder
          lucide="ArrowRightIcon"
          tabler="IconArrowRight"
          hugeicons="ArrowRight01Icon"
          phosphor="ArrowRightIcon"
          remixicon="RiArrowRightLine"
        />
      )
    case "pin":
      return isOn ? (
        <IconPlaceholder
          lucide="PinOffIcon"
          tabler="IconPinnedOff"
          hugeicons="PinOffIcon"
          phosphor="PushPinSlashIcon"
          remixicon="RiUnpinLine"
        />
      ) : (
        <IconPlaceholder
          lucide="PinIcon"
          tabler="IconPin"
          hugeicons="PinIcon"
          phosphor="PushPinIcon"
          remixicon="RiPushpinLine"
        />
      )
    case "hide":
    case "hide-group":
      return (
        <IconPlaceholder
          lucide="EyeOffIcon"
          tabler="IconEyeClosed"
          hugeicons="ViewOffIcon"
          phosphor="EyeSlashIcon"
          remixicon="RiEyeOffLine"
        />
      )
    case "open-row":
      return (
        <IconPlaceholder
          lucide="ArrowUpRightIcon"
          tabler="IconArrowUpRight"
          hugeicons="ArrowUpRight01Icon"
          phosphor="ArrowUpRightIcon"
          remixicon="RiArrowRightUpLine"
        />
      )
    case "group":
      return (
        <IconPlaceholder
          lucide="Rows3Icon"
          tabler="IconLayoutRows"
          hugeicons="LayoutThreeRowIcon"
          phosphor="RowsIcon"
          remixicon="RiLayoutRowLine"
        />
      )
    case "clear-filter":
    case "clear-filters":
      return (
        <IconPlaceholder
          lucide="XIcon"
          tabler="IconX"
          hugeicons="Cancel01Icon"
          phosphor="XIcon"
          remixicon="RiCloseLine"
        />
      )
    case "clear-sort":
      return (
        <IconPlaceholder
          lucide="ArrowUpDownIcon"
          tabler="IconArrowsSort"
          hugeicons="ArrowUpDownIcon"
          phosphor="ArrowsDownUpIcon"
          remixicon="RiArrowUpDownLine"
        />
      )
    case "reset-columns":
      return (
        <IconPlaceholder
          lucide="RotateCwIcon"
          tabler="IconRotateClockwise"
          hugeicons="RotateRight01Icon"
          phosphor="ArrowClockwiseIcon"
          remixicon="RiRefreshLine"
        />
      )
    default:
      return undefined
  }
}

/** One command as a row of a column's menu or the settings. */
function DataTablePanelCommand({
  view,
  isOn,
  onRun,
  ref,
}: {
  view: CommandView
  /** For one that takes itself back, such as Pin. */
  isOn?: boolean
  onRun: (id: string) => void
  ref?: React.Ref<HTMLButtonElement>
}) {
  const icon = view.icon ?? getDataTableCommandIcon(view.id, isOn)
  const isWide = view.group === "clear"
  if (view.items)
    return (
      <ControlMenu
        label={view.label}
        groups={getCommandMenu(view.items, onRun)}
        render={
          <Button
            variant="ghost"
            size="sm"
            className="cn-data-table-panel-item"
          />
        }
      >
        {icon}
        <span className="truncate">{view.label}</span>
      </ControlMenu>
    )
  // One that can't run stays focusable: disabling the button it was pressed
  // on, as a column reaches an edge, would drop focus out of the panel.
  return (
    <Button
      ref={ref}
      variant="ghost"
      size="sm"
      aria-disabled={view.canRun ? undefined : true}
      aria-pressed={view.isToggle ? view.isActive : undefined}
      data-variant={view.variant}
      onClick={() => {
        if (view.canRun) onRun(view.id)
      }}
      className={cn("cn-data-table-panel-item", isWide && "col-span-2")}
    >
      {icon}
      <span className="truncate">{view.label}</span>
    </Button>
  )
}

/** Where the menu every row shares is open, and what it goes back to. */
type DataTableRowMenuState = {
  rowId: string
  point: { x: number; y: number }
  trigger: HTMLElement
}

/** The commands of a row, at the pointer or under its button. */
function DataTableRowMenu<TData extends RowData>({
  table,
  menu,
  openRow,
  onClose,
}: {
  table: DataTableTable<TData>
  menu: DataTableRowMenuState
  openRow: ((row: Row<DataTableFeatures, TData>) => void) | undefined
  onClose: () => void
}) {
  const row = table.getCoreRowModel().rowsById[menu.rowId]
  const surface = "row-menu"
  const details = {
    row,
    surface,
    source: "menu",
    openRow: row && openRow && (() => openRow(row)),
  } as const
  const commands = row ? table.getCommands(surface, details) : []
  // Beside commands with an icon ours has one too, so the names line up.
  const views = commands.some(({ icon }) => Boolean(icon))
    ? commands.map((view) => ({
        ...view,
        icon: view.icon ?? getDataTableCommandIcon(view.id),
      }))
    : commands
  return (
    <ControlMenu
      open={views.length > 0}
      onOpenChange={(open) => {
        if (open) return
        onClose()
        // The menu opened from a point, so it has no trigger to go back to.
        requestAnimationFrame(() => {
          const { activeElement, body } = document
          if (activeElement === body || !activeElement) menu.trigger.focus()
        })
      }}
      point={menu.point}
      label={getLabels(table).rowOptions(menu.rowId)}
      groups={getCommandMenu(views, (id) => table.runCommand(id, details))}
    />
  )
}

/**
 * Opens the menu of its row: the commands on the `row-menu` surface. A table
 * without a column for row actions shows it by itself; put it in a cell of
 * yours otherwise.
 */
function DataTableRowMenuButton({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { state, onMenu } = useDataTableRowScope("<DataTableRowMenuButton>")
  const { table } = state.row
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={getLabels(table).rowOptions(formatCount(table, state.number))}
      aria-haspopup="menu"
      data-slot="data-table-row-menu-trigger"
      onClick={(event) => onMenu(state.row, event.currentTarget)}
      className={cn("cn-data-table-row-menu-trigger", className)}
      {...props}
    >
      {children ?? (
        <IconPlaceholder
          lucide="EllipsisIcon"
          tabler="IconDots"
          hugeicons="MoreHorizontalIcon"
          phosphor="DotsThreeIcon"
          remixicon="RiMoreLine"
        />
      )}
    </Button>
  )
}

export {
  DataTablePanelCommand,
  DataTableRowMenu,
  DataTableRowMenuButton,
  getDataTableCommandIcon,
  type DataTableRowMenuState,
}
