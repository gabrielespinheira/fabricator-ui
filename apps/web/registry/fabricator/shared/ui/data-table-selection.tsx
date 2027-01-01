"use client"

// Picking rows: the checkbox column, and the bar that floats over the table
// while some are picked, with the commands on them.
import * as React from "react"
import {
  type Row,
  type RowData,
  type RowSelectionState,
  Subscribe,
} from "@tanstack/react-table"
import { cn } from "cn"

import {
  createDataTableColumnHelper,
  type DataTableFeatures,
  getDataTableRows,
} from "@/registry/bases/__base__/hooks/use-data-table"
import { type CommandView } from "@/registry/bases/__base__/lib/command-set"
import { getRangeSelection } from "@/registry/bases/__base__/lib/data-table-model"
import { getPickedUnder } from "@/registry/bases/__base__/lib/data-table-tree-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { DataTableCheckbox } from "@/registry/bases/__base__/ui/data-table-cells"
import {
  type DataTableCoreTable,
  type DataTableTable,
  formatCount,
  getLabels,
  getRowName,
  useDataTableLine,
  useDataTablePart,
  useDataTableRowScope,
  useDataTableView,
  useOptionalDataTable,
} from "@/registry/bases/__base__/ui/data-table-context"
import { Separator } from "@/registry/bases/__base__/ui/separator"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The last row a person picked, per table: Shift-click selects from there.
const selectionAnchors = new WeakMap<object, string>()

/** Whether all or some of what "all" means are picked. */
function getPicked<TData extends RowData>(
  table: DataTableCoreTable<TData>,
  selection: RowSelectionState
) {
  // It walks every row; with nothing picked, there's no need.
  if (Object.keys(selection).length === 0) return { all: false, some: false }
  const rows = getDataTableRows(table).selectable.filter((row) =>
    row.getCanSelect()
  )
  const some = rows.some((row) => selection[row.id])
  return { all: some && rows.every((row) => selection[row.id]), some }
}

/** Selects every row in view (the page, when paginated). */
function DataTableSelectAll<TData extends RowData>({
  table,
}: {
  table: DataTableCoreTable<TData>
}) {
  const canPick = useOptionalDataTable()?.canRunCommand("select-all") ?? true
  // Follows the selection on its own, so picking a row doesn't redraw
  // every head.
  return (
    <Subscribe source={table.store} selector={(state) => state.rowSelection}>
      {(selection) => {
        const { all, some } = getPicked(table, selection)
        return (
          <DataTableCheckbox
            checked={all}
            indeterminate={some && !all}
            disabled={!canPick}
            onCheckedChange={(checked) =>
              table.options.meta?.runCommand("select-all", { value: checked })
            }
            aria-label={getLabels(table).selectAll}
            className="cn-data-table-checkbox"
          />
        )
      }}
    </Subscribe>
  )
}

function DataTableSelectRow<TData extends RowData>({
  row,
  table,
}: {
  row: Row<DataTableFeatures, TData>
  table: DataTableCoreTable<TData>
}) {
  const { view } = useDataTableView("DataTableContent")
  const { state, isPickable } = useDataTableRowScope("The checkbox column")
  const { columns, treeColumnId } = useDataTableLine<TData>(
    "The checkbox column"
  )
  const { number, depth } = state
  const labels = getLabels(table)
  // A row under another has no number of its own.
  const name =
    depth > 0
      ? getRowName(row, columns, treeColumnId)
      : formatCount(table, number)

  const select = (value: boolean, rowIds: readonly string[]) =>
    table.options.meta?.runCommand("select", { rowId: row.id, rowIds, value })

  const pick = (isPicked: boolean, isRange: boolean) => {
    const anchor = selectionAnchors.get(table)
    // Shift with a click, or with Space (the key's click carries it), picks
    // the range from the last row picked.
    if (isRange && anchor !== undefined) {
      const rowIds = getRangeSelection(
        getDataTableRows(table)
          .selectable.filter((item) => item.getCanSelect())
          .map((item) => item.id),
        anchor,
        row.id
      )
      select(isPicked, rowIds)
    } else {
      select(isPicked, [row.id])
    }
    selectionAnchors.set(table, row.id)
  }
  const checkbox = {
    checked: row.getIsSelected(),
    disabled: !isPickable || !row.getCanSelect(),
    "aria-label": labels.selectRow(name),
    className: cn("cn-data-table-checkbox col-start-1 row-start-1"),
  }

  return (
    <span
      data-slot="data-table-select"
      data-numbered={view.numbered ? "" : undefined}
      className="cn-data-table-select group/data-table-select grid place-items-center"
    >
      {view.numbered && depth === 0 && (
        <span
          aria-hidden
          className="cn-data-table-row-number col-start-1 row-start-1"
        >
          {formatCount(table, number)}
        </span>
      )}
      {row.subRows.length === 0 ? (
        <DataTableCheckbox
          {...checkbox}
          onCheckedChange={(checked, event) => pick(checked, event.shiftKey)}
        />
      ) : (
        // With rows under it, it also says how many of those are picked.
        <Subscribe
          source={table.store}
          selector={({ rowSelection }) => {
            const { all, some } = getPickedUnder(row, rowSelection)
            return all ? "all" : some ? "some" : "none"
          }}
        >
          {(under) => (
            <DataTableCheckbox
              {...checkbox}
              indeterminate={
                !checkbox.checked && under !== "none" && !isAlone(table)
              }
              onCheckedChange={(_, event) =>
                pick(
                  !checkbox.checked && (under !== "all" || isAlone(table)),
                  event.shiftKey
                )
              }
            />
          )}
        </Subscribe>
      )}
    </span>
  )
}

