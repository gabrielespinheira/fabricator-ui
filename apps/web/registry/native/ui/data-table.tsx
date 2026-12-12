import * as React from "react"
import {
  type Cell,
  type Column,
  type Header,
  type Row,
  type RowData,
  type Table,
} from "@tanstack/react-table"
import { cn } from "cn"
import { Pressable, ScrollView, View, VirtualizedList } from "react-native"

import {
  createDataTableColumnHelper,
  useDataTable,
  type DataTableInstance,
  type DataTableFeatures,
} from "@/registry/fabricator/shared/hooks/use-data-table"
import {
  getDefaultOperator,
  getFilterKind,
  readFilter,
  getEditText,
  parseEditText,
  formatDataTableAggregate,
  getAggregateValue,
  shouldLoadMore,
} from "@/registry/fabricator/shared/lib/data-table-model"
import { Button } from "@/registry/native/ui/button"
import { DataTableCheckbox } from "@/registry/native/ui/data-table-cells"
import { DensityScope } from "@/registry/native/ui/density"
import { Input } from "@/registry/native/ui/input"
import { Text } from "@/registry/native/ui/text"

type DataTableView = {
  size?: "sm" | "default" | "lg"
  lines: "rows" | "grid"
  striped: boolean
  footer: boolean
  numbered: boolean
}
const defaults: DataTableView = {
  lines: "rows",
  striped: false,
  footer: true,
  numbered: false,
}
const densities = { sm: "compact", default: "default", lg: "spacious" } as const
const TableContext = React.createContext({
  view: defaults,
  changeView: (_patch: Partial<DataTableView>) => {},
})
type ColumnOf<TData extends RowData> = Column<DataTableFeatures, TData, unknown>
type ViewProps = React.ComponentProps<typeof View>

function DataTable({
  variant = "card",
  view,
  defaultView,
  onViewChange,
  className,
  children,
  ...props
}: ViewProps & {
  variant?: "card" | "flat"
  view?: Partial<DataTableView>
  defaultView?: Partial<DataTableView>
  onViewChange?: (view: DataTableView) => void
}) {
  const [local, setLocal] = React.useState({ ...defaults, ...defaultView })
  const context = React.useMemo(() => {
    const current = { ...local, ...view }
    function changeView(patch: Partial<DataTableView>) {
      const next = { ...current, ...patch }
      setLocal(next)
      onViewChange?.(next)
    }
    return { view: current, changeView }
  }, [local, view, onViewChange])
  const { size } = context.view
  return (
    <TableContext.Provider value={context}>
      <DensityScope density={size && densities[size]}>
        <View
          data-slot="data-table"
          data-variant={variant}
          className={cn(
            "cn-data-table min-w-0",
            variant === "card" &&
              "rounded-(--radius-card) border border-border bg-card",
            className
          )}
          {...props}
        >
          {children}
        </View>
      </DensityScope>
    </TableContext.Provider>
  )
}

function DataTableToolbar({ className, ...props }: ViewProps) {
  return (
    <View
      data-slot="data-table-toolbar"
      className={cn(
        "cn-data-table-toolbar flex-row flex-wrap items-center",
        className
      )}
      {...props}
    />
  )
}

function DataTableSearch<TData extends RowData>({
  table,
  label = "Search",
  placeholder = label,
  className,
  ...props
}: Omit<
  React.ComponentProps<typeof Input>,
  "value" | "defaultValue" | "onChangeText"
> & {
  table: DataTableInstance<TData>
  label?: string
}) {
  return (
    <Input
      data-slot="data-table-search"
      className={cn("cn-data-table-search min-w-0 flex-1", className)}
      accessibilityLabel={label}
      placeholder={placeholder}
      value={String(table.state.globalFilter ?? "")}
      onChangeText={(value) => table.setGlobalFilter(value)}
      {...props}
    />
  )
}

function getLabel<TData extends RowData>(column: ColumnOf<TData>) {
  const { meta, header } = column.columnDef
  return meta?.label ?? (typeof header === "string" ? header : column.id)
}

