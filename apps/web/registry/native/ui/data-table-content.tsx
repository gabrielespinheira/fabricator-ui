// The Data Table's scroll: a header that stays, virtual rows with groups
// among them, and a footer. Rows, the header and the footer are parts of
// their own; this places them and keeps a scroll cheap.
import * as React from "react"
import { useEffectEvent as useLatestCallback } from "@rn-primitives/hooks"
import { type Header, type Row, type RowData } from "@tanstack/react-table"
import { cn } from "cn"
import {
  Animated,
  I18nManager,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  View,
  VirtualizedList,
} from "react-native"

import {
  type DataTableFeatures,
  getDataTableRows,
} from "@/registry/fabricator/shared/hooks/use-data-table"
import { isCommandChanged } from "@/registry/fabricator/shared/hooks/use-data-table-commands"
import {
  createColumnLine,
  type DataTableColumnWindow,
  type DataTableHeadCell,
  getColumnOffsets,
  getColumnWindow,
  getDrawnColumns,
  getHeadRows,
  getHeadTracks,
  WINDOWED_COLUMN_COUNT,
} from "@/registry/fabricator/shared/lib/data-table-column-model"
import { type DataTableGroupPlace } from "@/registry/fabricator/shared/lib/data-table-group-model"
import {
  getColumnShares,
  shouldLoadMore,
} from "@/registry/fabricator/shared/lib/data-table-model"
import {
  DataTableGap,
  getColumnsWidth,
} from "@/registry/native/lib/data-table-frame"
import {
  DataTableRowMenu,
  type DataTableRowMenuState,
} from "@/registry/native/ui/data-table-commands"
import {
  type DataTableCellProps,
  type DataTableColumn,
  DataTableGroupContext,
  type DataTableGroupScope,
  type DataTableLayout,
  DataTableLayoutContext,
  DataTableLineContext,
  type DataTableLineScope,
  DataTableMemo,
  DataTablePickingContext,
  type DataTablePins,
  DataTableRowContext,
  type DataTableRowScope,
  type DataTableRowState,
  type DataTableTable,
  DataTableTableScope,
  getLabels,
  getTreeColumnId,
  useDataTablePart,
  useDataTableView,
} from "@/registry/native/ui/data-table-context"
import { DataTableFilterBar } from "@/registry/native/ui/data-table-filters"
import {
  type DataTableAggregateState,
  DataTableFooterContext,
  DataTableFooterRow,
  type DataTableFooterScope,
  hasDataTableTotal,
  useDataTableAggregates,
} from "@/registry/native/ui/data-table-footer"
import {
  DataTableColumnMenu,
  DataTableHead,
  DataTableHeadGroup,
  DataTableSortStatus,
  DataTableTypeFilterContext,
} from "@/registry/native/ui/data-table-header"
import {
  DataTableEmptyState,
  DataTableErrorState,
  DataTableGroupRow,
  DataTablePendingRow,
  DataTableRow,
} from "@/registry/native/ui/data-table-rows"
import { DataTableSelectionPlaceContext } from "@/registry/native/ui/data-table-selection"
import { Spinner } from "@/registry/native/ui/spinner"

const NO_COLUMNS: ReadonlySet<string> = new Set()

/** What the content draws and does, which `DataTable` takes too. */
type DataTableContentOptions<TData extends RowData> = {
  /** First load (a spinner) or a refetch (a line under the header). */
  loading?: boolean
  /** A spinner after the last row while the next ones load. */
  loadingMore?: boolean
  /** More rows wait on the server: scrolling near the end calls `onLoadMore`. */
  hasMore?: boolean
  onLoadMore?: () => void
  /** Rows from the end at which `onLoadMore` fires. */
  loadMoreThreshold?: number
  /** Screens of rows kept beyond each edge of the view. */
  overscan?: number
  /** Replaces the default empty state. */
  empty?: React.ReactNode
  /** Shown in place of the rows, such as an Empty with a retry button. */
  error?: React.ReactNode
  /** A press on a row: what the `open-row` command does. */
  onRowClick?: (row: Row<DataTableFeatures, TData>) => void
  /** The row that is open beside the table, lit apart from the checked ones. */
  openId?: string | null
  /**
   * Draws a row: a `DataTableRow` with cells of yours, or one from
   * `DataTableRowSpan`. Its height is read, so rows can differ. Keep the
   * function between renders, or every row in view draws again with it.
   */
  renderRow?: (row: DataTableRowState<TData>) => React.ReactNode
  /**
   * Props for a cell of each row, beside ours: a color, a handler, a label.
   * Keep the function between renders; a new one draws the rows in view again.
   */
  getCellProps?: DataTableCellProps<TData>
  /** Draws a group's header, as a `DataTableGroupRow` with content of yours. */
  renderGroup?: (group: DataTableGroupPlace) => React.ReactNode
  /** What a column's menu holds, in place of ours. */
  renderColumnMenu?: (column: DataTableColumn<TData>) => React.ReactNode
  /** What the settings at the end of the header hold, in place of ours. */
  renderSettings?: () => React.ReactNode
  /** The footer's rows, with or without our `DataTableFooterRow`. */
  renderFooter?: () => React.ReactNode
  /** The calculation of each column, by its id. Default: the columns' own. */
  aggregates?: DataTableAggregateState
  onAggregatesChange?: (aggregates: DataTableAggregateState) => void
}