/** Whether each row is picked on its own, whatever it is under. */
function isAlone<TData extends RowData>(table: DataTableCoreTable<TData>) {
  return table.options.enableSubRowSelection === false
}

/**
 * The checkbox column, pinned to the start. Shift-click picks a range; the
 * settings' Row numbers shows each row's place in it.
 */
function createDataTableSelectColumn<TData extends RowData>() {
  return createDataTableColumnHelper<TData>().display({
    id: "select",
    meta: { kind: "select" },
    header: ({ table }) => <DataTableSelectAll table={table} />,
    cell: ({ row, table }) => <DataTableSelectRow row={row} table={table} />,
  })
}

function isSameViews(a: readonly CommandView[], b: readonly CommandView[]) {
  return (
    a.length === b.length &&
    a.every(
      (view, index) =>
        view.id === b[index]?.id &&
        view.label === b[index].label &&
        view.canRun === b[index].canRun
    )
  )
}

/** Floats over the bottom of the table while rows are picked. */
function DataTableSelectionBar<TData extends RowData>({
  table: ownTable,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { table?: DataTableTable<TData> }) {
  const table = useDataTablePart("DataTableSelectionBar", ownTable)
  const labels = getLabels(table)
  const count = Object.keys(table.state.rowSelection).length
  const open = count > 0
  // Keeps the last count while the bar fades out.
  const [shown, setShown] = React.useState(count)
  if (open && shown !== count) setShown(count)
  const details = { source: "button", surface: "selection-bar" } as const
  const views = open ? table.getCommands("selection-bar", details) : []
  const [shownViews, setShownViews] = React.useState(views)
  if (open && !isSameViews(shownViews, views)) setShownViews(views)

  return (
    <div
      role="region"
      aria-label={labels.selection}
      data-slot="data-table-selection-bar"
      data-state={open ? "open" : "closed"}
      inert={!open}
      className={cn(
        "cn-data-table-selection-bar absolute inset-x-0 z-40 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center",
        className
      )}
      {...props}
    >
      <span
        aria-live="polite"
        className="cn-data-table-selection-count whitespace-nowrap"
      >
        {labels.selected(formatCount(table, shown))}
      </span>
      {(children || shownViews.length > 0) && (
        <>
          <Separator orientation="vertical" />
          <div className="cn-data-table-selection-actions flex items-center">
            {children}
            {shownViews.map((view) => (
              <Button
                key={view.id}
                variant="ghost"
                size="sm"
                disabled={!view.canRun}
                onClick={() => table.runCommand(view.id, details)}
              >
                {view.icon}
                {view.label}
              </Button>
            ))}
          </div>
        </>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={labels.clearSelection}
        onClick={() => table.runCommand("clear-selection", details)}
      >
        <IconPlaceholder
          lucide="XIcon"
          tabler="IconX"
          hugeicons="Cancel01Icon"
          phosphor="XIcon"
          remixicon="RiCloseLine"
        />
      </Button>
    </div>
  )
}

export { createDataTableSelectColumn, DataTableSelectionBar }
