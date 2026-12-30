// A Data Table's commands as rows of a sheet: the icon of each one we ship,
// the sheet that every row shares, and the button that opens it.
import * as React from "react"
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  EyeOffIcon,
  MoreHorizontalIcon,
  PinIcon,
  PinOffIcon,
  RotateCwIcon,
  Rows3Icon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { type Row, type RowData } from "@tanstack/react-table"
import { cn } from "cn"

import { type DataTableFeatures } from "@/registry/fabricator/shared/hooks/use-data-table"
import {
  type CommandView,
  getCommandMenu,
} from "@/registry/fabricator/shared/lib/command-set"
import { formatDataTableValue } from "@/registry/fabricator/shared/lib/data-table-model"
import { ControlSheet } from "@/registry/native/lib/control-sheet"
import { DataTableSheetRows } from "@/registry/native/lib/data-table-sheet"
import { Button } from "@/registry/native/ui/button"
import {
  type DataTableTable,
  formatCount,
  getFormat,
  getLabels,
  useDataTableRowScope,
} from "@/registry/native/ui/data-table-context"

/** The icon of a command of ours; `isOn` for one that takes itself back. */
function getDataTableCommandIcon(id: string, isOn = false): React.ReactNode {
  switch (id) {
    case "sort-ascending":
      return <ArrowUpIcon />
    case "sort-descending":
      return <ArrowDownIcon />
    case "move-left":
      return <ArrowLeftIcon />
    case "move-right":
      return <ArrowRightIcon />
    case "pin":
      return isOn ? <PinOffIcon /> : <PinIcon />
    case "hide":
    case "hide-group":
      return <EyeOffIcon />
    case "group":
      return <Rows3Icon />
    case "clear-filter":
    case "clear-filters":
      return <XIcon />
    case "clear-sort":
      return <ArrowUpDownIcon />
    case "reset-columns":
      return <RotateCwIcon />
    default:
      return undefined
  }
}

/** Commands as the rows of a sheet, ours with their icons. */
function getDataTableMenu(
  views: readonly CommandView[],
  onRun: (id: string) => void,
  isOn: (id: string) => boolean = () => false
) {
  return getCommandMenu(
    views.map((view) => ({
      ...view,
      icon: view.icon ?? getDataTableCommandIcon(view.id, isOn(view.id)),
    })),
    onRun
  )
}

/** One command as a row of a column's menu or the settings. */
function DataTablePanelCommand({
  view,
  isOn = false,
  onRun,
}: {
  view: CommandView
  /** For one that takes itself back, such as Pin. */
  isOn?: boolean
  onRun: (id: string) => void
}) {
  return (
    <DataTableSheetRows
      isFirst
      groups={getDataTableMenu([view], onRun, () => isOn)}
    />
  )
}

/** The row whose menu is open, or the last one while its sheet leaves. */
type DataTableRowMenuState = {
  rowId: string
  number: number
  isOpen: boolean
}

/** What a row is called at the top of its menu: its own name, or its number. */
function getRowName<TData extends RowData>(
  table: DataTableTable<TData>,
  row: Row<DataTableFeatures, TData>,
  number: number
) {
  const column = table
    .getAllLeafColumns()
    .find(({ columnDef }) => columnDef.meta?.primary)
  const name =
    column &&
    formatDataTableValue(
      column.columnDef.meta?.type ?? "text",
      row.getValue(column.id),
      getFormat(column, table)
    )
  return name || getLabels(table).rowOptions(formatCount(table, number))
}

/** The commands of a row, in the sheet every row shares. */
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
  if (!row) return null
  const surface = "row-menu"
  const details = {
    row,
    surface,
    source: "menu",
    openRow: openRow && (() => openRow(row)),
  } as const
  const views = table.getCommands(surface, details)
  return (
    <ControlSheet
      open={menu.isOpen && views.length > 0}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      label={getRowName(table, row, menu.number)}
      groups={getDataTableMenu(views, (id) => table.runCommand(id, details))}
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
  const { row, number } = state
  const labels = getLabels(row.table)
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      accessibilityLabel={labels.rowOptions(formatCount(row.table, number))}
      data-slot="data-table-row-menu-trigger"
      onPress={() => onMenu(row, number)}
      className={cn("cn-data-table-row-menu-trigger", className)}
      {...props}
    >
      {children ?? <MoreHorizontalIcon />}
    </Button>
  )
}

export {
  DataTablePanelCommand,
  DataTableRowMenu,
  DataTableRowMenuButton,
  getDataTableCommandIcon,
  getDataTableMenu,
  type DataTableRowMenuState,
}