type HeadCell<TData extends RowData> = DataTableHeadCell<
  Header<DataTableFeatures, TData, unknown>
>

/** What `DataTable` was given for the content inside it. */
const DataTableContentContext = React.createContext<unknown>(null)

// MARK: Columns

/**
 * Each column its size and its share of the room left over, and the pinned
 * ones tied to the sideways scroll on the native driver, so no frame of it
 * waits on JavaScript.
 */
function useColumnLayout<TData extends RowData>(
  table: DataTableTable<TData>,
  columns: readonly DataTableColumn<TData>[]
) {
  const [viewportWidth, setViewportWidth] = React.useState(0)
  const { columnSizing } = table.state
  const columnsWidth = columns.reduce(
    (total, column) => total + column.getSize(),
    0
  )
  const width = Math.max(viewportWidth, columnsWidth)
  const maxScroll = Math.max(0, width - viewportWidth)
  const widths = React.useMemo(() => {
    const shares = getColumnShares(
      columns.map((column) => ({
        size: column.getSize(),
        type: column.columnDef.meta?.type,
        fixed:
          column.columnDef.meta?.kind !== undefined ||
          columnSizing[column.id] !== undefined,
      }))
    )
    return Object.fromEntries(
      columns.map((column, index) => [
        column.id,
        Math.min(
          column.getSize() + (width - columnsWidth) * (shares[index] ?? 0),
          column.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER
        ),
      ])
    )
  }, [columns, columnSizing, columnsWidth, width])

  const scrollX = React.useRef(new Animated.Value(0)).current
  const { window, onScrollTo } = useColumnWindow({
    table,
    columns,
    widths,
    viewportWidth,
    maxScroll,
  })
  const onScroll = React.useMemo(
    () =>
      Animated.event<NativeSyntheticEvent<NativeScrollEvent>>(
        [{ nativeEvent: { contentOffset: { x: scrollX } } }],
        {
          useNativeDriver: true,
          // It hears of a scroll's own event, which its type doesn't say.
          listener: (event: unknown) =>
            onScrollTo(
              (event as NativeSyntheticEvent<NativeScrollEvent>).nativeEvent
                .contentOffset.x
            ),
        }
      ),
    [scrollX, onScrollTo]
  )
  const pins = React.useMemo((): DataTablePins => {
    const reach = Math.max(1, maxScroll)
    const interpolate = (inputRange: number[], outputRange: number[]) =>
      scrollX.interpolate({ inputRange, outputRange, extrapolate: "clamp" })
    return {
      start: interpolate([0, reach], [0, reach]),
      end: interpolate([0, reach], [-maxScroll, reach - maxScroll]),
      startEdge: interpolate([0, 12], [0, 1]),
      endEdge: interpolate(
        [Math.max(0, maxScroll - 12), reach],
        [maxScroll > 0 ? 1 : 0, 0]
      ),
    }
  }, [scrollX, maxScroll])
  const layout = React.useMemo<DataTableLayout>(
    () => ({ widths, width, viewportWidth, pins, scrollX }),
    [widths, width, viewportWidth, pins, scrollX]
  )
  return { layout, window, onScroll, setViewportWidth }
}

/**
 * The columns in view, for a table with many: a row of 200 cells costs 200
 * cells for the two on screen. The scroll itself never waits for it, so it
 * draws half a screen ahead on each side.
 */