function DataTableColumnFilter<TData extends RowData>({
  column,
}: {
  column: ColumnOf<TData>
  table: Table<DataTableFeatures, TData>
}) {
  const type = column.columnDef.meta?.type ?? "text"
  const kind = getFilterKind(type)
  const value = readFilter(kind, column.getFilterValue())?.value
  const label = getLabel(column)
  const options = column.columnDef.meta?.options
  if (kind === "boolean")
    return (
      <View className="flex-row gap-2">
        {(["checked", "unchecked"] as const).map((operator) => (
          <Button
            key={operator}
            variant="outline"
            size="sm"
            onPress={() => column.setFilterValue({ operator })}
          >
            {operator}
          </Button>
        ))}
      </View>
    )
  if (options)
    return (
      <ScrollView data-slot="data-table-option-list" horizontal>
        {options.map((option) => (
          <Button
            data-slot="data-table-filter-option"
            key={option.value}
            variant="outline"
            size="sm"
            onPress={() =>
              column.setFilterValue({
                operator: getDefaultOperator(kind),
                value: [option.value],
              })
            }
          >
            {option.label}
          </Button>
        ))}
      </ScrollView>
    )
  return (
    <Input
      className="cn-data-table-filter-inputs"
      accessibilityLabel={`Filter ${label}`}
      placeholder={`Filter ${label}`}
      value={String(value ?? "")}
      onChangeText={(text) =>
        column.setFilterValue(
          text ? { operator: getDefaultOperator(kind), value: text } : undefined
        )
      }
    />
  )
}

function DataTableColumnHeader<TData extends RowData>({
  header,
  table,
}: {
  header: Header<DataTableFeatures, TData, unknown>
  table: DataTableInstance<TData>
}) {
  const { column } = header
  const { view, changeView } = React.useContext(TableContext)
  const [open, setOpen] = React.useState(false)
  const sorted = column.getIsSorted()
  if (column.columnDef.meta?.kind) return <table.FlexRender header={header} />
  return (
    <View
      data-slot="data-table-head-content"
      className="cn-data-table-head-content"
    >
      <Pressable
        data-slot="data-table-column-trigger"
        role="button"
        accessibilityLabel={getLabel(column)}
        accessibilityHint="Press to sort. Hold for column options."
        onLongPress={() => setOpen(!open)}
        onPress={() =>
          column.getCanSort() ? column.toggleSorting() : setOpen(!open)
        }
      >
        <Text data-slot="data-table-sort" className="cn-data-table-sort">
          {getLabel(column)}
          {sorted === "asc" ? " ↑" : sorted === "desc" ? " ↓" : ""}
          {column.getIsFiltered() ? " •" : ""}
        </Text>
      </Pressable>
      {open && (
        <View data-slot="data-table-filter" className="cn-data-table-filter">
          {column.getCanFilter() && (
            <DataTableColumnFilter column={column} table={table} />
          )}
          <Button
            data-slot="data-table-settings-trigger"
            size="sm"
            variant="ghost"
            onPress={() => changeView({ striped: !view.striped })}
          >
            Stripe rows
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onPress={() => {
              column.setFilterValue(undefined)
              column.clearSorting()
              setOpen(false)
            }}
          >
            Reset
          </Button>
        </View>
      )}
    </View>
  )
}

function createDataTableSelectColumn<TData extends RowData>() {
  return createDataTableColumnHelper<TData>().display({
    id: "select",
    meta: { kind: "select" },
    header: ({ table }) => (
      <DataTableCheckbox
        accessibilityLabel="Select all rows"
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={table.getIsSomePageRowsSelected()}
        onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked)}
      />
    ),
    cell: ({ row }) => (
      <DataTableCheckbox
        accessibilityLabel={`Select row ${row.index + 1}`}
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onCheckedChange={(checked) => row.toggleSelected(checked)}
      />
    ),
  })
}

function DataTableSelectionBar<TData extends RowData>({
  table,
  className,
  children,
  ...props
}: ViewProps & { table: DataTableInstance<TData> }) {
  const count = Object.keys(table.state.rowSelection).length
  if (!count) return null
  return (
    <View
      data-slot="data-table-selection-bar"
      className={cn(
        "cn-data-table-selection-bar flex-row flex-wrap items-center",
        className
      )}
      {...props}
    >
      <Text className="cn-data-table-selection-count">{count} selected</Text>
      {children}
      <Button
        size="sm"
        variant="ghost"
        onPress={() => table.resetRowSelection(true)}
      >
        Clear
      </Button>
    </View>
  )
}

