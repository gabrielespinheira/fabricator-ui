"use client"

// What the Data Table's parts share: the table around them, how it looks, the
// column or the row they are in, and small readings every part repeats.
import * as React from "react"
import {
  type Column,
  type Row,
  type RowData,
  type Table,
} from "@tanstack/react-table"

import {
  type DataTableFeatures,
  type DataTableInstance,
} from "@/registry/bases/__base__/hooks/use-data-table"
import { type DataTableGroupPlace } from "@/registry/bases/__base__/lib/data-table-group-model"
import { DATA_TABLE_LABELS } from "@/registry/bases/__base__/lib/data-table-labels"
import {
  type DataTableAlign,
  formatDataTableValue,
  getColumnTypeDefaults,
} from "@/registry/bases/__base__/lib/data-table-model"
import { type Density } from "@/registry/bases/__base__/ui/density"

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
  /** Density: compact, default or comfortable. Unset follows the page. */
  size?: DataTableSize
  /** Hairlines between rows, or between rows and columns. */
  lines: "rows" | "grid"
  /** Tints every other row. */
  striped: boolean
  /** The footer of calculations. */
  footer: boolean
  /** Each row's place in the selection column, until it's lit or picked. */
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
  // Read only without one, so a part that has its table draws again with it
  // alone, not with every change around it.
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

// MARK: The row

/** A row being drawn. */
type DataTableRowState<TData extends RowData = RowData> = {
  row: Row<DataTableFeatures, TData>
  /** Its number, from 1, across pages and folded groups. */
  number: number
  isSelected: boolean
  /** The one `openId` names. */
  isOpen: boolean
  group?: DataTableGroupPlace
}

type DataTableRowScope<TData extends RowData = RowData> = {
  state: DataTableRowState<TData>
  /** Its place among the rows and headers drawn. */
  position: number
  /** The same for `aria-rowindex`: the table's header is 1. */
  rowIndex: number
  isOdd: boolean
  columns: readonly DataTableColumn<TData>[]
  /** Where the empty column that takes the room left goes. */
  fillerIndex: number
  /** The columns whose cells edit in this row. */
  editable: ReadonlySet<string>
  isClickable: boolean
  /** Whether its checkbox works, when the app has a rule for it. */
  isPickable: boolean
  hasMenu: boolean
  /** Presses and keys on the row. */
  onOpen: (
    row: Row<DataTableFeatures, TData>,
    source: "pointer" | "key"
  ) => void
  /** Opens its menu at a point, or under what was pressed. */
  onMenu: (
    row: Row<DataTableFeatures, TData>,
    trigger: HTMLElement,
    point?: { x: number; y: number }
  ) => void
  /** Reads the height of a row that an app draws. */
  measure?: (element: HTMLTableRowElement | null) => void
}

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
  rowIndex: number
  /** Every column and the empty one, for a cell across them all. */
  columnCount: number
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

function getColumnAlign<TData extends RowData>(
  column: DataTableColumn<TData>
): DataTableAlign {
  const meta = column.columnDef.meta
  if (meta?.align) return meta.align
  if (meta?.kind) return "center"
  return meta?.type ? getColumnTypeDefaults(meta.type).align : "start"
}

function getCssName(id: string) {
  return id.replace(/[^a-zA-Z0-9_-]/g, "_")
}

/** A pinned column's cells find their offset in the table's pin rules. */
function getPinColumn<TData extends RowData>(column: DataTableColumn<TData>) {
  return column.getIsPinned() ? getCssName(column.id) : undefined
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

function toggleData(element: HTMLElement, key: string, on: boolean) {
  if (on) element.dataset[key] = ""
  else delete element.dataset[key]
}

/**
 * Renders `children` again only when one of `deps` changes, like a memo
 * that doesn't depend on the row type. It keeps rows, the header and the
 * footer still while the body scrolls.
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
  DataTableMemo,
  DataTableRowContext,
  DataTableTableScope,
  DataTableViewContext,
  DEFAULT_VIEW,
  formatCount,
  getColumnAlign,
  getCssName,
  getFormat,
  getLabels,
  getPinColumn,
  getPinEdge,
  SIZE_DENSITY,
  toggleData,
  useDataTableColumn,
  useDataTableContext,
  useDataTableCore,
  useDataTableGroup,
  useDataTableGroupScope,
  useDataTablePart,
  useDataTableRow,
  useDataTableRowScope,
  useDataTableView,
  useOptionalDataTable,
  type DataTableColumn,
  type DataTableCoreTable,
  type DataTableGroupScope,
  type DataTableRowScope,
  type DataTableRowState,
  type DataTableSize,
  type DataTableTable,
  type DataTableView,
  type DataTableViewValue,
}
