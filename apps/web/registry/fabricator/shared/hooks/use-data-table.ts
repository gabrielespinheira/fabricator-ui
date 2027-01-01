"use client"

import * as React from "react"
import {
  type ColumnFiltersState,
  type ExtractFeatureMapTypes,
  type PaginationState,
  type RowData,
  type SortingState,
  type Table_FeatureMap,
  type TableFeatures,
  type TableOptions,
  type TableOptions_FeatureMap,
  type TableState,
  useTable,
} from "@tanstack/react-table"

import {
  type DataTableCommandApi,
  type DataTableCommands,
  useDataTableCommands,
} from "@/registry/bases/__base__/hooks/use-data-table-commands"
import {
  type DataTableLoader,
  useDataTableLoader,
} from "@/registry/bases/__base__/hooks/use-data-table-loader"
import {
  canSearchColumn,
  type DataTableCellChange,
  type DataTableCellCommand,
  type DataTableFeatures,
  dataTableFeatures,
  type DataTableGrouping,
  type DataTableMeta,
  type DataTableTree,
  type DataTableTreeScope,
  getInitialPinning,
  getIsTreeRowOpen,
  searchRow,
  withTypeDefaults,
} from "@/registry/bases/__base__/lib/data-table-features"
import {
  type DataTableGroup,
  type DataTableGroupingState,
  type DataTableGroupOrder,
} from "@/registry/bases/__base__/lib/data-table-group-model"
import {
  DATA_TABLE_LABELS,
  type DataTableLabels,
} from "@/registry/bases/__base__/lib/data-table-labels"
import { type DataTableEmptyValues } from "@/registry/bases/__base__/lib/data-table-model"
import { useLabels, useLocale } from "@/registry/bases/__base__/lib/locale"
import {
  DataTableCell,
  DataTableHeaderLabel,
} from "@/registry/bases/__base__/ui/data-table-cells"

export {
  type DataTableCommand,
  type DataTableCommandContext,
  type DataTableCommandDetails,
  type DataTableCommands,
  type DataTableCommandSource,
  type DataTableCommandSurface,
} from "@/registry/bases/__base__/hooks/use-data-table-commands"
export {
  type DataTableLoader,
  type DataTablePage,
  type DataTableQuery,
} from "@/registry/bases/__base__/hooks/use-data-table-loader"
export {
  createDataTableColumnHelper,
  type DataTableAggregates,
  type DataTableCellChange,
  type DataTableCellEditor,
  type DataTableColumnMeta,
  type DataTableFeatures,
  dataTableFeatures,
  type DataTableLoaderState,
  type DataTableLoaderStatus,
  type DataTableMeta,
  type DataTableTreeScope,
  getDataTableRows,
} from "@/registry/bases/__base__/lib/data-table-features"
export {
  type DataTableGroup,
  type DataTableGroupCount,
  type DataTableGroupingState,
  type DataTableGroupPlace,
} from "@/registry/bases/__base__/lib/data-table-group-model"
export {
  type DataTableOption,
  type DataTableTone,
} from "@/registry/bases/__base__/lib/data-table-model"

type DataSource<TData extends RowData> =
  | {
      data: TableOptions<DataTableFeatures, TData>["data"]
      load?: undefined
    }
  | {
      /**
       * Fetches rows a window at a time: the next one as the scroll nears the
       * end (or the current page with `paginate`), and from the top again
       * whenever the sort, filters or search change. The server sorts and
       * filters; `queryRows` from the model answers like the table would.
       * With `queryKey` it loads again when a filter of your own changes.
       */
      load: DataTableLoader<TData>
      data?: undefined
    }

/** What features of an app's own add to the options, typed by our rows. */
type ExtraOptions<
  TData extends RowData,
  TExtra extends TableFeatures,
> = ExtractFeatureMapTypes<
  TExtra,
  TableOptions_FeatureMap<DataTableFeatures, TData>
