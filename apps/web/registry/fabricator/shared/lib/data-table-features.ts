// A TanStack table as the Data Table sets it up: the features it draws, what
// a column says about itself, the defaults of each column type, and the rows
// to draw in order, with or without groups and pages. The hook, the parts and
// React Native share it.
import { type ComponentType, type ReactNode } from "react"
import {
  type CellData,
  type Column,
  type ColumnDef,
  columnFacetingFeature,
  columnFilteringFeature,
  type ColumnHelper,
  columnOrderingFeature,
  columnPinningFeature,
  type ColumnPinningState,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFacetedMinMaxValues,
  createFacetedRowModel,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  type FilterFn,
  globalFilteringFeature,
  metaHelper,
  type Row,
  type RowData,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  type SortFn,
  type Table,
  type TableFeatures,
  tableFeatures,
  type TableOptions,
} from "@tanstack/react-table"

import {
  createGroupLayout,
  createGroupOrder,
  type DataTableGroup,
  type DataTableGroupCount,
  type DataTableGroupingState,
  type DataTableGroupLayout,
  type DataTableGroupOrder,
  type DataTableGroupPlace,
  type DataTableRowRange,
  getValueGroup,
  groupRows,
} from "./data-table-group-model"
import { type DataTableLabels } from "./data-table-labels"
import {
  compareEmptyValues,
  createCellComparator,
  type DataTableAggregate,
  type DataTableAlign,
  type DataTableColumnType,
  type DataTableEmptyValues,
  type DataTableFormatOptions,
  type DataTableOption,
  getColumnTypeDefaults,
  getFilterKind,
  isFilterActive,
  isSearchable,
  matchesFilter,
  toSearchText,
} from "./data-table-model"
import {
  createTreeLayout,
  flattenRows,
  getRowsUnder,
  isRowOpen,
} from "./data-table-tree-model"

/** What a column tells the Data Table about itself, under `meta`. */
export type DataTableColumnMeta = {
  /** Picks the cell, filter, sort, editor, alignment and calculations. */
  type?: DataTableColumnType
  /** A column the table draws itself: the selection checkboxes or row actions. */
  kind?: "select" | "actions"
  /** The header text, the column's name in menus. */
  label?: string
  /**
   * Replaces the type's icon in the header. `null` leaves the name on its own,
   * with the arrow after it while it sorts; lists of columns keep the type's.
   */
  icon?: ComponentType<{ className?: string }> | null
  /** The values of a status, person or tags column, in sort order. */
  options?: DataTableOption[]
  format?: DataTableFormatOptions
  /** The footer's calculation. People can change it from the footer. */
  aggregate?: DataTableAggregate
  align?: DataTableAlign
  /** The record's name: foreground and medium weight. */
  primary?: boolean
  /** Pins the column to an edge on first render. */
  pin?: "start" | "end"
  /** Cells edit in place, with the editor the type calls for. Needs `onCellChange`. */
  editable?: boolean
  /**
   * Draws the editor of an editable cell in place of the type's. It gets the
   * cell, and `useCellEditor()` reads the same inside a component of yours.
   */
  renderEditor?: (editor: DataTableCellEditor) => ReactNode
  /** Which end empty cells sort to, both ways. Default: the table's `emptyValues`. */
  emptyValues?: DataTableEmptyValues
  /**
   * Whether rows can group by it, once the table groups. Default: a status, a
   * person or a checkbox can.
   */
  groupable?: boolean
}

/** A cell being edited, as an editor of yours gets it. */
export type DataTableCellEditor<Record = unknown, Value = unknown> = {
  /** The record the cell is in. */
  row: Record
  rowId: string
  columnId: string
  /** The column's name, to name what you draw. */
  label: string
  value: Value
  /** The cell as it reads, for a button that opens your editor. */
  content: ReactNode
  isOpen: boolean
  /** Starts editing, through the `edit-cell` command. */
  open: () => void
  close: () => void
  /** Saves a new value, unless nothing changed. */
  commit: (value: unknown) => void
}

/**
 * Footer calculations a server worked out over every matching row. The first
 * and last day of a column of days are days too (`2026-12-29`).
 */
export type DataTableAggregates = Record<
  string,
  Partial<Record<DataTableAggregate, number | string | null>>
>

