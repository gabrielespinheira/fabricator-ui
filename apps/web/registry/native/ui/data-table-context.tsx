// What the Data Table's parts share: the table around them, how it looks, the
// column or the row they are in, and small readings every part repeats.
import * as React from "react"
import {
  type Cell,
  type Column,
  type Row,
  type RowData,
  type Table,
} from "@tanstack/react-table"
import { type Animated, type View } from "react-native"

import {
  type DataTableFeatures,
  type DataTableInstance,
} from "@/registry/fabricator/shared/hooks/use-data-table"
import { type DataTableTrack } from "@/registry/fabricator/shared/lib/data-table-column-model"
import { type DataTableGroupPlace } from "@/registry/fabricator/shared/lib/data-table-group-model"
import { DATA_TABLE_LABELS } from "@/registry/fabricator/shared/lib/data-table-labels"
import {
  type DataTableAlign,
  formatDataTableValue,
  getSearchText,
} from "@/registry/fabricator/shared/lib/data-table-model"
import { type Density } from "@/registry/native/ui/density"

type DataTableTable<TData extends RowData> = DataTableInstance<TData>
/** The table cell and header renderers receive: no React state helpers. */
type DataTableCoreTable<TData extends RowData> = Table<DataTableFeatures, TData>
type DataTableColumn<TData extends RowData> = Column<
  DataTableFeatures,
  TData,
  unknown
>
type DataTableSize = "sm" | "default" | "lg"

/** How the table looks; people change it from the settings in the header. */
type DataTableView = {
  /** Density: compact, default or comfortable. Unset follows the app. */
  size?: DataTableSize
  /** Hairlines between rows, or between rows and columns. */
  lines: "rows" | "grid"
  /** Tints every other row. */
  striped: boolean
  /** The footer of calculations. */
  footer: boolean
  /** Each row's place in the selection column, until rows are being picked. */
  numbered: boolean
}

const DEFAULT_VIEW: DataTableView = {
  lines: "rows",
  striped: false,
  footer: true,
  numbered: false,
}

const SIZE_DENSITY: Record<DataTableSize, Density> = {
  sm: "compact",
  default: "default",
  lg: "spacious",
}

class DataTableContextError extends Error {
  constructor(part: string, owner = "<DataTable>") {
    super(`${part} must be inside ${owner}.`)
    this.name = "DataTableContextError"
  }
}

// MARK: The frame

type DataTableViewValue = {
  variant: "card" | "flat"
  view: DataTableView
  setView: (patch: Partial<DataTableView>) => void
}

const DataTableViewContext = React.createContext<DataTableViewValue | null>(
  null
)

function useDataTableView(part: string) {
  const context = React.use(DataTableViewContext)
  if (!context) throw new DataTableContextError(`<${part}>`)
  return context
}

// MARK: The table

// A context can't know the rows of the table in it, so the value is kept
// untyped and each reader names its own, as `useDataTableContext<Deal>()`.
const DataTableTableContext = React.createContext<unknown>(null)

/** The table around a part, or the one passed to it. */
function useDataTablePart<TData extends RowData>(
  part: string,
  own?: DataTableTable<TData>
): DataTableTable<TData> {
  // Read only without one, so a part that has its table draws again with it
  // alone, not with every change around it.
  const table = own ?? React.use(DataTableTableContext)
  if (!table)
    throw new DataTableContextError(
      `<${part}> without a \`table\``,
      "a <DataTable> that has one"
    )
  // Only `DataTableTableScope` writes it, with a table.
  return table as DataTableTable<TData>
}

/** The same for a part that a cell or a header can hold, with less to it. */
function useDataTableCore<TData extends RowData>(
  part: string,
  own?: DataTableCoreTable<TData>
): DataTableCoreTable<TData> {
  const table = own ?? React.use(DataTableTableContext)
  if (!table)
    throw new DataTableContextError(
      `<${part}> without a \`table\``,
      "a <DataTable> that has one"
    )
  return table as DataTableCoreTable<TData>
}

/** Gives the parts inside it their table. */
function DataTableTableScope<TData extends RowData>({
  table,
  children,
}: {
  table: DataTableTable<TData> | undefined
  children: React.ReactNode
}) {
  const outer = React.use(DataTableTableContext)
  return (
    <DataTableTableContext value={table ?? outer}>
      {children}
    </DataTableTableContext>
  )
}

/** The table around a part that also works outside of one. */
function useOptionalDataTable() {
  const table = React.use(DataTableTableContext)
  // Only `DataTableTableScope` writes it, with a table.
  return table === null ? undefined : (table as DataTableTable<RowData>)
}

/**
 * The table around a part of yours: its state, its commands and every TanStack
 * method. Name your row type: `useDataTableContext<Deal>()`.
 */