> & {
  initialState?: Partial<TableState<TExtra>>
  state?: Partial<TableState<TExtra>>
}

/** And to the table. */
type ExtraTable<
  TData extends RowData,
  TExtra extends TableFeatures,
> = ExtractFeatureMapTypes<
  TExtra,
  Table_FeatureMap<DataTableFeatures, TData>
> & { state: TableState<TExtra> }

export type UseDataTableOptions<
  TData extends RowData,
  // Without features of its own, a table has only ours.
  // oxlint-disable-next-line typescript/no-empty-object-type
  TExtra extends TableFeatures = {},
> = Omit<TableOptions<DataTableFeatures, TData>, "features" | "meta" | "data"> &
  ExtraOptions<TData, TExtra> &
  DataSource<TData> & {
    /**
     * Features of TanStack Table beside the ones we draw: picking cells,
     * pinning rows, or a feature you wrote. Their options go beside these and
     * their methods come back on the table. Define the object outside the
     * component; the table reads it once.
     */
    features?: TExtra
    /** Locale for numbers and dates. Default: the root's, else en-US. */
    locale?: string
    /** Replaces any of the table's words. */
    labels?: Partial<DataTableLabels>
    /**
     * Changes what people can do, by a command's id: `false` turns one off, an
     * object changes part of it, a new id adds one.
     */
    commands?: DataTableCommands<TData>
    /** What relative dates count from. Default: when the table mounted. */
    now?: number
    /**
     * The server sorts, filters and pages rows you pass in `data`, and
     * `rowCount` says how many there are in all. Implied by `load`.
     */
    manual?: boolean
    /** Rows a page at a time with DataTablePagination, instead of one scroll. */
    paginate?: boolean
    /** Rows `load` asks for at a time while scrolling. Default 100. */
    pageSize?: number
    /** Limit resident remote pages. The viewport and its lookahead are always kept.
     * Persist edits in the loader source and use stable record IDs when opting in. */
    maxCachedWindows?: number
    /**
     * What `load` reads besides the table's own view, such as a filter in your
     * toolbar. Rows load again when it changes.
     */
    queryKey?: unknown
    /**
     * Rows in groups with a header each: by a status, a person or a checkbox
     * column, or by `getGroup`. Passing it, or `defaultGrouping`, also adds
     * Group to the column menus and Group by to the settings.
     */
    grouping?: Partial<DataTableGroupingState>
    defaultGrouping?: Partial<DataTableGroupingState>
    onGroupingChange?: (grouping: DataTableGroupingState) => void
    /**
     * Your own group of a record, by an id, or with a label and a color.
     * `null` is no group, `undefined` leaves it to the column. Define it
     * outside the component, or rows group again on every render.
     */
    getGroup?: (
      record: TData,
      by: string
    ) => DataTableGroup | string | null | undefined
    /** The order of groups. Default: the options', then by name, none last. */
    compareGroups?: DataTableGroupOrder
    /**
     * The column that opens rows with others under them (`getSubRows`) and
     * steps them in. Default: the `primary` one, else the first with data.
     * `false` leaves the chevrons out: put a `DataTableRowToggle` in a cell of
     * yours.
     */
    treeColumn?: string | false
    /**
     * Which rows of a tree the footer's calculations read: the `top` ones,
     * whose figures often sum up what's under them, the `leaves`, with nothing
     * under them, or `all`. Default `top`.
     */
    calculateOver?: DataTableTreeScope
    /**
     * Which end empty cells sort to, whichever way a column is sorted. A
     * column's `meta.emptyValues` wins, and its own `sortFn` decides for
     * itself. Default last.
     */
    emptyValues?: DataTableEmptyValues
    /**
     * The settings button at the end of the header, and the column it adds to
     * a table without an actions column. `false` leaves both out: place
     * `DataTableSettings` where you want it. Default true.
     */
    settings?: boolean
    /** An edited cell's new value. Columns opt in with `meta.editable`. */
    onCellChange?: (change: DataTableCellChange<TData>) => void
  }