export type DataTableCellChange<TData> = {
  row: TData
  rowId: string
  columnId: string
  value: unknown
  /**
   * With `load`: puts the edited row in place, so the change shows at once.
   * Not for a row under another: only the app knows where it goes.
   */
  replaceRow?: (row: TData) => void
}

/** The column rows group by, a group's rule, and the ways to change them. */
export type DataTableGrouping = {
  state: DataTableGroupingState
  /** Changes part of the state. */
  change: (patch: Partial<DataTableGroupingState>) => void
  /** The app's own group of a record; `undefined` leaves it to the column. */
  getGroup?: (
    record: unknown,
    by: string
  ) => DataTableGroup | string | null | undefined
  compareGroups?: DataTableGroupOrder
}

/** Which rows of a tree the calculations in the footer read. */
export type DataTableTreeScope = "top" | "leaves" | "all"

/** Rows with rows under them: which column draws them, and what counts. */
export type DataTableTree = {
  /** The column with the chevrons; undefined leaves the choice to the table. */
  columnId?: string | false
  calculateOver: DataTableTreeScope
}

export type DataTableLoaderStatus = "loading" | "refreshing" | "error" | "idle"

export type DataTableLoaderState = {
  /** `loading` before the first rows, `refreshing` while a new view loads. */
  status: DataTableLoaderStatus
  /** How many rows match the view, loaded or not. */
  total: number
  /** Rows one request asks for. */
  windowSize: number
  /** Rows load as they come into view, instead of a page at a time. */
  isWindowed: boolean
  /** The groups the loader counted, in the order their rows come. */
  groups?: readonly DataTableGroupCount[]
  /** The table's row at a position, or undefined while its window loads. */
  rowIndexAt: (position: number) => number | undefined
  /** A row's position among every match. */
  positionOf: (rowIndex: number) => number
  /**
   * The positions in view: their windows load, at once while the scroll is
   * slow and when it settles while it's fast.
   */
  requestRange: (start: number, end: number) => void
  /** The same for rows with folded groups between them. */
  requestRanges: (ranges: readonly DataTableRowRange[]) => void
  /** Windows whose request failed; `retryWindow` asks again. */
  failedWindows: ReadonlySet<number>
  retryWindow: (window: number) => void
  /** Asks for the whole view again, after it failed. */
  retry: () => void
  error: unknown
  aggregates?: DataTableAggregates
  /** Changes when rows for a new view arrive. */
  resultKey: string | null
}

/** What a cell or a header tells a command, which reads the table itself. */
export type DataTableCellCommand = {
  source?: "pointer" | "key" | "menu" | "button"
  rowId?: string
  columnId?: string
  value?: unknown
  /** The ids of every row it's about, when that's more than the one. */
  rowIds?: readonly string[]
  startEditing?: () => void
}

export type DataTableMeta = {
  locale: string
  labels: DataTableLabels
  /** Relative dates count from here. Fixed per table so rows agree. */
  now: number
  /** Rows come a page at a time instead of all in one scroll. */
  paginate: boolean
  /** Whether the header's end holds the settings button. */
  settings: boolean
  /** Whether rows have a menu: a command of the app's names it. */
  hasRowMenu: boolean
  loader?: DataTableLoaderState
  /** Only for a table that groups. */
  grouping?: DataTableGrouping
  /** Only for a table whose rows can have rows under them. */
  tree?: DataTableTree
  editCell?: (rowId: string, columnId: string, value: unknown) => void
  /** Runs a command from a cell or a header, always the latest one. */
  runCommand: (id: string, cell: DataTableCellCommand) => boolean
}

