// A Data Table's rows: one with its cells, the header of a group, the
// skeleton of one on its way, and what shows when there are none.
import * as React from "react"
import {
  ChevronRightIcon,
  MoreHorizontalIcon,
} from "@fabricator-ui/icons-react-native"
import { type Cell, FlexRender, type RowData } from "@tanstack/react-table"
import { cn } from "cn"
import { I18nManager, Pressable, View } from "react-native"

import {
  type DataTableFeatures,
  type DataTableLoaderState,
  getDataTableRows,
} from "@/registry/fabricator/shared/hooks/use-data-table"
import { hasFilters } from "@/registry/fabricator/shared/hooks/use-data-table-commands"
import { isOptionsColumn } from "@/registry/fabricator/shared/lib/data-table-features"
import { NO_GROUP } from "@/registry/fabricator/shared/lib/data-table-group-model"
import { type DataTableLabels } from "@/registry/fabricator/shared/lib/data-table-labels"
import { ControlSheet } from "@/registry/native/lib/control-sheet"
import {
  DataTableCellFrame,
  DataTableLine,
  DataTableSpanFrame,
  type DataTableTint,
  DataTableTintContext,
  DataTableTintLayer,
  useDataTableIconSizes,
} from "@/registry/native/lib/data-table-frame"
import { Button } from "@/registry/native/ui/button"
import {
  DataTableCell,
  DataTableGroupValue,
} from "@/registry/native/ui/data-table-cells"
import {
  DataTableRowMenuButton,
  getDataTableMenu,
} from "@/registry/native/ui/data-table-commands"
import {
  DataTableMemo,
  type DataTableRowState,
  type DataTableTable,
  formatCount,
  getLabels,
  getRowName,
  useDataTableContext,
  useDataTableGroupScope,
  useDataTableLayout,
  useDataTableLine,
  useDataTablePart,
  useDataTableRowScope,
  useDataTableView,
} from "@/registry/native/ui/data-table-context"
import { DataTableEditableCell } from "@/registry/native/ui/data-table-editors"
import { Text, TextStyle } from "@/registry/native/ui/text"

// MARK: A row

/**
 * A row that opens reads as one to a screen reader, so its parts can't be
 * reached one by one: what they do is named on the row.
 */
function DataTableActionRow(props: React.ComponentProps<typeof Pressable>) {
  const scope = useDataTableRowScope("<DataTableRow>")
  const table = useDataTableContext()
  const { columns, treeColumnId } = useDataTableLine("<DataTableRow>")
  const { state, isPickable, hasMenu, onOpen, onPick } = scope
  const { row, isSelected, canExpand } = state
  const details = {
    row,
    source: "menu",
    surface: "row-menu",
    openRow: () => onOpen(row),
  } as const
  const actions = hasMenu
    ? table
        .getCommands("row-menu", details)
        .filter(({ canRun, items }) => canRun && !items)
        .map(({ id, label }) => ({ name: id, label }))
    : []
  if (isPickable)
    actions.push({
      name: "select",
      label: getLabels(table).selectRow(
        getRowNumber(table, state, columns, treeColumnId)
      ),
    })
  if (canExpand)
    actions.push({
      name: "toggle-row",
      label: getLabels(table).rowsUnder(getRowName(row, columns, treeColumnId)),
    })
  return (
    <Pressable
      accessibilityActions={actions}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === "select") onPick(row, !isSelected)
        else if (nativeEvent.actionName === "toggle-row") toggleRow(state)
        else table.runCommand(nativeEvent.actionName, details)
      }}
      {...props}
    />
  )
}

/**
 * A row of the table: its cells, or what you put in it. It opens, lights up
 * and answers its menu either way. Children take the place of the cells:
 * `DataTableRowSpan` is one across every column.
 */