function useColumnWindow<TData extends RowData>({
  table,
  columns,
  widths,
  viewportWidth,
  maxScroll,
}: {
  table: DataTableTable<TData>
  columns: readonly DataTableColumn<TData>[]
  widths: Readonly<Record<string, number>>
  viewportWidth: number
  maxScroll: number
}) {
  const center = table.getCenterVisibleLeafColumns()
  const isOn = center.length >= WINDOWED_COLUMN_COUNT
  const pinnedWidth = columns.reduce(
    (sum, column) =>
      column.getIsPinned() ? sum + (widths[column.id] ?? 0) : sum,
    0
  )
  const offsets = React.useMemo(
    () =>
      isOn
        ? getColumnOffsets(
            center.map(({ id, getSize }) => widths[id] ?? getSize())
          )
        : [0],
    [isOn, center, widths]
  )
  const position = React.useRef<number>(undefined)
  const [window, setWindow] = React.useState<DataTableColumnWindow>()
  const find = (current: DataTableColumnWindow | undefined) => {
    const x = position.current ?? (I18nManager.isRTL ? maxScroll : 0)
    // The scroll counts from the left, and the columns from their start.
    const start = I18nManager.isRTL ? maxScroll - x : x
    const ahead = viewportWidth / 2
    return getColumnWindow({
      offsets,
      start: Math.max(0, start - ahead),
      end: start + Math.max(0, viewportWidth - pinnedWidth) + ahead,
      current,
    })
  }
  const latest = React.useRef(find)
  React.useLayoutEffect(() => {
    latest.current = find
  })
  const onScrollTo = React.useCallback(
    (x: number) => {
      position.current = x
      if (isOn) setWindow((current) => latest.current(current))
    },
    [isOn]
  )
  return { window: isOn ? find(window) : undefined, onScrollTo }
}

// MARK: The content

/**
 * The scrolling table: a header that sorts and filters, virtual rows that
 * edit in place, pinned columns, groups, loading and empty states, and a
 * footer of calculations. Give it a height. With `useDataTable({ load })` it
 * loads, refreshes and loads more on its own; the props below override that.
 */
