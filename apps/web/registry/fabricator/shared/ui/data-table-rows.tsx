"use client"

// A Data Table's rows: one with its cells, the header of a group, the
// skeleton of one on its way, and what shows when there are none.
import * as React from "react"
import {
  type Cell,
  FlexRender,
  type Row,
  type RowData,
} from "@tanstack/react-table"
import { cn } from "cn"

import {
  type DataTableFeatures,
  type DataTableLoaderState,
  getDataTableRows,
} from "@/registry/bases/__base__/hooks/use-data-table"
import { hasFilters } from "@/registry/bases/__base__/hooks/use-data-table-commands"
import { getCommandMenu } from "@/registry/bases/__base__/lib/command-set"
import { isOptionsColumn } from "@/registry/bases/__base__/lib/data-table-features"
import { NO_GROUP } from "@/registry/bases/__base__/lib/data-table-group-model"
import { type DataTableLabels } from "@/registry/bases/__base__/lib/data-table-labels"
import { Button } from "@/registry/bases/__base__/ui/button"
import { ControlMenu } from "@/registry/bases/__base__/ui/control-menu"
import {
  DataTableCell,
  DataTableGroupValue,
} from "@/registry/bases/__base__/ui/data-table-cells"
import { DataTableRowMenuButton } from "@/registry/bases/__base__/ui/data-table-commands"
import {
  type DataTableColumn,
  DataTableMemo,
  type DataTableTable,
  formatCount,
  getColumnAlign,
  getLabels,
  getPinColumn,
  getPinEdge,
  useDataTableContext,
  useDataTableGroupScope,
  useDataTablePart,
  useDataTableRowScope,
} from "@/registry/bases/__base__/ui/data-table-context"
import { DataTableEditableCell } from "@/registry/bases/__base__/ui/data-table-editors"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// MARK: A row

function isInteractiveTarget(target: EventTarget) {
  return (
    target instanceof Element &&
    target.closest(
      "a,button,input,label,select,textarea,[role=checkbox],[role=menuitem],[data-slot=data-table-select]"
    ) !== null
  )
}

// Where the browser's own menu says more than a row's: a link, or text being
// written.
const OWN_MENU = "a[href],input,textarea,[contenteditable=true]"

/**
 * A row of the table: its cells, or what you put in it. It opens, lights up
 * and answers its menu either way. Children go in as cells of their own:
 * `DataTableRowSpan` is one across every column.
 */
function DataTableRow({
  className,
  children,
  onClick,
  onKeyDown,
  onContextMenu,
  ...props
}: React.ComponentProps<"tr">) {
  const scope = useDataTableRowScope("<DataTableRow>")
  const { state, isClickable, hasMenu, onOpen, onMenu, measure } = scope
  const { row, isSelected, isOpen } = state
  return (
    <tr
      ref={measure}
      data-index={measure ? scope.position : undefined}
      data-slot="data-table-row"
      data-state={isSelected ? "selected" : undefined}
      data-open={isOpen ? "" : undefined}
      data-odd={scope.isOdd ? "" : undefined}
      data-clickable={isClickable ? "" : undefined}
      aria-current={isOpen || undefined}
      aria-rowindex={scope.rowIndex}
      tabIndex={isClickable ? 0 : undefined}
      onClick={
        isClickable || onClick
          ? (event) => {
              onClick?.(event)
              if (!isClickable || event.defaultPrevented) return
              const { target, currentTarget } = event
              // A press inside a cell's own panel reaches the row through React,
              // but the panel isn't in it.
              if (!(target instanceof Node) || !currentTarget.contains(target))
                return
              if (!isInteractiveTarget(target)) onOpen(row, "pointer")
            }
          : undefined
      }
      onKeyDown={
        isClickable || onKeyDown
          ? (event) => {
              onKeyDown?.(event)
              if (!isClickable || event.defaultPrevented) return
              if (event.key === "Enter" && event.target === event.currentTarget)
                onOpen(row, "key")
            }
          : undefined
      }
      onContextMenu={
        hasMenu || onContextMenu
          ? (event) => {
              onContextMenu?.(event)
              const { target, currentTarget, clientX: x, clientY: y } = event
              if (!hasMenu || event.defaultPrevented) return
              // An icon is an SVG element, so not every target is an HTMLElement.
              if (!(target instanceof Element) || target.closest(OWN_MENU))
                return
              // A menu or a dialog opened from the row isn't in it.
              if (!currentTarget.contains(target)) return
              event.preventDefault()
              const { activeElement } = document
              const trigger =
                activeElement instanceof HTMLElement &&
                currentTarget.contains(activeElement)
                  ? activeElement
                  : currentTarget
              // The keyboard's menu key has no pointer to open at.
              onMenu(row, trigger, x === 0 && y === 0 ? undefined : { x, y })
            }
          : undefined
      }
      className={cn("cn-data-table-row", className)}
      {...props}
    >
      {children ?? <DataTableRowCells />}
    </tr>
  )
}