export const dataTableFeatures = tableFeatures({
  columnFacetingFeature,
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  facetedRowModel: createFacetedRowModel(),
  facetedMinMaxValues: createFacetedMinMaxValues(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
  columnMeta: metaHelper<DataTableColumnMeta>(),
  tableMeta: metaHelper<DataTableMeta>(),
})

export type DataTableFeatures = typeof dataTableFeatures

export type DataTableColumns<TData extends RowData> = TableOptions<
  DataTableFeatures,
  TData
>["columns"]

/**
 * TanStack's column helper, typed for the Data Table's features. With features
 * of your own on the table, name them, and a cell's row and table have them
 * too: `createDataTableColumnHelper<Deal, typeof features>()`.
 */
export function createDataTableColumnHelper<
  TData extends RowData,
  // Without features of its own, a table has only ours.
  // oxlint-disable-next-line typescript/no-empty-object-type
  TExtra extends TableFeatures = {},
>() {
  const helper = createColumnHelper<DataTableFeatures & TExtra, TData>()
  // A table takes columns by our features; what a cell of these reads beside
  // them is there once the table has the features it names.
  return helper as unknown as DataTableColumnHelper<TData, TExtra>
}

type DataTableColumnHelper<
  TData extends RowData,
  TExtra extends TableFeatures,
> = [keyof TExtra] extends [never]
  ? ColumnHelper<DataTableFeatures, TData>
  : Omit<ColumnHelper<DataTableFeatures & TExtra, TData>, "columns"> & {
      columns: (
        // Each column has a value type of its own, as TanStack's helper does.
        columns: readonly ColumnDef<DataTableFeatures & TExtra, TData, any>[]
      ) => ColumnDef<DataTableFeatures, TData, any>[]
    }

// MARK: Columns

function getTypeDefaults<TData extends RowData>(
  meta: DataTableColumnMeta,
  locale: string,
  emptyValues: DataTableEmptyValues
) {
  if (!meta.type) return {}
  const type = meta.type
  const kind = getFilterKind(type)
  const defaults = getColumnTypeDefaults(type)
  const filterFn: FilterFn<DataTableFeatures, TData> = Object.assign(
    (row: Row<DataTableFeatures, TData>, columnId: string, filter: unknown) =>
      matchesFilter(
        kind,
        row.getValue(columnId),
        filter,
        row.table.options.meta?.now
      ),
    { autoRemove: (filter: unknown) => !isFilterActive(kind, filter) }
  )
  const compare = createCellComparator({ type, options: meta.options }, locale)
  const sortFn: SortFn<DataTableFeatures, TData> = (rowA, rowB, columnId) => {
    const a = rowA.getValue(columnId)
    const b = rowB.getValue(columnId)
    const empty = compareEmptyValues(a, b, meta.emptyValues ?? emptyValues)
    if (empty === undefined) return compare(a, b)
    // TanStack turns this around for a descending or inverted column. Turned
    // here first, empty cells keep their end.
    const { table } = rowA
    const sort = table.atoms.sorting.get().find(({ id }) => id === columnId)
    const inverted = table.getColumn(columnId)?.columnDef.invertSorting ?? false
    return (sort?.desc ?? false) === inverted ? empty : -empty
  }
  return {
    size: defaults.size,
    minSize: defaults.minSize,
    sortDescFirst: defaults.sortDescFirst,
    enableGlobalFilter: isSearchable(type),
    filterFn,
    sortFn,
    // Ours puts empty cells at their end, missing values among them.
    sortUndefined: false as const,
  }
}

const DISPLAY_SIZES = { select: 44, actions: 52 }

// The table's settings live in the header of the actions column; a table
// without one gets an empty actions column to hold them.
const OPTIONS_COLUMN = {
  id: "options",
  meta: { kind: "actions" },
  cell: () => null,
} satisfies Pick<DataTableColumns<RowData>[number], "id" | "meta" | "cell">

/** Whether it's the column the table adds, for its settings and row menus. */
export function isOptionsColumn<TData extends RowData>(
  column: Column<DataTableFeatures, TData, unknown>
) {
  const cell: unknown = column.columnDef.cell
  return cell === OPTIONS_COLUMN.cell
}

type DataTableColumnDef<TData extends RowData> = DataTableColumns<TData>[number]

/** The columns with cells: groups left out, and the ones in them let in. */
function getLeafColumns<TData extends RowData>(
  columns: DataTableColumns<TData>
): DataTableColumnDef<TData>[] {
  return columns.flatMap((column) => {
    const own = getOwnColumns(column)
    return own ? getLeafColumns(own) : [column]
  })
}

/** The columns under a group, or nothing for a column with cells. */
function getOwnColumns<TData extends RowData>(
  column: DataTableColumnDef<TData>
): DataTableColumns<TData> | undefined {
  return "columns" in column && column.columns?.length
    ? (column.columns as DataTableColumns<TData>)
    : undefined
}

function withOptionsColumn<TData extends RowData>(
  columns: DataTableColumns<TData>
): DataTableColumns<TData> {
  const hasActions = getLeafColumns(columns).some(
    (column) => column.meta?.kind === "actions"
  )
  return hasActions ? columns : [...columns, OPTIONS_COLUMN]
}

export function withTypeDefaults<TData extends RowData>(
  columns: DataTableColumns<TData>,
  locale: string,
  emptyValues: DataTableEmptyValues,
  settings: boolean
): DataTableColumns<TData> {
  return (settings ? withOptionsColumn(columns) : columns).map((column) => {
    const own = getOwnColumns(column)
    if (own)
      return {
        ...column,
        columns: withTypeDefaults(own, locale, emptyValues, false),
      }
    const meta = column.meta ?? {}
    if (meta.kind) {
      const size = DISPLAY_SIZES[meta.kind]
      return {
        size,
        minSize: size,
        maxSize: size,
        enableSorting: false,
        enableHiding: false,
        enableResizing: false,
        enableColumnFilter: false,
        enableGlobalFilter: false,
        ...column,
      }
    }
    return { ...getTypeDefaults<TData>(meta, locale, emptyValues), ...column }
  })
}

function getColumnId<TData extends RowData>(
  column: ColumnDef<DataTableFeatures, TData, unknown>
) {
  if (column.id) return column.id
  if ("accessorKey" in column && column.accessorKey !== undefined) {
    return String(column.accessorKey).replaceAll(".", "_")
  }
  return undefined
}

/** Where each column starts pinned: selection first, actions last, then `meta.pin`. */
export function getInitialPinning<TData extends RowData>(
  columns: DataTableColumns<TData>
): ColumnPinningState {
  const start: string[] = []
  const end: string[] = []
  for (const column of getLeafColumns(columns)) {
    const id = getColumnId(column)
    if (!id) continue
    const meta = column.meta
    if (meta?.kind === "select" || meta?.pin === "start") start.push(id)
    if (meta?.kind === "actions" || meta?.pin === "end") end.push(id)
  }
  return { start, end }
}

// MARK: Search

// TanStack types this option for any table, so the meta is read untyped.
export function canSearchColumn<
  TFeatures extends TableFeatures,
  TData extends RowData,
  TValue extends CellData,
>(column: Column<TFeatures, TData, TValue>) {
  const meta: unknown = column.columnDef.meta
  return (
    typeof meta === "object" &&
    meta !== null &&
    "type" in meta &&
    typeof meta.type === "string" &&
    isSearchable(meta.type)
  )
}

// Each cell's search text, lowercased once and kept until its row's data or
// its column's definition changes, so a keystroke over 10,000 rows compares
// strings instead of rebuilding them.
const searchTexts = new WeakMap<object, WeakMap<object, string>>()
let lastQuery = ""
let lastNeedle = ""

function toNeedle(query: unknown) {
  const text = String(query)
  if (text !== lastQuery) {
    lastQuery = text
    lastNeedle = text.trim().toLowerCase()
  }
  return lastNeedle
}

export function searchRow<TData extends RowData>(
  row: Row<DataTableFeatures, TData>,
  columnId: string,
  query: unknown
) {
  const needle = toNeedle(query)
  if (needle === "") return true
  const definition = row.table.getColumn(columnId)?.columnDef
  const original: unknown = row.original
  if (!definition || typeof original !== "object" || original === null) {
    return toSearchText(row.getValue(columnId)).includes(needle)
  }
  let texts = searchTexts.get(definition)
  if (!texts) {
    texts = new WeakMap()
    searchTexts.set(definition, texts)
  }
  let text = texts.get(original)
  if (text === undefined) {
    text = toSearchText(row.getValue(columnId), definition.meta?.options)
    texts.set(original, text)
  }
  return text.includes(needle)
}

// MARK: Rows

/** What the table draws at one place. */
export type DataTableRowEntry<TData extends RowData> =
  | { kind: "group"; group: DataTableGroupPlace }
  | {
      kind: "row"
      /** Missing while it loads. */
      row: Row<DataTableFeatures, TData> | undefined
      /** Its position among every match, as a loader counts them. */
      index: number
      /** Its number for people, from 0: folded rows count, hidden ones don't. */
      place: number
      group?: DataTableGroupPlace
    }

/** The rows of a table in the order they're drawn, group headers among them. */
export type DataTableRows<TData extends RowData> = {
  isGrouped: boolean
  /** Headers and rows to draw: a page of them, or all. */
  size: number
  /** The same over every page. */
  lineCount: number
  at: (position: number) => DataTableRowEntry<TData> | undefined
  keyAt: (position: number) => string
  /** Every group with rows, hidden ones included. */
  groups: DataTableGroupLayout["groups"]
  /** What "all" and a range select: rows drawn or folded, once loaded. */
  selectable: readonly Row<DataTableFeatures, TData>[]
  /** The rows of one group, folded or not, once loaded. */
  getGroupRows: (id: string) => readonly Row<DataTableFeatures, TData>[]
  /** What the footer counts: every match but those of hidden groups. */
  counted: readonly Row<DataTableFeatures, TData>[]
  /** Where the header of the group around a place is. */
  headerOf: (position: number) => number | undefined
  /** The positions a loader needs between two places. */
  getRanges: (first: number, last: number) => readonly DataTableRowRange[]
  /** Rows to page through: of a tree, the top ones. */
  rowCount: number
  pageCount: number
  pageIndex: number
}

/** The same before rows of a tree open. */
type DataTableTopRows<TData extends RowData> = DataTableRows<TData> & {
  /** The rows here: a page of them, all, or what a loader has. */
  source: readonly Row<DataTableFeatures, TData>[]
  /** Where one of them is drawn; not at all in a folded group. */
  positionOf: (index: number) => number | undefined
}

const GROUP_TYPES: ReadonlySet<DataTableColumnType> = new Set([
  "status",
  "person",
  "boolean",
])

/** Whether rows can group by a column. */
export function canGroupColumn({ kind, type, groupable }: DataTableColumnMeta) {
  if (kind) return false
  return groupable ?? (type !== undefined && GROUP_TYPES.has(type))
}

type Grouped<TData extends RowData> = {
  rows: readonly Row<DataTableFeatures, TData>[]
  groups: readonly DataTableGroupCount[]
}

function groupTableRows<TData extends RowData>(
  table: Table<DataTableFeatures, TData>,
  rows: readonly Row<DataTableFeatures, TData>[],
  by: string
): Grouped<TData> {
  const { meta } = table.options
  const { grouping, labels, locale } = meta ?? {}
  const column = table.getAllLeafColumns().find(({ id }) => id === by)
  const options = column?.columnDef.meta?.options
  const words = { yes: labels?.yes ?? "Yes", no: labels?.no ?? "No" }
  return groupRows(
    rows,
    (row) => {
      const own = grouping?.getGroup?.(row.original, by)
      if (typeof own === "string") return getValueGroup(own, options, words)
      if (own !== undefined) return own
      return column ? getValueGroup(row.getValue(by), options, words) : null
    },
    {
      order: grouping?.compareGroups ?? createGroupOrder(options, locale),
      noGroup: labels?.noGroup ?? "",
    }
  )
}

// Grouping walks every row, and a view holds a lookup per place, so each is
// kept with the rows it came from until something it reads changes. Cells,
// the header and the pages all ask for it.
const groupedRows = new WeakMap<object, Kept>()
const rowViews = new WeakMap<object, Kept>()
const treeViews = new WeakMap<object, Kept>()

type Kept = { from: readonly unknown[]; result: unknown }

function keep<Result>(
  cache: WeakMap<object, Kept>,
  key: object,
  from: readonly unknown[],
  make: () => Result
): Result {
  const kept = cache.get(key)
  if (
    kept &&
    kept.from.length === from.length &&
    kept.from.every((value, index) => Object.is(value, from[index]))
  ) {
    // Written below, under the same key, by the same caller.
    return kept.result as Result
  }
  const result = make()
  cache.set(key, { from, result })
  return result
}

/**
 * Whether anything says which group a row is in: the server, a rule of the
 * app's, or the column. A saved view can outlive its column, and its rows
 * then stand on their own, not all under "No value".
 */
function canGroupRows<TData extends RowData>(
  table: Table<DataTableFeatures, TData>,
  by: string
) {
  const { loader, grouping } = table.options.meta ?? {}
  if (loader) return loader.groups !== undefined
  return (
    grouping?.getGroup !== undefined ||
    table.getAllLeafColumns().some(({ id }) => id === by)
  )
}

/**
 * The rows a table draws, in order: the page, everything in one scroll, or
 * groups with their headers, and under each open row the ones it holds. It
 * takes the table a cell or a header gets too.
 */
export function getDataTableRows<TData extends RowData>(
  table: Table<DataTableFeatures, TData>
): DataTableRows<TData> {
  const top = getTopRows(table)
  const { meta, getIsRowExpanded, getRowCanExpand } = table.options
  if (!meta?.tree) return top
  return keep(
    treeViews,
    top,
    [
      meta.tree,
      table.atoms.expanded.get(),
      isSearchingHere(table),
      getIsRowExpanded,
      getRowCanExpand,
    ],
    () => createTreeRows(table, top)
  )
}

/** Whether rows are left out here, and not by a server that knows better. */
function isSearchingHere<TData extends RowData>(
  table: Table<DataTableFeatures, TData>
) {
  return (
    !table.options.manualFiltering &&
    (table.atoms.columnFilters.get().length > 0 ||
      String(table.atoms.globalFilter.get() ?? "").trim() !== "")
  )
}

/** Whether a row shows what is under it, unless an app has its own rule. */
export function getIsTreeRowOpen<TData extends RowData>(
  row: Row<DataTableFeatures, TData>
) {
  const { table } = row
  return isRowOpen(table.atoms.expanded.get(), row.id, isSearchingHere(table))
}

function createTreeRows<TData extends RowData>(
  table: Table<DataTableFeatures, TData>,
  top: DataTableTopRows<TData>
): DataTableRows<TData> {
  const calculateOver = table.options.meta?.tree?.calculateOver ?? "top"
  const isOpen = (row: Row<DataTableFeatures, TData>) =>
    row.getIsExpanded() && row.getCanExpand()
  const opened: { position: number; count: number }[] = []
  const under = new Map<
    number,
    readonly (Row<DataTableFeatures, TData> | undefined)[]
  >()
  top.source.forEach((row, index) => {
    if (!isOpen(row)) return
    const position = top.positionOf(index)
    if (position === undefined) return
    const rows = getRowsUnder(row, isOpen)
    opened.push({ position, count: rows.length })
    under.set(position, rows)
  })
  // A loader's windows arrive in any order.
  opened.sort((a, b) => a.position - b.position)
  const layout = createTreeLayout({ size: top.size, opened })
  const at = (place: number): DataTableRowEntry<TData> | undefined => {
    const { position, child } = layout.at(place)
    const entry = top.at(position)
    if (child === undefined || entry?.kind !== "row") return entry
    return { ...entry, row: under.get(position)?.[child] }
  }
  return {
    ...top,
    size: layout.size,
    lineCount: top.lineCount + layout.size - top.size,
    at,
    keyAt: (place) => {
      const { position, child } = layout.at(place)
      if (child === undefined) return top.keyAt(position)
      return (
        under.get(position)?.[child]?.id ??
        `pending-${top.keyAt(position)}-${child}`
      )
    },
    selectable: flattenRows(top.selectable),
    getGroupRows: (id) => flattenRows(top.getGroupRows(id)),
    counted:
      calculateOver === "top"
        ? top.counted
        : flattenRows(top.counted).filter(
            (row) => calculateOver === "all" || row.subRows.length === 0
          ),
    headerOf: (place) => {
      const header = top.headerOf(layout.at(place).position)
      return header === undefined ? undefined : layout.placeOf(header)
    },
    getRanges: (first, last) =>
      top.getRanges(layout.at(first).position, layout.at(last).position),
  }
}

function getTopRows<TData extends RowData>(
  table: Table<DataTableFeatures, TData>
): DataTableTopRows<TData> {
  const { meta } = table.options
  const { loader, grouping, paginate = false } = meta ?? {}
  const by = grouping?.state.by
  const page = paginate ? table.atoms.pagination.get() : undefined
  if (by && canGroupRows(table, by)) {
    const rows = table.getPrePaginatedRowModel().rows
    return keep(
      rowViews,
      rows,
      [by, grouping, loader, page, meta?.labels, table.options.columns],
      () => createGroupedRows(table, rows, by)
    )
  }
  const { rows } = table.getRowModel()
  return keep(rowViews, rows, [loader, page, table.getRowCount()], () => {
    const isWindowed = loader?.isWindowed ?? false
    const offset = page && !isWindowed ? page.pageIndex * page.pageSize : 0
    const rowAt = (position: number) => {
      const index = isWindowed ? loader?.rowIndexAt(position) : position
      return index === undefined ? undefined : rows[index]
    }
    const size = isWindowed ? (loader?.total ?? 0) : rows.length
    const rowCount = table.getRowCount()
    return {
      isGrouped: false,
      source: rows,
      positionOf: (index) =>
        isWindowed ? (loader?.positionOf(index) ?? index) : index,
      size,
      lineCount: rowCount,
      at: (position) =>
        position < 0 || position >= size
          ? undefined
          : {
              kind: "row",
              row: rowAt(position),
              index: position,
              place: offset + position,
            },
      keyAt: (position) => rowAt(position)?.id ?? `pending-${position}`,
      groups: [],
      selectable: rows,
      getGroupRows: () => [],
      counted: table.getFilteredRowModel().rows,
      headerOf: () => undefined,
      getRanges: (first, last) => [{ start: first, end: last + 1 }],
      rowCount,
      pageCount: page ? table.getPageCount() : 1,
      pageIndex: page?.pageIndex ?? 0,
    }
  })
}

function createGroupedRows<TData extends RowData>(
  table: Table<DataTableFeatures, TData>,
  source: readonly Row<DataTableFeatures, TData>[],
  by: string
): DataTableTopRows<TData> {
  const { meta } = table.options
  const { loader, grouping, paginate } = meta ?? {}
  const { rows, groups }: Grouped<TData> = loader
    ? { rows: source, groups: loader.groups ?? [] }
    : keep(
        groupedRows,
        source,
        [
          by,
          grouping?.getGroup,
          grouping?.compareGroups,
          meta?.labels,
          meta?.locale,
          table.options.columns,
        ],
        () => groupTableRows(table, source, by)
      )
  const layout = createGroupLayout({
    groups,
    collapsed: grouping?.state.collapsed ?? [],
    hidden: grouping?.state.hidden ?? [],
    page: paginate ? table.atoms.pagination.get() : undefined,
  })
  const rowAt = (index: number) => {
    const at = loader ? loader.rowIndexAt(index) : index
    return at === undefined ? undefined : rows[at]
  }
  const ranges = getGroupRanges(layout.groups)
  const pick = (ranges: readonly DataTableRowRange[]) =>
    loader
      ? rows.filter((_, at) => {
          const position = loader.positionOf(at)
          return ranges.some(
            ({ start, end }) => position >= start && position < end
          )
        })
      : ranges.flatMap(({ start, end }) => rows.slice(start, end))
  const at = (position: number): DataTableRowEntry<TData> | undefined => {
    const entry = layout.at(position)
    return entry?.kind === "row" ? { ...entry, row: rowAt(entry.index) } : entry
  }
  return {
    isGrouped: true,
    source: rows,
    positionOf: (index) =>
      layout.positionOf(loader ? loader.positionOf(index) : index),
    size: layout.size,
    lineCount: layout.size,
    at,
    keyAt: (position) => {
      const entry = at(position)
      if (!entry) return `pending-${position}`
      if (entry.kind === "group") return `group-${entry.group.id}`
      return entry.row?.id ?? `pending-${entry.index}`
    },
    groups: layout.groups,
    selectable: pick(layout.selectable),
    getGroupRows: (id) => {
      const at = layout.groups.findIndex((group) => group.id === id)
      const range = ranges[at]
      return range ? pick([range]) : []
    },
    counted: layout.groups.some(({ isHidden }) => isHidden)
      ? pick(ranges.filter((_, at) => !layout.groups[at]?.isHidden))
      : rows,
    headerOf: layout.headerOf,
    getRanges: layout.getRanges,
    rowCount: layout.rowCount,
    pageCount: layout.pageCount,
    pageIndex: layout.pageIndex,
  }
}

/** Where the rows of each group are, among all of them. */
function getGroupRanges(
  groups: DataTableGroupLayout["groups"]
): DataTableRowRange[] {
  let start = 0
  return groups.map(({ count }) => {
    const range = { start, end: start + count }
    start = range.end
    return range
  })
}