function EditableCell<TData extends RowData>({
  cell,
  table,
}: {
  cell: Cell<DataTableFeatures, TData, unknown>
  table: DataTableInstance<TData>
}) {
  const [draft, setDraft] = React.useState<string>()
  const meta = cell.column.columnDef.meta
  const type = meta?.type ?? "text"
  const edit = table.options.meta?.editCell
  const value = cell.getValue()
  if (!meta?.editable || !edit) return <table.FlexRender cell={cell} />
  function save(next: unknown) {
    edit?.(cell.row.id, cell.column.id, next)
    setDraft(undefined)
  }
  if (type === "boolean")
    return (
      <DataTableCheckbox
        accessibilityLabel={getLabel(cell.column)}
        checked={Boolean(value)}
        onCheckedChange={save}
      />
    )
  if (draft === undefined)
    return (
      <Pressable
        data-slot="data-table-edit-trigger"
        className="cn-data-table-edit-trigger"
        role="button"
        accessibilityHint="Edit value"
        onPress={() => setDraft(getEditText(type, value))}
      >
        <table.FlexRender cell={cell} />
      </Pressable>
    )
  const parsed = parseEditText(type, draft)
  const invalid = parsed === null && draft.trim() !== ""
  return (
    <View className="gap-1">
      {meta.options ? (
        meta.options.map((option) => (
          <Button
            data-slot="data-table-picker-option"
            size="sm"
            variant="outline"
            key={option.value}
            onPress={() =>
              save(type === "tags" ? [option.value] : option.value)
            }
          >
            {option.label}
          </Button>
        ))
      ) : (
        <>
          <Input
            data-slot="data-table-edit-input"
            className="cn-data-table-edit-input"
            autoFocus
            accessibilityLabel={getLabel(cell.column)}
            aria-invalid={invalid}
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={() => {
              if (!invalid) save(parsed)
            }}
          />
          {invalid && <Text role="alert">Enter a number</Text>}
          <Button size="sm" disabled={invalid} onPress={() => save(parsed)}>
            Save
          </Button>
        </>
      )}
      <Button size="sm" variant="ghost" onPress={() => setDraft(undefined)}>
        Cancel
      </Button>
    </View>
  )
}