/**
 * A TanStack table set up for the Data Table: every feature it draws, typed
 * columns from `meta.type`, pinning from `meta.pin`, editing, groups, the
 * commands people run, and rows from `data` (sorted and filtered here) or
 * from `load` (a page at a time).
 */
export function useDataTable<
  TData extends RowData,
  // Without features of its own, a table has only ours.
  // oxlint-disable-next-line typescript/no-empty-object-type
  TExtra extends TableFeatures = {},
>({
  features: extraFeatures,
  columns,
  data,
  load,
  locale: ownLocale,
  labels: ownLabels,
  commands,
  now,
  manual = false,
  paginate = false,
  pageSize = 100,
  maxCachedWindows = Infinity,
  queryKey,
  grouping: groupingProp,
  defaultGrouping,
  onGroupingChange,
  getGroup,
  compareGroups,
  treeColumn,
  calculateOver = "top",
  emptyValues = "last",
  settings = true,
  onCellChange,
  initialState,
  defaultColumn,
  state,
  onSortingChange,
  onColumnFiltersChange,
  onGlobalFilterChange,
  onPaginationChange,
  ...options
}: UseDataTableOptions<TData, TExtra>): DataTableInstance<TData> &
  ExtraTable<TData, TExtra> {
  // Ours are all the parts ask for; the app's are there for the app.
  const [features] = React.useState((): DataTableFeatures =>
    extraFeatures
      ? { ...extraFeatures, ...dataTableFeatures }
      : dataTableFeatures
  )
  const isTree =
    options.getSubRows !== undefined || options.getRowCanExpand !== undefined
  const [mountedAt] = React.useState(() => Date.now())
  const locale = useLocale(ownLocale)
  const labels = useLabels(DATA_TABLE_LABELS, ownLabels)
  const { api, hasRowMenu } = useDataTableCommands<TData>({
    labels,
    commands,
    toContext: ({ row, rows, ...details } = {}) => ({
      source: "code",
      ...details,
      table: instance,
      row,
      // Every picked row is read only when a command asks.
      get rows() {
        if (rows) return rows
        return row && !row.getIsSelected()
          ? [row]
          : instance.getSelectedRowModel().flatRows
      },
    }),
  })
  // The options column also holds a row's menu, once a command asks for one.
  const typedColumns = React.useMemo(
    () =>
      withTypeDefaults(columns, locale, emptyValues, settings || hasRowMenu),
    [columns, locale, emptyValues, settings, hasRowMenu]
  )
  const [pinning] = React.useState(() => getInitialPinning(typedColumns))

  // The view lives here, so a change can ask a loader for new rows and go
  // back to the first page, while an edit stays on the page it was made on.
  // State you control wins.
  const [sortingState, setSorting] = React.useState<SortingState>(
    initialState?.sorting ?? []
  )
  const [columnFiltersState, setColumnFilters] =
    React.useState<ColumnFiltersState>(initialState?.columnFilters ?? [])
  const [globalFilterState, setGlobalFilter] = React.useState<string>(
    initialState?.globalFilter ?? ""
  )
  const [paginationState, setPagination] = React.useState<PaginationState>(
    initialState?.pagination ?? { pageIndex: 0, pageSize: 25 }
  )
  const sorting = state?.sorting ?? sortingState
  const columnFilters = state?.columnFilters ?? columnFiltersState
  const globalFilter = String(state?.globalFilter ?? globalFilterState)
  const pagination = state?.pagination ?? paginationState

  // A new view starts on its first page.
  const toFirstPage = React.useCallback(
    () =>
      setPagination((current) =>
        current.pageIndex === 0 ? current : { ...current, pageIndex: 0 }
      ),
    []
  )

  const grouping = useDataTableGrouping<TData>({
    grouping: groupingProp,
    defaultGrouping,
    onGroupingChange,
    getGroup,
    compareGroups,
    onRegroup: toFirstPage,
  })

  const loader = useDataTableLoader<TData>({
    load,
    sorting,
    columnFilters,
    globalFilter,
    pagination,
    paginate,
    pageSize,
    maxCachedWindows,
    groupBy: grouping?.state.by ?? null,
    queryKey,
  })
  const hasLoader = load !== undefined

  // One editCell for the table's life that calls the latest onCellChange, so
  // rows memoized long ago still save through the page's current code. The
  // same goes for the commands a cell runs.
  const tableRef = React.useRef<DataTableInstance<TData> | null>(null)
  const latestRef = React.useRef({ onCellChange, hasLoader })
  React.useLayoutEffect(() => {
    latestRef.current = { onCellChange, hasLoader }
  })
  const { createRowReplacer } = loader
  const editCell = React.useCallback(
    (rowId: string, columnId: string, value: unknown) => {
      const { onCellChange, hasLoader } = latestRef.current
      if (!tableRef.current || !onCellChange) return
      const row = tableRef.current.getRow(rowId, true)
      onCellChange({
        row: row.original,
        rowId,
        columnId,
        value,
        // Under another row, its index is among that row's own.
        replaceRow:
          hasLoader && row.depth === 0
            ? createRowReplacer(row.index, row.original)
            : undefined,
      })
    },
    [createRowReplacer]
  )
  const runCommand = React.useCallback(
    (
      id: string,
      { rowId, columnId, rowIds, ...details }: DataTableCellCommand
    ) => {
      const table = tableRef.current
      if (!table) return false
      return table.runCommand(id, {
        source: "pointer",
        ...details,
        row: rowId === undefined ? undefined : table.getRow(rowId, true),
        rows: rowIds?.map((other) => table.getRow(other, true)),
        column: columnId === undefined ? undefined : table.getColumn(columnId),
      })
    },
    []
  )
  const editable = onCellChange !== undefined
  const tableNow = now ?? mountedAt
  const tree = React.useMemo<DataTableTree | undefined>(
    () => (isTree ? { columnId: treeColumn, calculateOver } : undefined),
    [isTree, treeColumn, calculateOver]
  )
  const meta = React.useMemo<DataTableMeta>(
    () => ({
      locale,
      labels,
      now: tableNow,
      paginate,
      settings,
      hasRowMenu,
      loader: loader.state,
      grouping,
      tree,
      editCell: editable ? editCell : undefined,
      runCommand,
    }),
    [
      locale,
      labels,
      tableNow,
      paginate,
      settings,
      hasRowMenu,
      loader.state,
      grouping,
      tree,
      editable,
      editCell,
      runCommand,
    ]
  )
  const resolvedDefaultColumn = React.useMemo(
    () => ({
      cell: DataTableCell,
      header: DataTableHeaderLabel,
      ...defaultColumn,
    }),
    [defaultColumn]
  )

  const table = useCoreTable<TData>({
    features,
    columns: typedColumns,
    data: hasLoader ? loader.rows : (data ?? []),
    defaultColumn: resolvedDefaultColumn,
    meta,
    columnResizeMode: "onChange",
    globalFilterFn: searchRow,
    getColumnCanGlobalFilter: canSearchColumn,
    // Without pages, the "page" is every row: the body virtualizes them.
    manualPagination: manual || hasLoader || !paginate,
    manualSorting: manual || hasLoader,
    manualFiltering: manual || hasLoader,
    initialState: {
      columnPinning: pinning,
      ...initialState,
    },
    rowCount: hasLoader ? loader.total : undefined,
    autoResetPageIndex: false,
    // Rows with others under them: the table keeps the top ones, which pages,
    // groups and a loader count, and `getDataTableRows` puts the rest between
    // them. A match under a row keeps the row.
    manualExpanding: true,
    autoResetExpanded: false,
    filterFromLeafRows: isTree,
    getIsRowExpanded: isTree ? getIsTreeRowOpen : undefined,
    // Rows from a loader keep their place in the view as their id, so a
    // selection holds while windows load around it. Your getRowId wins.
    getRowId: hasLoader
      ? (_row, index, parent) =>
          parent ? `${parent.id}.${index}` : String(loader.positionOf(index))
      : undefined,
    state: {
      sorting,
      columnFilters,
      globalFilter,
      pagination,
      ...state,
    },
    onSortingChange: (updater) => {
      setSorting(updater)
      toFirstPage()
      onSortingChange?.(updater)
    },
    onColumnFiltersChange: (updater) => {
      setColumnFilters(updater)
      toFirstPage()
      onColumnFiltersChange?.(updater)
    },
    onGlobalFilterChange: (updater) => {
      setGlobalFilter(updater)
      toFirstPage()
      onGlobalFilterChange?.(updater)
    },
    onPaginationChange: (updater) => {
      setPagination(updater)
      onPaginationChange?.(updater)
    },
    ...options,
  })

  const instance: DataTableInstance<TData> = { ...table, ...api }
  React.useLayoutEffect(() => {
    tableRef.current = instance
  })

  // The extra features are in the table; only its type is ours alone.
  return instance as DataTableInstance<TData> & ExtraTable<TData, TExtra>
}