/**
 * What a body cell redraws for. A cell drawn from its value, or an editor,
 * follows its row's data; the checkbox column also follows the selection
 * and the row's place. Other custom cells follow their row: one that shows
 * table state (selection, expansion) subscribes to it with Subscribe.
 */
function getCellDeps<TData extends RowData>(
  cell: Cell<DataTableFeatures, TData, unknown>,
  labels: DataTableLabels,
  isEditable: boolean,
  isSelected: boolean,
  isPickable: boolean,
  number: number
): readonly unknown[] {
  const definition = cell.column.columnDef
  if (isEditable || definition.cell === DataTableCell) {
    return [cell.row.original, definition, isEditable, labels]
  }
  if (definition.meta?.kind === "select")
    return [cell, isSelected, isPickable, number, labels]
  return [cell]
}

function getVisibleCells<TData extends RowData>(
  row: Row<DataTableFeatures, TData>
) {
  return [
    ...row.getStartVisibleCells(),
    ...row.getCenterVisibleCells(),
    ...row.getEndVisibleCells(),
  ]
}

/** A row's cells, for a `DataTableRow` of yours that adds to them. */
function DataTableRowCells() {
  const scope = useDataTableRowScope("<DataTableRowCells>")
  const { state, columns, fillerIndex, editable, isPickable, hasMenu } = scope
  const { row, isSelected, number } = state
  const labels = getLabels(row.table)
  return (
    <>
      {getVisibleCells(row).map((cell, index) => {
        const { column } = cell
        const meta = column.columnDef.meta
        const isEditable = editable.has(column.id)
        return (
          <React.Fragment key={cell.id}>
            {index === fillerIndex && <DataTableFiller />}
            <td
              data-slot="data-table-cell"
              data-pinned={column.getIsPinned() || undefined}
              data-kind={meta?.kind}
              data-type={meta?.type}
              data-editable={isEditable ? "" : undefined}
              data-primary={meta?.primary ? "" : undefined}
              data-align={getColumnAlign(column)}
              data-pin-column={getPinColumn(column)}
              data-pin-edge={getPinEdge(column)}
              className="cn-data-table-cell"
            >
              {hasMenu && isOptionsColumn(column) ? (
                <DataTableRowMenuButton />
              ) : (
                <DataTableMemo
                  deps={getCellDeps(
                    cell,
                    labels,
                    isEditable,
                    isSelected,
                    isPickable,
                    number
                  )}
                >
                  {() =>
                    isEditable ? (
                      <DataTableEditableCell cell={cell} />
                    ) : (
                      <FlexRender cell={cell} />
                    )
                  }
                </DataTableMemo>
              )}
            </td>
          </React.Fragment>
        )
      })}
      {fillerIndex >= columns.length && <DataTableFiller />}
    </>
  )
}

/**
 * One cell across every column, for a row drawn your way. What's in it stays
 * in view while the table scrolls sideways.
 */
function DataTableRowSpan({
  className,
  children,
  ...props
}: React.ComponentProps<"td">) {
  const { columns } = useDataTableRowScope("<DataTableRowSpan>")
  return (
    <td
      data-slot="data-table-row-span"
      colSpan={columns.length + 1}
      className={cn("cn-data-table-row-span", className)}
      {...props}
    >
      <div className="cn-data-table-row-span-content sticky start-0 w-[100cqw]">
        {children}
      </div>
    </td>
  )
}

/** The empty column that takes the room the others leave. */
function DataTableFiller() {
  return <td aria-hidden className="cn-data-table-filler" />
}

// MARK: A group

/**
 * The header of a group: its value and how many rows it has, a press folds
 * it, and a menu holds the commands on the `group-menu` surface. Children
 * replace the value and the count.
 */