function DataTableContent<TData extends RowData>({
  table,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
  loadMoreThreshold = 20,
  overscan = 5,
  empty,
  error,
  onRowClick,
  className,
  children,
  ...props
}: ViewProps & {
  table: DataTableInstance<TData>
  loading?: boolean
  loadingMore?: boolean
  hasMore?: boolean
  onLoadMore?: () => void
  loadMoreThreshold?: number
  overscan?: number
  empty?: React.ReactNode
  error?: React.ReactNode
  onRowClick?: (row: Row<DataTableFeatures, TData>) => void
}) {
  const { view } = React.useContext(TableContext)
  const rows = table.getRowModel().rows
  const meta = table.options.meta
  const loader = meta?.loader
  const windowed = loader && !meta?.paginate
  const count = windowed ? loader.total : rows.length
  const isLoading =
    loading ?? (loader?.status === "loading" || loader?.status === "refreshing")
  const headers = [
    ...table.getStartLeafHeaders(),
    ...table.getCenterLeafHeaders(),
    ...table.getEndLeafHeaders(),
  ]
  const [range, setRange] = React.useState({ first: 0, last: 0 })
  const onViewableItemsChanged = React.useCallback(
    ({
      viewableItems,
    }: {
      viewableItems: ReadonlyArray<{ index?: number | null }>
    }) => {
      const first = viewableItems[0]?.index,
        last = viewableItems.at(-1)?.index
      if (first != null && last != null) setRange({ first, last })
    },
    []
  )
  const requestRange = windowed ? loader.requestRange : undefined
  React.useEffect(() => {
    if (count > 0) requestRange?.(range.first, range.last)
  }, [count, range, requestRange, loader?.resultKey])
  const requested = React.useRef<number | undefined>(undefined)
  React.useEffect(() => {
    if (!hasMore || count !== requested.current) requested.current = undefined
    if (
      onLoadMore &&
      requested.current !== count &&
      shouldLoadMore({
        lastIndex: range.last,
        rowCount: count,
        threshold: loadMoreThreshold,
        hasMore: Boolean(hasMore),
        loading: Boolean(isLoading || loadingMore),
      })
    ) {
      requested.current = count
      onLoadMore()
    }
  }, [
    count,
    range.last,
    hasMore,
    isLoading,
    loadingMore,
    onLoadMore,
    loadMoreThreshold,
  ])
  const [viewportWidth, setViewportWidth] = React.useState(0)
  const columnsWidth = headers.reduce(
    (total, header) => total + header.column.getSize(),
    0
  )
  const width = Math.max(viewportWidth, columnsWidth)
  const flexible = headers.filter(({ column }) => !column.columnDef.meta?.kind)
  function getColumnWidth(column: ColumnOf<TData>) {
    if (column.columnDef.meta?.kind || !flexible.length) return column.getSize()
    return column.getSize() + (width - columnsWidth) / flexible.length
  }
  const cellStyle = view.lines === "grid" ? "border-r border-border" : undefined
  function rowAt(index: number) {
    const position = windowed ? loader.rowIndexAt(index) : index
    return position === undefined ? undefined : rows[position]
  }
  const failure =
    error ??
    (loader?.status === "error" ? (
      <Button onPress={loader.retry}>Retry loading rows</Button>
    ) : null)
  return (
    <View
      data-slot="data-table-content"
      className={cn("cn-data-table-content min-h-0", className)}
      {...props}
    >
      {isLoading && (
        <Text
          data-slot="data-table-loading-bar"
          accessibilityLiveRegion="polite"
          className="p-3"
        >
          Loading rows…
        </Text>
      )}
      {failure ??
        (!count ? (
          isLoading ? null : (
            (empty ?? (
              <Text
                data-slot="data-table-empty"
                className="cn-data-table-empty"
              >
                {table.state.columnFilters.length || table.state.globalFilter
                  ? "No matches"
                  : "No rows"}
              </Text>
            ))
          )
        ) : (
          <ScrollView
            data-slot="data-table-viewport"
            onLayout={(event) =>
              setViewportWidth(event.nativeEvent.layout.width)
            }
            horizontal
            keyboardShouldPersistTaps="handled"
          >
            <View data-slot="data-table-table" style={{ width }}>
              <View
                data-slot="data-table-header"
                className="cn-data-table-header flex-row"
              >
                {headers.map((header) => (
                  <View
                    data-slot="data-table-head"
                    key={header.id}
                    style={{ width: getColumnWidth(header.column) }}
                    className={cn(
                      "cn-data-table-head justify-center",
                      cellStyle
                    )}
                  >
                    <DataTableColumnHeader header={header} table={table} />
                  </View>
                ))}
              </View>
              <VirtualizedList
                data-slot="data-table-body"
                data={count}
                extraData={table}
                getItemCount={() => count}
                getItem={(_, index) => index}
                keyExtractor={(_, index) =>
                  rowAt(index)?.id ?? `pending-${index}`
                }
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
                windowSize={Math.max(3, overscan * 2 + 1)}
                onViewableItemsChanged={onViewableItemsChanged}
                renderItem={({ index }) => {
                  const row = rowAt(index)
                  if (!row) {
                    const page = loader
                      ? Math.floor(index / loader.windowSize)
                      : 0
                    return loader?.failedWindows.has(page) ? (
                      <Button onPress={() => loader.retryWindow(page)}>
                        Retry
                      </Button>
                    ) : (
                      <Text
                        data-slot="data-table-pending-row"
                        className="cn-data-table-filler"
                      >
                        Loading…
                      </Text>
                    )
                  }
                  return (
                    <Pressable
                      data-slot="data-table-row"
                      disabled={!onRowClick}
                      onPress={() => onRowClick?.(row)}
                      className={cn(
                        "cn-data-table-row flex-row",
                        view.striped && index % 2 === 1 && "bg-muted",
                        row.getIsSelected() && "bg-accent"
                      )}
                    >
                      {[
                        ...row.getStartVisibleCells(),
                        ...row.getCenterVisibleCells(),
                        ...row.getEndVisibleCells(),
                      ].map((cell) => (
                        <View
                          data-slot="data-table-cell"
                          key={cell.id}
                          style={{ width: getColumnWidth(cell.column) }}
                          className={cn(
                            "cn-data-table-cell justify-center",
                            cellStyle
                          )}
                        >
                          {view.numbered &&
                            cell.column.columnDef.meta?.kind === "select" && (
                              <Text className="cn-data-table-row-number">
                                {index + 1}
                              </Text>
                            )}
                          <EditableCell cell={cell} table={table} />
                        </View>
                      ))}
                    </Pressable>
                  )
                }}
              />
              {view.footer &&
                headers.some((h) => h.column.columnDef.meta?.aggregate) && (
                  <View
                    data-slot="data-table-footer"
                    className="cn-data-table-footer flex-row"
                  >
                    {headers.map(({ column }) => {
                      const { type, aggregate, format } =
                        column.columnDef.meta ?? {}
                      const value = aggregate
                        ? loader
                          ? (loader.aggregates?.[column.id]?.[aggregate] ??
                            null)
                          : getAggregateValue(
                              aggregate,
                              table
                                .getFilteredRowModel()
                                .rows.map((row) => row.getValue(column.id)),
                              type
                            )
                        : null
                      return (
                        <View
                          data-slot="data-table-footer-cell"
                          key={column.id}
                          className={cn(
                            "cn-data-table-footer-cell justify-center",
                            cellStyle
                          )}
                          style={{ width: getColumnWidth(column) }}
                        >
                          <Text
                            data-slot="data-table-aggregate"
                            className="cn-data-table-aggregate"
                          >
                            {type && aggregate
                              ? formatDataTableAggregate(
                                  type,
                                  aggregate,
                                  value,
                                  {
                                    ...format,
                                    locale: meta?.locale,
                                  }
                                )
                              : null}
                          </Text>
                        </View>
                      )
                    })}
                  </View>
                )}
              {loadingMore && <Text>Loading more…</Text>}
            </View>
          </ScrollView>
        ))}
      {children}
    </View>
  )
}