function useDataTableContext<TData extends RowData>(): DataTableTable<TData> {
  const table = React.use(DataTableTableContext)
  if (!table)
    throw new DataTableContextError(
      "useDataTableContext()",
      "a <DataTable> that has a table"
    )
  return table as DataTableTable<TData>
}

// MARK: A line

/**
 * What every line of the table holds: its columns in order, and the ones it
 * draws. A wide table draws the columns in view and leaves room for the rest.
 */
type DataTableLineScope<TData extends RowData = RowData> = {
  columns: readonly DataTableColumn<TData>[]
  tracks: readonly DataTableTrack[]
  /** The column that opens rows with others under them. */
  treeColumnId?: string
}

const DataTableLineContext = React.createContext<unknown>(null)

function useDataTableLine<TData extends RowData>(
  part: string
): DataTableLineScope<TData> {
  const scope = React.use(DataTableLineContext)
  if (!scope) throw new DataTableContextError(part, "<DataTableContent>")
  // Only the content writes it, with the columns of the table around it.
  return scope as DataTableLineScope<TData>
}

// MARK: The column

const DataTableColumnContext = React.createContext<unknown>(null)

/** The column whose menu a part is in, or the one passed to it. */
function useDataTableColumn<TData extends RowData>(
  own?: DataTableColumn<TData>
): DataTableColumn<TData> {
  const context = React.use(DataTableColumnContext)
  const column = own ?? context
  if (!column)
    throw new DataTableContextError(
      "A part without a `column`",
      "a column’s menu"
    )
  // Only a column's menu writes it.
  return column as DataTableColumn<TData>
}

// MARK: The layout

/** Pinned columns ride the sideways scroll on the native driver. */
type DataTablePins = {
  start: Animated.AnimatedInterpolation<number>
  end: Animated.AnimatedInterpolation<number>
  startEdge: Animated.AnimatedInterpolation<number>
  endEdge: Animated.AnimatedInterpolation<number>
}

/** Where the content places its columns: every row, head and total reads it. */
type DataTableLayout = {
  widths: Readonly<Record<string, number>>
  /** The table's width, and the part of it on screen. */
  width: number
  viewportWidth: number
  pins: DataTablePins
  /** How far it is scrolled sideways, on the native driver. */
  scrollX: Animated.Value
}

const DataTableLayoutContext = React.createContext<DataTableLayout | null>(null)

function useDataTableLayout(part: string) {
  const layout = React.use(DataTableLayoutContext)
  if (!layout) throw new DataTableContextError(part, "<DataTableContent>")
  return layout
}

/** While rows are being picked, a press anywhere on one picks it. */
const DataTablePickingContext = React.createContext(false)

// MARK: The row

/** A row being drawn. */
type DataTableRowState<TData extends RowData = RowData> = {
  row: Row<DataTableFeatures, TData>
  /** Its number, from 1, across pages and folded groups; of a row under
   * another, that one's. */
  number: number
  isSelected: boolean
  /** The one `openId` names. */
  isOpen: boolean
  /** How many rows it is under. */
  depth: number
  /** Whether it can show rows under it, and does. */
  canExpand: boolean
  isExpanded: boolean
  group?: DataTableGroupPlace
}

type DataTableRowScope<TData extends RowData = RowData> = {
  state: DataTableRowState<TData>
  /** Its place among the rows and headers drawn. */
  position: number
  isOdd: boolean
  /** The columns whose cells edit in this row. */
  editable: ReadonlySet<string>
  isClickable: boolean
  /** Whether it can be picked: there is a checkbox column, and no rule against. */
  isPickable: boolean
  hasMenu: boolean
  /** What an app puts on a cell, beside ours. */
  getCellProps?: DataTableCellProps<TData>
  /** Whether a press picks rows for now, asked at the press. */
  isPicking: () => boolean
  onOpen: (row: Row<DataTableFeatures, TData>) => void
  onPick: (row: Row<DataTableFeatures, TData>, value: boolean) => void
  /** Opens its menu. */
  onMenu: (row: Row<DataTableFeatures, TData>, number: number) => void
}

/** Props of an app's own for a cell of a row: a color, a handler, a label. */
type DataTableCellProps<TData extends RowData = RowData> = (
  cell: Cell<DataTableFeatures, TData, unknown>
) => React.ComponentProps<typeof View> | undefined

const DataTableRowContext = React.createContext<unknown>(null)

function useDataTableRowScope<TData extends RowData>(
  part: string
): DataTableRowScope<TData> {
  const scope = React.use(DataTableRowContext)
  if (!scope)
    throw new DataTableContextError(part, "a row of <DataTableContent>")
  // Only the content writes it, for the rows of the table around it.
  return scope as DataTableRowScope<TData>
}