function DataTableGroupRow({
  className,
  children,
  ...props
}: React.ComponentProps<"tr">) {
  const scope = useDataTableGroupScope("<DataTableGroupRow>")
  const { group, position, rowIndex, columnCount, onToggle } = scope
  const table = useDataTableContext()
  const labels = getLabels(table)
  const count = formatCount(table, group.count)
  const by = table.options.meta?.grouping?.state.by
  const type = table.getAllLeafColumns().find((column) => column.id === by)
    ?.columnDef.meta?.type
  const canFold = table.canRunCommand("collapse", { group })
  const details = { group, source: "menu", surface: "group-menu" } as const
  const views = table.getCommands("group-menu", details)
  // Read as one phrase: the value and the count are drawn apart.
  const content = children ?? (
    <>
      <span className="sr-only">
        {labels.groupName(group.label, count, group.isContinued)}
      </span>
      <span
        aria-hidden
        data-empty={group.id === NO_GROUP ? "" : undefined}
        className="cn-data-table-group-value"
      >
        <DataTableGroupValue
          type={group.id === NO_GROUP ? undefined : type}
          group={group}
        />
      </span>
      <span aria-hidden className="cn-data-table-group-count">
        {labels.groupCount(count)}
      </span>
      {group.isContinued && (
        <span aria-hidden className="cn-data-table-group-count">
          {labels.continued}
        </span>
      )}
    </>
  )
  return (
    <tr
      data-index={position}
      data-slot="data-table-group-row"
      aria-rowindex={rowIndex}
      className={cn("cn-data-table-group-row", className)}
      {...props}
    >
      <td colSpan={columnCount} className="cn-data-table-group-cell">
        <div className="cn-data-table-group sticky start-0 flex w-[100cqw] items-center">
          {canFold ? (
            <button
              type="button"
              aria-expanded={!group.isCollapsed}
              data-slot="data-table-group-trigger"
              onClick={onToggle}
              className="cn-data-table-group-trigger flex min-w-0 items-center"
            >
              <IconPlaceholder
                lucide="ChevronRightIcon"
                tabler="IconChevronRight"
                hugeicons="ArrowRight01Icon"
                phosphor="CaretRightIcon"
                remixicon="RiArrowRightSLine"
                className="cn-data-table-group-chevron"
              />
              {content}
            </button>
          ) : (
            <div className="cn-data-table-group-trigger flex min-w-0 items-center">
              {content}
            </div>
          )}
          {views.length > 0 && (
            <ControlMenu
              label={labels.groupOptions(group.label)}
              groups={getCommandMenu(views, (id) =>
                table.runCommand(id, details)
              )}
              className="cn-data-table-group-menu"
            >
              <IconPlaceholder
                lucide="EllipsisIcon"
                tabler="IconDots"
                hugeicons="MoreHorizontalIcon"
                phosphor="DotsThreeIcon"
                remixicon="RiMoreLine"
              />
            </ControlMenu>
          )}
        </div>
      </td>
    </tr>
  )
}

// MARK: Rows on their way

const SKELETON_WIDTHS = ["w-3/4", "w-1/2", "w-5/6", "w-2/5", "w-2/3"]

/**
 * A position whose window hasn't arrived: a skeleton row while it loads,
 * and where it failed, a retry on the first such row in view.
 */
function DataTablePendingRow<TData extends RowData>({
  position,
  columns,
  fillerIndex,
  loader,
  labels,
  firstInView,
  height,
}: {
  position: number
  columns: DataTableColumn<TData>[]
  fillerIndex: number
  loader: DataTableLoaderState | undefined
  labels: DataTableLabels
  firstInView: boolean
  /** The height its row had, where an app's rows have their own. */
  height?: number
}) {
  const window = loader ? Math.floor(position / loader.windowSize) : 0
  const failed = loader?.failedWindows.has(window) ?? false
  if (!failed || !loader) {
    return (
      <DataTableSkeletonRows
        columns={columns}
        count={1}
        fillerIndex={fillerIndex}
        seed={position}
        height={height}
      />
    )
  }
  const first = firstInView || position % loader.windowSize === 0
  return (
    <tr
      data-slot="data-table-pending-row"
      aria-hidden={first ? undefined : true}
      style={{ height }}
      className="cn-data-table-row"
    >
      <td colSpan={columns.length + 1} className="cn-data-table-cell p-0">
        {first && (
          <div className="cn-data-table-load-error">
            <span>{labels.loadMoreError}</span>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => loader.retryWindow(window)}
            >
              <IconPlaceholder
                lucide="RotateCwIcon"
                tabler="IconRotateClockwise"
                hugeicons="RotateRight01Icon"
                phosphor="ArrowClockwiseIcon"
                remixicon="RiRefreshLine"
                data-icon="inline-start"
              />
              {labels.tryAgain}
            </Button>
          </div>
        )}
      </td>
    </tr>
  )
}