function DataTablePagination<TData extends RowData>({
  table,
  pageSizes = [10, 25, 50, 100],
  className,
  ...props
}: ViewProps & { table: DataTableInstance<TData>; pageSizes?: number[] }) {
  const { pageIndex, pageSize } = table.state.pagination
  const count = table.getPageCount()
  return (
    <View
      data-slot="data-table-pagination"
      className={cn(
        "cn-data-table-pagination flex-row flex-wrap items-center justify-between",
        className
      )}
      {...props}
    >
      <Button
        variant="outline"
        size="sm"
        disabled={!table.getCanPreviousPage()}
        onPress={() => table.previousPage()}
      >
        Previous
      </Button>
      <Text className="cn-data-table-pagination-range">
        {count ? pageIndex + 1 : 0} of {count}
      </Text>
      <Button
        variant="outline"
        size="sm"
        disabled={!table.getCanNextPage()}
        onPress={() => table.nextPage()}
      >
        Next
      </Button>
      <ScrollView horizontal>
        {pageSizes.map((size) => (
          <Button
            key={size}
            size="sm"
            variant={size === pageSize ? "secondary" : "ghost"}
            accessibilityLabel={`${size} rows per page`}
            onPress={() => table.setPageSize(size)}
          >
            {size}
          </Button>
        ))}
      </ScrollView>
    </View>
  )
}

export {
  DataTable,
  DataTableColumnFilter,
  DataTableColumnHeader,
  DataTableContent,
  DataTablePagination,
  DataTableSearch,
  DataTableSelectionBar,
  DataTableToolbar,
  createDataTableSelectColumn,
  type DataTableView,
  createDataTableColumnHelper,
  useDataTable,
}