function DataTableRow({
  className,
  children,
  onPress,
  onLongPress,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  children?: React.ReactNode
}) {
  const scope = useDataTableRowScope("<DataTableRow>")
  const { view } = useDataTableView("DataTableContent")
  const { state, isClickable, isPickable, isPicking, hasMenu } = scope
  const { row, number, isSelected, isOpen, depth, canExpand, isExpanded } =
    state
  const content = children ?? <DataTableRowCells />
  const getTint = (pressed: boolean): DataTableTint => {
    if (isOpen) return "open"
    if (isSelected) return "selected"
    if (pressed && (isClickable || isPicking())) return "pressed"
    return view.striped && scope.isOdd ? "striped" : false
  }
  const Row =
    isClickable && (hasMenu || isPickable || canExpand)
      ? DataTableActionRow
      : Pressable
  return (
    <Row
      data-slot="data-table-row"
      data-state={isSelected ? "selected" : undefined}
      data-open={isOpen}
      role="row"
      accessible={isClickable}
      accessibilityState={{
        selected: isSelected,
        expanded: canExpand ? isExpanded : undefined,
      }}
      accessibilityValue={
        depth > 0
          ? {
              text: getLabels(row.table).rowLevel(
                formatCount(row.table, depth + 1)
              ),
            }
          : undefined
      }
      onPress={(event) => {
        onPress?.(event)
        if (isPicking() && isPickable) scope.onPick(row, !isSelected)
        else if (isClickable) scope.onOpen(row)
      }}
      onLongPress={(event) => {
        onLongPress?.(event)
        if (isPickable) scope.onPick(row, true)
        else if (hasMenu) scope.onMenu(row, number)
      }}
      className={cn("cn-data-table-row flex-row", className)}
      {...props}
    >
      {({ pressed }) => {
        const tint = getTint(pressed)
        return (
          <DataTableTintContext value={tint}>
            <DataTableTintLayer tint={tint} />
            {content}
          </DataTableTintContext>
        )
      }}
    </Row>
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
  if (isEditable || definition.cell === DataTableCell)
    return [cell.row.original, definition, isEditable, labels]
  if (definition.meta?.kind === "select")
    return [cell, isSelected, isPickable, number, labels]
  return [cell]
}

/** A row's cells, for a `DataTableRow` of yours that adds to them. */
function DataTableRowCells() {
  const scope = useDataTableRowScope("<DataTableRowCells>")
  const { treeColumnId } = useDataTableLine("<DataTableRowCells>")
  const { state, editable, isPickable, hasMenu, getCellProps } = scope
  const { row, isSelected, number } = state
  const labels = getLabels(row.table)
  const cells = row.getAllCellsByColumnId()
  return (
    <DataTableLine>
      {(column) => {
        const cell = cells[column.id]
        if (!cell) return null
        const isEditable = editable.has(column.id)
        const isTree = column.id === treeColumnId
        const own = getCellProps?.(cell)
        const deps = getCellDeps(
          cell,
          labels,
          isEditable,
          isSelected,
          isPickable,
          number
        )
        if (isEditable)
          return (
            <DataTableEditCell
              cell={cell}
              deps={deps}
              isTree={isTree}
              own={own}
            />
          )
        const content =
          hasMenu && isOptionsColumn(column) ? (
            <View className="cn-data-table-options items-center">
              <DataTableRowMenuButton />
            </View>
          ) : (
            <DataTableMemo deps={deps}>
              {() => <FlexRender cell={cell} />}
            </DataTableMemo>
          )
        return (
          <DataTableCellFrame
            column={column}
            data-slot="data-table-cell"
            {...own}
            className={cn("cn-data-table-cell", own?.className)}
          >
            {isTree ? (
              <DataTableTreeCell>{content}</DataTableTreeCell>
            ) : (
              content
            )}
          </DataTableCellFrame>
        )
      }}
    </DataTableLine>
  )
}

/** A cell that edits: a field in it takes the cell's whole room. */
function DataTableEditCell<TData extends RowData>({
  cell,
  deps,
  isTree,
  own,
}: {
  cell: Cell<DataTableFeatures, TData, unknown>
  deps: readonly unknown[]
  isTree: boolean
  own?: React.ComponentProps<typeof View>
}) {
  const [isField, setField] = React.useState(false)
  const content = (
    <DataTableMemo deps={deps}>
      {() => <DataTableEditableCell cell={cell} onFieldChange={setField} />}
    </DataTableMemo>
  )
  return (
    <DataTableCellFrame
      column={cell.column}
      data-slot="data-table-cell"
      data-editing={isField}
      {...own}
      className={cn("cn-data-table-cell", own?.className)}
    >
      {isTree ? <DataTableTreeCell>{content}</DataTableTreeCell> : content}
    </DataTableCellFrame>
  )
}

/**
 * One cell across every column, for a row drawn your way. What's in it stays
 * in view while the table scrolls sideways, and is as tall as it needs.
 */
function DataTableRowSpan({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DataTableSpanFrame>) {
  return (
    <DataTableSpanFrame
      data-slot="data-table-row-span"
      className={cn("cn-data-table-row-span", className)}
      {...props}
    >
      {children}
    </DataTableSpanFrame>
  )
}

// MARK: Rows under a row

/** What a row's checkbox calls it: its number, or its name under another. */
function getRowNumber<TData extends RowData>(
  table: Parameters<typeof formatCount<TData>>[0],
  { row, number, depth }: DataTableRowState<TData>,
  columns: Parameters<typeof getRowName<TData>>[1],
  treeColumnId: string | undefined
) {
  return depth > 0
    ? getRowName(row, columns, treeColumnId)
    : formatCount(table, number)
}

/** Opens or closes a row through its command, always the latest one. */
function toggleRow<TData extends RowData>({ row }: DataTableRowState<TData>) {
  row.table.options.meta?.runCommand("toggle-row", {
    rowId: row.id,
    source: "button",
  })
}

/**
 * The chevron that opens a row with others under it. The table puts one in its
 * tree's column; with `treeColumn: false`, place it in a cell of yours. It
 * draws nothing in a row with nothing under it.
 */
function DataTableRowToggle({
  className,
  onPress,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children">) {
  const { state } = useDataTableRowScope("<DataTableRowToggle>")
  const { columns, treeColumnId } = useDataTableLine("<DataTableRowToggle>")
  const { row, canExpand, isExpanded } = state
  if (!canExpand) return null
  return (
    <Pressable
      data-slot="data-table-row-toggle"
      role="button"
      accessibilityLabel={getLabels(row.table).rowsUnder(
        getRowName(row, columns, treeColumnId)
      )}
      accessibilityState={{ expanded: isExpanded }}
      hitSlop={8}
      onPress={(event) => {
        onPress?.(event)
        toggleRow(state)
      }}
      className={cn(
        "cn-data-table-row-toggle items-center justify-center",
        className
      )}
      {...props}
    >
      <GroupChevron isOpen={isExpanded} />
    </Pressable>
  )
}

/** The cell that opens a row: the chevron, stepped in by how deep the row is. */
function DataTableTreeCell({ children }: { children: React.ReactNode }) {
  const { state } = useDataTableRowScope("The tree's column")
  const { depth, canExpand } = state
  return (
    <View
      data-slot="data-table-tree"
      className="cn-data-table-tree flex-row items-center"
    >
      {Array.from({ length: depth }, (_, level) => (
        <View key={level} aria-hidden className="cn-data-table-tree-step" />
      ))}
      {canExpand ? (
        <DataTableRowToggle />
      ) : (
        <View aria-hidden className="cn-data-table-row-toggle" />
      )}
      <View className="cn-data-table-tree-content min-w-0 flex-1">
        {children}
      </View>
    </View>
  )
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
}: React.ComponentProps<typeof View>) {
  const { group, onToggle } = useDataTableGroupScope("<DataTableGroupRow>")
  const { variant } = useDataTableView("DataTableContent")
  const table = useDataTableContext()
  const labels = getLabels(table)
  const count = formatCount(table, group.count)
  const by = table.options.meta?.grouping?.state.by
  const type = table.getAllLeafColumns().find((column) => column.id === by)
    ?.columnDef.meta?.type
  const canFold = table.canRunCommand("collapse", { group })
  return (
    <View
      data-slot="data-table-group-row"
      data-variant={variant}
      className={cn("cn-data-table-group-row flex-row", className)}
      {...props}
    >
      <DataTableSpanFrame className="cn-data-table-group flex-row items-center">
        <Pressable
          data-slot="data-table-group-trigger"
          disabled={!canFold}
          role={canFold ? "button" : "heading"}
          accessibilityLabel={labels.groupName(
            group.label,
            count,
            group.isContinued
          )}
          accessibilityState={{ expanded: !group.isCollapsed }}
          onPress={onToggle}
          className="cn-data-table-group-trigger min-w-0 shrink flex-row items-center"
        >
          {canFold ? <GroupChevron isOpen={!group.isCollapsed} /> : null}
          {children ?? (
            <>
              <TextStyle
                data-empty={group.id === NO_GROUP}
                className="cn-data-table-group-value"
              >
                <DataTableGroupValue
                  type={group.id === NO_GROUP ? undefined : type}
                  group={group}
                />
              </TextStyle>
              <Text className="cn-data-table-group-count">
                {labels.groupCount(count)}
              </Text>
              {group.isContinued ? (
                <Text className="cn-data-table-group-count">
                  {labels.continued}
                </Text>
              ) : null}
            </>
          )}
        </Pressable>
        <DataTableGroupMenu />
      </DataTableSpanFrame>
    </View>
  )
}

function GroupChevron({ isOpen }: { isOpen: boolean }) {
  const { icon } = useDataTableIconSizes()
  return (
    <TextStyle className="cn-data-table-group-chevron">
      <View
        className={
          isOpen ? "rotate-90" : I18nManager.isRTL ? "rotate-180" : undefined
        }
      >
        <ChevronRightIcon size={icon} />
      </View>
    </TextStyle>
  )
}

/** The group's own commands, in a sheet from the end of its header. */
function DataTableGroupMenu() {
  const { group } = useDataTableGroupScope("<DataTableGroupRow>")
  const table = useDataTableContext()
  const [isOpen, setOpen] = React.useState(false)
  const [isMounted, setMounted] = React.useState(false)
  const labels = getLabels(table)
  const details = { group, source: "menu", surface: "group-menu" } as const
  const views = table.getCommands("group-menu", details)
  if (views.length === 0) return null
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        accessibilityLabel={labels.groupOptions(group.label)}
        className="cn-data-table-group-menu"
        onPress={() => {
          setMounted(true)
          setOpen(true)
        }}
      >
        <MoreHorizontalIcon />
      </Button>
      {isMounted ? (
        <ControlSheet
          open={isOpen}
          onOpenChange={setOpen}
          label={group.label}
          groups={getDataTableMenu(views, (id) =>
            table.runCommand(id, details)
          )}
        />
      ) : null}
    </>
  )
}

// MARK: Rows on their way

/** A row whose window hasn't arrived: a bar while it loads, a retry if it failed. */
function DataTablePendingRow({
  position,
  loader,
  labels,
}: {
  position: number
  loader: DataTableLoaderState | undefined
  labels: DataTableLabels
}) {
  const window = loader ? Math.floor(position / loader.windowSize) : 0
  if (!loader?.failedWindows.has(window)) return <DataTableSkeletonRows />
  return (
    <View
      data-slot="data-table-pending-row"
      className="cn-data-table-row flex-row items-center"
    >
      <Button
        size="sm"
        variant="ghost"
        accessibilityHint={labels.loadMoreError}
        onPress={() => loader.retryWindow(window)}
      >
        {labels.tryAgain}
      </Button>
    </View>
  )
}

function DataTableSkeletonRows({ count = 1 }: { count?: number }) {
  const { width } = useDataTableLayout("A row on its way")
  return Array.from({ length: count }, (_, index) => (
    <View
      key={index}
      aria-hidden
      data-slot="data-table-skeleton-row"
      className="cn-data-table-row cn-data-table-filler flex-row items-center"
    >
      <View
        className="cn-data-table-skeleton"
        style={{ width: Math.min(220, width * 0.4) }}
      />
    </View>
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
    <>
      <Text data-slot="data-table-empty" className="cn-data-table-empty-title">
        {canShowAll
          ? labels.allHidden
          : isFiltered
            ? labels.noResults
            : labels.empty}
      </Text>
      {canShowAll || canClear ? (
        <Button
          size="sm"
          variant="outline"
          onPress={() => {
            if (canShowAll) table.options.meta?.grouping?.change({ hidden: [] })
            else table.runCommand("clear-filters", { source: "button" })
          }}
        >
          {canShowAll ? labels.showAll : labels.clearFilters}
        </Button>
      ) : null}
    </>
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
    <>
      <Text className="cn-data-table-empty-text">{labels.loadError}</Text>
      {retry ? (
        <Button size="sm" variant="outline" onPress={retry}>
          {labels.tryAgain}
        </Button>
      ) : null}
    </>
  )
}

export {
  DataTableEmptyState,
  DataTableErrorState,
  DataTableGroupRow,
  DataTablePendingRow,
  DataTableRow,
  DataTableRowCells,
  DataTableRowSpan,
  DataTableRowToggle,
  DataTableSkeletonRows,
  getRowNumber,
}