function DataTableSkeletonRows<TData extends RowData>({
  columns,
  count,
  fillerIndex,
  seed = 0,
  height,
}: {
  columns: DataTableColumn<TData>[]
  count: number
  fillerIndex: number
  /** Shifts the bar widths, so rows drawn one at a time still vary. */
  seed?: number
  height?: number
}) {
  return Array.from({ length: count }, (_, rowIndex) => (
    <tr
      key={`skeleton-${rowIndex}`}
      aria-hidden
      data-slot="data-table-skeleton-row"
      style={{ height }}
      className="cn-data-table-row"
    >
      {columns.map((column, columnIndex) => {
        const kind = column.columnDef.meta?.kind
        return (
          <React.Fragment key={column.id}>
            {columnIndex === fillerIndex && <DataTableFiller />}
            <td
              data-pinned={column.getIsPinned() || undefined}
              data-align={getColumnAlign(column)}
              data-pin-column={getPinColumn(column)}
              data-pin-edge={getPinEdge(column)}
              className="cn-data-table-cell"
            >
              {kind === "actions" ? null : (
                <Skeleton
                  className={cn(
                    "cn-data-table-skeleton",
                    kind === "select"
                      ? "size-(--density-icon-16)"
                      : SKELETON_WIDTHS[(seed + rowIndex + columnIndex) % 5]
                  )}
                />
              )}
            </td>
          </React.Fragment>
        )
      })}
      {fillerIndex >= columns.length && <DataTableFiller />}
    </tr>
  ))
}

// MARK: No rows

/** No rows to show: none at all, none that match, or only hidden groups. */
function DataTableEmptyState<TData extends RowData>({
  table: ownTable,
}: {
  table?: DataTableTable<TData>
}) {
  const table = useDataTablePart("DataTableEmptyState", ownTable)
  const labels = getLabels(table)
  const canShowAll = getDataTableRows(table).groups.length > 0
  const canClear = table.canRunCommand("clear-filters", { source: "button" })
  const isFiltered = !canShowAll && hasFilters(table)
  return (
    <Empty className="cn-data-table-empty-state">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          {isFiltered ? (
            <IconPlaceholder
              lucide="SearchIcon"
              tabler="IconSearch"
              hugeicons="Search01Icon"
              phosphor="MagnifyingGlassIcon"
              remixicon="RiSearchLine"
            />
          ) : (
            <IconPlaceholder
              lucide="InboxIcon"
              tabler="IconInbox"
              hugeicons="InboxIcon"
              phosphor="TrayIcon"
              remixicon="RiInboxLine"
            />
          )}
        </EmptyMedia>
        <EmptyTitle>
          {canShowAll
            ? labels.allHidden
            : isFiltered
              ? labels.noResults
              : labels.empty}
        </EmptyTitle>
        <EmptyDescription>
          {canShowAll
            ? labels.allHiddenHint
            : isFiltered
              ? labels.noResultsHint
              : labels.emptyHint}
        </EmptyDescription>
      </EmptyHeader>
      {(canShowAll || canClear) && (
        <EmptyContent>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (canShowAll)
                table.options.meta?.grouping?.change({ hidden: [] })
              else table.runCommand("clear-filters", { source: "button" })
            }}
          >
            {canShowAll ? labels.showAll : labels.clearFilters}
          </Button>
        </EmptyContent>
      )}
    </Empty>
  )
}

/** A loader that failed: what happened and a way to try again. */
function DataTableErrorState<TData extends RowData>({
  table: ownTable,
  onRetry,
}: {
  table?: DataTableTable<TData>
  /** Default: asks the table's `load` again. */
  onRetry?: () => void
}) {
  const table = useDataTablePart("DataTableErrorState", ownTable)
  const labels = getLabels(table)
  const retry = onRetry ?? table.options.meta?.loader?.retry
  return (
    <Empty className="cn-data-table-empty-state">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <IconPlaceholder
            lucide="AlertCircleIcon"
            tabler="IconAlertCircle"
            hugeicons="AlertCircleIcon"
            phosphor="WarningCircleIcon"
            remixicon="RiErrorWarningLine"
          />
        </EmptyMedia>
        <EmptyTitle>{labels.loadError}</EmptyTitle>
        <EmptyDescription>{labels.loadErrorHint}</EmptyDescription>
      </EmptyHeader>
      {retry && (
        <EmptyContent>
          <Button variant="outline" size="sm" onClick={retry}>
            <IconPlaceholder
              lucide="RotateCwIcon"
              tabler="IconRotateClockwise"
              hugeicons="RotateRight01Icon"
              phosphor="ArrowClockwiseIcon"
              remixicon="RiRefreshLine"
              data-icon="inline-start"
            />
            {labels.tryAgain}
          </Button>
        </EmptyContent>
      )}
    </Empty>
  )
}

export {
  DataTableEmptyState,
  DataTableErrorState,
  DataTableFiller,
  DataTableGroupRow,
  DataTablePendingRow,
  DataTableRow,
  DataTableRowCells,
  DataTableRowSpan,
  DataTableSkeletonRows,
  isInteractiveTarget,
}