/** The row around a part of yours, inside `renderRow` or a cell. */
function useDataTableRow<TData extends RowData>(): DataTableRowState<TData> {
  return useDataTableRowScope<TData>("useDataTableRow()").state
}

// MARK: The group

type DataTableGroupScope = {
  group: DataTableGroupPlace
  position: number
  /** Folds it, or opens it again. */
  onToggle: () => void
}

const DataTableGroupContext = React.createContext<DataTableGroupScope | null>(
  null
)

function useDataTableGroupScope(part: string) {
  const scope = React.use(DataTableGroupContext)
  if (!scope)
    throw new DataTableContextError(part, "a group of <DataTableContent>")
  return scope
}

/** The group whose header a part of yours is in, inside `renderGroup`. */
function useDataTableGroup(): DataTableGroupPlace {
  return useDataTableGroupScope("useDataTableGroup()").group
}

// MARK: Readings

function getLabels<TData extends RowData>(table: DataTableCoreTable<TData>) {
  return table.options.meta?.labels ?? DATA_TABLE_LABELS
}

/** Every type starts under its name here: a phone shows two columns at a time. */
function getColumnAlign<TData extends RowData>(
  column: DataTableColumn<TData>
): DataTableAlign {
  const meta = column.columnDef.meta
  return meta?.align ?? (meta?.kind ? "center" : "start")
}

/** The column that opens rows: the one asked for, the record's name, or the first. */
function getTreeColumnId<TData extends RowData>(
  columns: readonly DataTableColumn<TData>[],
  asked: string | undefined
) {
  const data = columns.filter((column) => !column.columnDef.meta?.kind)
  const column =
    data.find(({ id }) => id === asked) ??
    data.find(({ columnDef }) => columnDef.meta?.primary) ??
    data[0]
  return column?.id
}

/** A row by the name its tree shows it under, for the words of its controls. */
function getRowName<TData extends RowData>(
  row: Row<DataTableFeatures, TData>,
  columns: readonly DataTableColumn<TData>[],
  columnId: string | undefined
) {
  const id = columnId ?? getTreeColumnId(columns, undefined)
  const column = columns.find((other) => other.id === id)
  return column
    ? getSearchText(row.getValue(column.id), column.columnDef.meta?.options)
    : row.id
}

/**
 * The pinned column whose cells draw the line rows scroll under: the last
 * one pinned to the start, the first one pinned to the end.
 */
function getPinEdge<TData extends RowData>(column: DataTableColumn<TData>) {
  const pinned = column.getIsPinned()
  if (pinned === "start" && column.getIsLastColumn("start")) return "start"
  if (pinned === "end" && column.getIsFirstColumn("end")) return "end"
  return undefined
}

function getFormat<TData extends RowData>(
  column: DataTableColumn<TData>,
  table: DataTableCoreTable<TData>
) {
  return {
    ...column.columnDef.meta?.format,
    locale: table.options.meta?.locale,
    now: table.options.meta?.now,
  }
}

function formatCount<TData extends RowData>(
  table: DataTableCoreTable<TData>,
  count: number
) {
  return formatDataTableValue("number", count, {
    locale: table.options.meta?.locale,
  })
}

/**
 * Renders `children` again only when one of `deps` changes, like a memo
 * that doesn't depend on the row type. It keeps rows still while the table
 * around them changes.
 */
const DataTableMemo = React.memo(
  function DataTableMemo({
    children,
  }: {
    deps: readonly unknown[]
    children: () => React.ReactNode
  }) {
    return children()
  },
  (previous, next) =>
    previous.deps.length === next.deps.length &&
    previous.deps.every((dep, index) => Object.is(dep, next.deps[index]))
)

export {
  DataTableColumnContext,
  DataTableContextError,
  DataTableGroupContext,
  DataTableLayoutContext,
  DataTableLineContext,
  DataTableMemo,
  DataTablePickingContext,
  DataTableRowContext,
  DataTableTableScope,
  DataTableViewContext,
  DEFAULT_VIEW,
  formatCount,
  getColumnAlign,
  getFormat,
  getLabels,
  getPinEdge,
  getRowName,
  getTreeColumnId,
  SIZE_DENSITY,
  useDataTableColumn,
  useDataTableContext,
  useDataTableCore,
  useDataTableGroup,
  useDataTableGroupScope,
  useDataTableLayout,
  useDataTableLine,
  useDataTablePart,
  useDataTableRow,
  useDataTableRowScope,
  useDataTableView,
  useOptionalDataTable,
  type DataTableCellProps,
  type DataTableColumn,
  type DataTableCoreTable,
  type DataTableGroupScope,
  type DataTableLayout,
  type DataTableLineScope,
  type DataTablePins,
  type DataTableRowScope,
  type DataTableRowState,
  type DataTableSize,
  type DataTableTable,
  type DataTableView,
  type DataTableViewValue,
}