function DataTableContent<TData extends RowData>({
  table: ownTable,
  className,
  children,
  ...ownOptions
}: React.ComponentProps<typeof View> &
  DataTableContentOptions<TData> & { table?: DataTableTable<TData> }) {
  // Only `DataTable` writes it, with the options of the table around this.
  const outerOptions = React.use(
    DataTableContentContext
  ) as DataTableContentOptions<TData> | null
  const {
    loading: loadingProp,
    loadingMore = false,
    hasMore = false,
    onLoadMore,
    loadMoreThreshold = 20,
    overscan = 5,
    empty,
    error: errorProp,
    onRowClick,
    openId = null,
    renderRow,
    getCellProps,
    renderGroup,
    renderColumnMenu,
    renderSettings,
    renderFooter,
    aggregates: aggregatesProp,
    onAggregatesChange,
    ...props
  } = { ...outerOptions, ...ownOptions }
  const table = useDataTablePart("DataTableContent", ownTable)
  const { variant, view } = useDataTableView("DataTableContent")
  const labels = getLabels(table)
  const { state } = table
  const {
    loader,
    grouping,
    editCell,
    hasRowMenu = false,
  } = table.options.meta ?? {}
  const drawn = getDataTableRows(table)
  const loading =
    loadingProp ??
    (loader?.status === "loading" || loader?.status === "refreshing")
  const error =
    errorProp ??
    (loader?.status === "error" ? (
      <View className="cn-data-table-empty items-center">
        <DataTableErrorState table={table} />
      </View>
    ) : null)

  const startColumns = table.getStartVisibleLeafColumns()
  const centerColumns = table.getCenterVisibleLeafColumns()
  const endColumns = table.getEndVisibleLeafColumns()
  const columns = React.useMemo(
    () => [...startColumns, ...centerColumns, ...endColumns],
    [startColumns, centerColumns, endColumns]
  )
  const headers = [
    ...table.getStartLeafHeaders(),
    ...table.getCenterLeafHeaders(),
    ...table.getEndLeafHeaders(),
  ]
  const { layout, window, onScroll, setViewportWidth } = useColumnLayout(
    table,
    columns
  )
  const { width, widths, viewportWidth } = layout
  const startGroups = table.getStartHeaderGroups()
  const centerGroups = table.getCenterHeaderGroups()
  const endGroups = table.getEndHeaderGroups()
  const headRows = React.useMemo(
    () => getHeadRows([startGroups, centerGroups, endGroups]),
    [startGroups, centerGroups, endGroups]
  )
  const startCount = startColumns.length
  const endCount = endColumns.length
  const first = window?.first
  const last = window?.last
  const tracks = React.useMemo(
    () =>
      createColumnLine({
        startCount,
        centerCount: columns.length - startCount - endCount,
        endCount,
        window:
          first === undefined || last === undefined
            ? undefined
            : { first, last },
      }),
    [columns, startCount, endCount, first, last]
  )
  const tree = table.options.meta?.tree
  const treeColumnId =
    tree && tree.columnId !== false
      ? getTreeColumnId(columns, tree.columnId)
      : undefined
  const line = React.useMemo<DataTableLineScope<TData>>(
    () => ({ columns, tracks, treeColumnId }),
    [columns, tracks, treeColumnId]
  )

  // The sheets and the field that the header, a chip or a row opens. Each
  // keeps what it was about while it leaves.
  const [columnMenu, setColumnMenu] = React.useState<{
    columnId: string
    isOpen: boolean
  } | null>(null)
  const [rowMenu, setRowMenu] = React.useState<DataTableRowMenuState | null>(
    null
  )
  const [typing, setTyping] = React.useState<string | null>(null)
  const openColumn = (columnId: string) =>
    setColumnMenu({ columnId, isOpen: true })
  const menuColumn = columnMenu
    ? table.getColumn(columnMenu.columnId)
    : undefined

  // The rows in view are a ref: a scroll changes them constantly, and nothing
  // the table draws depends on them.
  const list = React.useRef<InstanceType<typeof VirtualizedList>>(null)
  const range = React.useRef({ first: 0, last: 0 })
  const isWindowed = loader?.isWindowed ?? false
  const requestRanges = isWindowed ? loader?.requestRanges : undefined
  const requestRows = useLatestCallback(() => {
    const { first, last } = range.current
    if (drawn.size > 0) requestRanges?.(drawn.getRanges(first, last))
  })
  React.useEffect(() => {
    requestRows()
  }, [drawn, requestRanges, requestRows, loader?.resultKey])

  // Infinite scroll: once per approach to the end, never while loading.
  const requested = React.useRef(-1)
  const requestMore = useLatestCallback(() => {
    const count = drawn.rowCount
    if (!hasMore) requested.current = -1
    if (!onLoadMore || requested.current === count) return
    if (
      shouldLoadMore({
        lastIndex: range.current.last,
        rowCount: drawn.size,
        threshold: loadMoreThreshold,
        hasMore,
        loading: loading || loadingMore,
      })
    ) {
      requested.current = count
      onLoadMore()
    }
  })
  React.useEffect(() => {
    requestMore()
  }, [
    drawn,
    hasMore,
    loading,
    loadingMore,
    onLoadMore,
    loadMoreThreshold,
    requestMore,
  ])
  const onViewableItemsChanged = React.useCallback(
    ({
      viewableItems,
    }: {
      viewableItems: ReadonlyArray<{ index?: number | null }>
    }) => {
      const first = viewableItems[0]?.index
      const last = viewableItems.at(-1)?.index
      if (first == null || last == null) return
      range.current = { first, last }
      requestRows()
      requestMore()
    },
    [requestMore, requestRows]
  )

  // A new sort, filter, search or grouping starts from the first row: at once
  // for rows here, and when the new rows arrive for a loader.
  const viewKey = loader
    ? loader.resultKey
    : JSON.stringify([
        state.sorting,
        state.columnFilters,
        state.globalFilter,
        grouping?.state.by ?? null,
        state.pagination.pageIndex,
      ])
  const drawnKey = React.useRef(viewKey)
  React.useEffect(() => {
    if (drawnKey.current === viewKey) return
    drawnKey.current = viewKey
    if (range.current.first > 0)
      list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [viewKey])

  // What a row can do. The app's own rules are asked for every row drawn, and
  // nothing is asked while there are none.
  const isPicking = Object.keys(state.rowSelection).length > 0
  const latest = React.useRef({ table, onRowClick, isPicking })
  React.useLayoutEffect(() => {
    latest.current = { table, onRowClick, isPicking }
  })
  const [actions] = React.useState(() => ({
    isPicking: () => latest.current.isPicking,
    onOpen: (row: Row<DataTableFeatures, TData>) => {
      const { table, onRowClick } = latest.current
      table.runCommand("open-row", {
        row,
        source: "pointer",
        openRow: () => onRowClick?.(row),
      })
    },
    onPick: (row: Row<DataTableFeatures, TData>, value: boolean) => {
      latest.current.table.runCommand("select", {
        row,
        rows: [row],
        value,
        source: "pointer",
      })
    },
    onMenu: (row: Row<DataTableFeatures, TData>, number: number) =>
      setRowMenu({ rowId: row.id, number, isOpen: true }),
  }))
  const hasCommand = (id: string) =>
    table.commands.some((command) => command.id === id)
  const canOpen =
    onRowClick !== undefined || isCommandChanged(table, "open-row", ["run"])
  const isOpenOn = canOpen && hasCommand("open-row")
  const isOpenRuled = isCommandChanged(table, "open-row", ["canRun", "isShown"])
  const isPickOn =
    hasCommand("select") &&
    columns.some((column) => column.columnDef.meta?.kind === "select")
  const isPickRuled = isCommandChanged(table, "select", ["canRun", "isShown"])
  const isToggleRuled = isCommandChanged(table, "toggle-row", [
    "canRun",
    "isShown",
  ])
  const isToggleOn = tree !== undefined && hasCommand("toggle-row")
  const canEdit = editCell !== undefined && hasCommand("edit-cell")
  const isEditRuled = isCommandChanged(table, "edit-cell", [
    "canRun",
    "isShown",
  ])
  const editableColumns = React.useMemo<ReadonlySet<string>>(
    () =>
      canEdit
        ? new Set(
            columns
              .filter((column) => column.columnDef.meta?.editable)
              .map(({ id }) => id)
          )
        : NO_COLUMNS,
    [canEdit, columns]
  )
  const getRules = (row: Row<DataTableFeatures, TData>) => ({
    isClickable:
      isOpenOn &&
      (!isOpenRuled ||
        table.canRunCommand("open-row", { row, openRow: () => {} })),
    isPickable:
      isPickOn &&
      row.getCanSelect() &&
      (!isPickRuled || table.canRunCommand("select", { row, rows: [row] })),
    canExpand:
      isToggleOn &&
      (isToggleRuled
        ? table.canRunCommand("toggle-row", { row })
        : row.getCanExpand()),
    editable: isEditRuled
      ? [...editableColumns].filter((id) =>
          table.canRunCommand("edit-cell", { row, column: table.getColumn(id) })
        )
      : undefined,
  })

  function drawGroup(group: DataTableGroupPlace, position: number) {
    const scope: DataTableGroupScope = {
      group,
      position,
      onToggle: () => {
        // Folding the group whose header is stuck leaves its rows behind: the
        // scroll goes to where the header is, so it stays under the finger.
        if (range.current.first > position)
          list.current?.scrollToIndex({ index: position, animated: false })
        table.runCommand("collapse", { group, source: "button" })
      },
    }
    return (
      <DataTableGroupContext value={scope}>
        {renderGroup ? renderGroup(group) : <DataTableGroupRow />}
      </DataTableGroupContext>
    )
  }

  function drawItem(position: number) {
    const entry = drawn.at(position)
    if (!entry) return null
    if (entry.kind === "group") return drawGroup(entry.group, position)
    const { row, place, group } = entry
    if (!row)
      return (
        <DataTablePendingRow
          position={entry.index}
          loader={loader}
          labels={labels}
        />
      )
    const isSelected = Boolean(state.rowSelection[row.id])
    const isOpen = row.id === openId
    const { isClickable, isPickable, canExpand, editable } = getRules(row)
    const isExpanded = canExpand && row.getIsExpanded()
    return (
      <DataTableMemo
        deps={[
          row,
          isSelected,
          isOpen,
          position,
          place,
          columns,
          isClickable,
          isPickable,
          canExpand,
          isExpanded,
          editableColumns,
          editable?.join(" "),
          hasRowMenu,
          labels,
          getCellProps,
          renderRow,
          renderRow ? group : group?.id,
        ]}
      >
        {() => {
          const scope: DataTableRowScope<TData> = {
            state: {
              row,
              number: place + 1,
              isSelected,
              isOpen,
              depth: row.depth,
              canExpand,
              isExpanded,
              group,
            },
            position,
            isOdd: (drawn.isGrouped ? place : position) % 2 === 1,
            editable: editable ? new Set(editable) : editableColumns,
            isClickable,
            isPickable,
            hasMenu: hasRowMenu,
            getCellProps,
            ...actions,
          }
          return (
            <DataTableRowContext value={scope}>
              {renderRow ? renderRow(scope.state) : <DataTableRow />}
            </DataTableRowContext>
          )
        }}
      </DataTableMemo>
    )
  }

  const footer = useDataTableAggregates({
    table,
    aggregates: aggregatesProp,
    onAggregatesChange,
    isOff: !view.footer || drawn.size === 0,
  })
  const hasFooter =
    view.footer &&
    drawn.size > 0 &&
    (renderFooter !== undefined ||
      columns.some((column) => hasDataTableTotal(column, footer.aggregates)))
  // A footer reads its header alone, whatever the rows are.
  const footerScope = {
    ...footer,
    headers: headers as unknown as Header<
      DataTableFeatures,
      RowData,
      unknown
    >[],
  } satisfies DataTableFooterScope
  const stickyHeaders = useStickyHeaders(
    drawn,
    tree !== undefined || (table.options.meta?.paginate ?? false)
  )

  /** The heads of some columns: theirs, or the group over them and theirs. */
  function drawHeads(
    rowAt: number,
    from: number,
    until: number
  ): React.ReactNode[] {
    const drawnColumns = getDrawnColumns(tracks)
    const cells = (headRows[rowAt] ?? []).filter(
      (cell) => cell.from >= from && cell.from < until
    )
    return getHeadTracks(cells, drawnColumns).map((track) => {
      if (track.kind === "gap")
        return (
          <DataTableGap
            key={`gap-${track.from}`}
            width={getColumnsWidth(columns, widths, track.from, track.span)}
          />
        )
      return drawHead(track.cell, rowAt)
    })
  }

  function drawHead(
    { head, from, span, rowSpan, isGroup }: HeadCell<TData>,
    rowAt: number
  ) {
    if (isGroup)
      return (
        <DataTableHeadGroup
          key={head.id}
          header={head}
          columns={columns}
          from={from}
          span={span}
        >
          {drawHeads(rowAt + 1, from, from + span)}
        </DataTableHeadGroup>
      )
    return (
      <DataTableHead
        key={head.id}
        header={head}
        table={table}
        rowSpan={rowSpan}
        onPress={() => openColumn(head.column.id)}
        renderMenu={renderColumnMenu}
        renderSettings={renderSettings}
      />
    )
  }

  return (
    <DataTableTableScope table={table}>
      <DataTableLayoutContext value={layout}>
        <DataTableLineContext value={line}>
          <DataTableTypeFilterContext value={setTyping}>
            <View
              data-slot="data-table-content"
              data-variant={variant}
              data-lines={view.lines}
              className={cn("cn-data-table-content min-h-0", className)}
              {...props}
            >
              <DataTableFilterBar
                table={table}
                typing={typing}
                onTypingChange={setTyping}
                onOpen={openColumn}
              />
              <View className="relative min-h-0 shrink">
                <Animated.ScrollView
                  data-slot="data-table-viewport"
                  onLayout={(event) =>
                    setViewportWidth(event.nativeEvent.layout.width)
                  }
                  horizontal
                  bounces={false}
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  scrollEventThrottle={16}
                  onScroll={onScroll}
                >
                  <View data-slot="data-table-table" style={{ width }}>
                    <View
                      data-slot="data-table-header"
                      role="row"
                      className="cn-data-table-header flex-row"
                    >
                      <DataTableMemo
                        deps={[
                          columns,
                          headRows,
                          tracks,
                          widths,
                          drawn,
                          state.sorting,
                          state.columnFilters,
                          state.globalFilter,
                          state.columnVisibility,
                          grouping,
                          table.commands,
                          labels,
                          renderColumnMenu,
                          renderSettings,
                        ]}
                      >
                        {() => drawHeads(0, 0, columns.length)}
                      </DataTableMemo>
                    </View>
                    {error ??
                      (drawn.size === 0 ? (
                        <View
                          data-slot={loading ? "data-table-loading" : undefined}
                          accessibilityLiveRegion={loading ? "polite" : "none"}
                          accessibilityLabel={
                            loading ? labels.loading : undefined
                          }
                          className="cn-data-table-empty items-center"
                          style={{ width: viewportWidth || undefined }}
                        >
                          {loading ? (
                            <Spinner />
                          ) : (
                            (empty ?? <DataTableEmptyState table={table} />)
                          )}
                        </View>
                      ) : (
                        <DataTablePickingContext value={isPicking}>
                          <VirtualizedList
                            ref={list}
                            data-slot="data-table-body"
                            data={drawn.size}
                            extraData={[state, view, openId]}
                            getItemCount={() => drawn.size}
                            getItem={(_, index) => index}
                            keyExtractor={(_, index) => drawn.keyAt(index)}
                            stickyHeaderIndices={stickyHeaders}
                            nestedScrollEnabled
                            keyboardShouldPersistTaps="handled"
                            keyboardDismissMode="on-drag"
                            windowSize={Math.max(3, overscan * 2 + 1)}
                            onViewableItemsChanged={onViewableItemsChanged}
                            renderItem={({ index }) => drawItem(index)}
                            ListFooterComponent={
                              loadingMore ? (
                                <View
                                  accessibilityLiveRegion="polite"
                                  accessibilityLabel={labels.loadingMore}
                                  className="cn-data-table-loading-more items-center"
                                  style={{ width: viewportWidth || undefined }}
                                >
                                  <Spinner />
                                </View>
                              ) : undefined
                            }
                          />
                        </DataTablePickingContext>
                      ))}
                    {hasFooter ? (
                      <View
                        data-slot="data-table-footer"
                        className="cn-data-table-footer"
                      >
                        <DataTableFooterContext value={footerScope}>
                          {renderFooter ? (
                            renderFooter()
                          ) : (
                            <DataTableFooterRow />
                          )}
                        </DataTableFooterContext>
                      </View>
                    ) : null}
                  </View>
                </Animated.ScrollView>
                {loading && drawn.size > 0 ? (
                  <View
                    pointerEvents="none"
                    className="absolute inset-x-0 top-0"
                  >
                    {headRows.slice(1).map((_, row) => (
                      <View key={row} className="cn-data-table-loading-step" />
                    ))}
                    <View
                      data-slot="data-table-loading-bar"
                      accessibilityLiveRegion="polite"
                      accessibilityLabel={labels.loading}
                      className="cn-data-table-loading-bar"
                    />
                  </View>
                ) : null}
              </View>
              <DataTableSortStatus table={table} />
              <DataTableSelectionPlaceContext
                value={hasFooter ? "above-footer" : "floating"}
              >
                {children}
              </DataTableSelectionPlaceContext>
              {columnMenu && menuColumn ? (
                <DataTableColumnMenu
                  column={menuColumn}
                  table={table}
                  open={columnMenu.isOpen}
                  onOpenChange={(isOpen) =>
                    setColumnMenu({ ...columnMenu, isOpen })
                  }
                >
                  {renderColumnMenu?.(menuColumn)}
                </DataTableColumnMenu>
              ) : null}
              {rowMenu ? (
                <DataTableRowMenu
                  table={table}
                  menu={rowMenu}
                  openRow={canOpen ? (row) => onRowClick?.(row) : undefined}
                  onClose={() => setRowMenu({ ...rowMenu, isOpen: false })}
                />
              ) : null}
            </View>
          </DataTableTypeFilterContext>
        </DataTableLineContext>
      </DataTableLayoutContext>
    </DataTableTableScope>
  )
}

/** Where the headers of groups are, which stick while their rows pass. */
function useStickyHeaders<TData extends RowData>(
  drawn: ReturnType<typeof getDataTableRows<TData>>,
  /** A group of more or fewer rows than it counts: a page, or a tree. */
  isUneven: boolean
) {
  return React.useMemo(() => {
    if (!drawn.isGrouped) return undefined
    const positions: number[] = []
    let position = 0
    while (position < drawn.size) {
      const entry = drawn.at(position)
      position += 1
      if (entry?.kind !== "group") continue
      positions.push(position - 1)
      // An open group's rows lead to the next header; a page can hold fewer
      // of them than the group has and a tree more, so there each is looked at.
      if (!isUneven && !entry.group.isCollapsed) position += entry.group.count
    }
    return positions
  }, [drawn, isUneven])
}

export {
  DataTableContent,
  DataTableContentContext,
  type DataTableContentOptions,
}