// Its options and what it returns, once for every row type.
function useCoreTable<TData extends RowData>(
  options: TableOptions<DataTableFeatures, TData>
) {
  return useTable(options)
}

type DataTableCore<TData extends RowData> = ReturnType<
  typeof useCoreTable<TData>
>

/** A TanStack table with the commands of the Data Table. */
export type DataTableInstance<TData extends RowData> = DataTableCore<TData> &
  DataTableCommandApi<TData>

const NO_GROUPING: DataTableGroupingState = {
  by: null,
  collapsed: [],
  hidden: [],
}

/** How rows group; none until the app passes a grouping. */
function useDataTableGrouping<TData extends RowData>({
  grouping,
  defaultGrouping,
  onGroupingChange,
  getGroup,
  compareGroups,
  onRegroup,
}: Pick<
  UseDataTableOptions<TData>,
  | "grouping"
  | "defaultGrouping"
  | "onGroupingChange"
  | "getGroup"
  | "compareGroups"
> & {
  /** Other rows come first now, so the pages start over. */
  onRegroup: () => void
}): DataTableGrouping | undefined {
  const [uncontrolled, setUncontrolled] =
    React.useState<DataTableGroupingState>(() => ({
      ...NO_GROUPING,
      ...defaultGrouping,
    }))
  const isOn = grouping !== undefined || defaultGrouping !== undefined
  // Each part on its own, so an object written inline groups nothing again.
  const by = grouping?.by === undefined ? uncontrolled.by : grouping.by
  const collapsed = grouping?.collapsed ?? uncontrolled.collapsed
  const hidden = grouping?.hidden ?? uncontrolled.hidden
  const state = React.useMemo(
    () => ({ by, collapsed, hidden }),
    [by, collapsed, hidden]
  )
  const latest = React.useRef({ state, onGroupingChange, onRegroup })
  React.useLayoutEffect(() => {
    latest.current = { state, onGroupingChange, onRegroup }
  })
  const change = React.useCallback((patch: Partial<DataTableGroupingState>) => {
    const { state, onGroupingChange, onRegroup } = latest.current
    const next = { ...state, ...patch }
    latest.current.state = next
    setUncontrolled(next)
    onGroupingChange?.(next)
    if (next.by !== state.by) onRegroup()
  }, [])
  return React.useMemo(
    () =>
      isOn
        ? {
            state,
            change,
            // Typed by the table's rows here and read untyped in its meta.
            getGroup: getGroup as DataTableGrouping["getGroup"],
            compareGroups,
          }
        : undefined,
    [isOn, state, change, getGroup, compareGroups]
  )
}
