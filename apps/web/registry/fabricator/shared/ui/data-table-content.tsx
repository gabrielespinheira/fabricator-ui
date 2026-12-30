"use client"

// The Data Table's scroll: a sticky header, virtual rows with groups among
// them, and a footer. Rows, the header and the footer are parts of their
// own; this places them and keeps a scroll cheap.
import * as React from "react"
import { type Row, type RowData } from "@tanstack/react-table"
import {
  defaultRangeExtractor,
  type Range,
  useVirtualizer,
  type VirtualItem,
} from "@tanstack/react-virtual"
import { cn } from "cn"

import {
  type DataTableFeatures,
  getDataTableRows,
} from "@/registry/bases/__base__/hooks/use-data-table"
import { isCommandChanged } from "@/registry/bases/__base__/hooks/use-data-table-commands"
import { type DataTableGroupPlace } from "@/registry/bases/__base__/lib/data-table-group-model"
import {
  getColumnShares,
  shouldLoadMore,
} from "@/registry/bases/__base__/lib/data-table-model"
import {
  DataTableRowMenu,
  type DataTableRowMenuState,
} from "@/registry/bases/__base__/ui/data-table-commands"
import {
  type DataTableColumn,
  DataTableGroupContext,
  type DataTableGroupScope,
  DataTableMemo,
  DataTableRowContext,
  type DataTableRowScope,
  type DataTableRowState,
  type DataTableTable,
  DataTableTableScope,
  getCssName,
  getLabels,
  useDataTablePart,
  useDataTableView,
} from "@/registry/bases/__base__/ui/data-table-context"
import {
  type DataTableAggregateState,
  DataTableFooterContext,
  DataTableFooterRow,
  type DataTableFooterScope,
  useDataTableAggregates,
} from "@/registry/bases/__base__/ui/data-table-footer"
import {
  DataTableColumnDrag,
  DataTableHead,
  DataTableSortStatus,
  useResizeGuide,
} from "@/registry/bases/__base__/ui/data-table-header"
import {
  DataTableEmptyState,
  DataTableErrorState,
  DataTableGroupRow,
  DataTablePendingRow,
  DataTableRow,
  DataTableSkeletonRows,
} from "@/registry/bases/__base__/ui/data-table-rows"
import { DataTableScrollLayer } from "@/registry/bases/__base__/ui/data-table-scroll"

/** The viewport before it's measured, so the first render draws rows. */
const INITIAL_RECT = { width: 0, height: 720 }
/** Pixels a millisecond above which rows coming in draw as skeletons. */
const SKIM_SPEED = 4
/** How long after the last fast scroll the real rows come back. */
const SKIM_SETTLE = 90
/** Skeleton rows drawn ahead of a fast scroll. */
const SKIM_AHEAD = 40

// Typing in these never runs a shortcut.
const TEXT_FIELDS =
  "input, textarea, select, [contenteditable=true], [role=combobox], [role=listbox]"

const NO_COLUMNS: ReadonlySet<string> = new Set()

/** What the content draws and does, which `DataTable` takes too. */
type DataTableContentOptions<TData extends RowData> = {
  /** First load (skeleton rows) or a refetch (a line under the header). */
  loading?: boolean
  /** Skeleton rows after the last row while the next ones load. */
  loadingMore?: boolean
  /** More rows wait on the server: scrolling near the end calls `onLoadMore`. */
  hasMore?: boolean
  onLoadMore?: () => void
  /** Rows from the end at which `onLoadMore` fires. */
  loadMoreThreshold?: number
  /** Rows drawn beyond each edge of the view. */
  overscan?: number
  /** Replaces the default empty state. */
  empty?: React.ReactNode
  /** Shown in place of the rows, such as an Empty with a retry button. */
  error?: React.ReactNode
  /** A press on a row, or Enter on it: what the `open-row` command does. */
  onRowClick?: (row: Row<DataTableFeatures, TData>) => void
  /** The row that is open beside the table, lit apart from the checked ones. */
  openId?: string | null
  /**
   * Draws a row: a `DataTableRow` with cells of yours, or one from
   * `DataTableRowSpan`. Its height is read, so rows can differ. Keep the
   * function between renders, or every row in view draws again with it.
   */
  renderRow?: (row: DataTableRowState<TData>) => React.ReactNode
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

/** What `DataTable` was given for the content inside it. */
const DataTableContentContext = React.createContext<unknown>(null)

// MARK: Columns

/**
 * Columns fill the table: the room their sizes leave is shared out in CSS
 * (cqw is the viewport's width), so it holds from the server's first paint
 * and through a window resize without a render. With no room left every
 * column is its own size and the table scrolls, which is also the only time
 * the pinned offsets matter.
 */
function getColumnWidths<TData extends RowData>(
  table: DataTableTable<TData>,
  columns: readonly DataTableColumn<TData>[]
) {
  const tableWidth = table.getTotalSize()
  const sizing = table.state.columnSizing
  const shares = getColumnShares(
    columns.map((column) => ({
      size: column.getSize(),
      type: column.columnDef.meta?.type,
      fixed:
        column.columnDef.meta?.kind !== undefined ||
        sizing[column.id] !== undefined,
    }))
  )
  return columns.map((column, index) => {
    const size = column.getSize()
    const share = shares[index]
    if (!share) return size
    const width = `${size}px + max(0px, 100cqw - ${tableWidth}px) * ${share.toFixed(5)}`
    const { maxSize } = column.columnDef
    return maxSize !== undefined && maxSize < Number.MAX_SAFE_INTEGER
      ? `min(${maxSize}px, ${width})`
      : `calc(${width})`
  })
}

/**
 * A resize touches as little as it can: widths go on the <col>s (layout
 * only), and pinned offsets in rules that match the pinned column's cells
 * alone. A custom property on the table would restyle every cell.
 */
function getPinRules<TData extends RowData>(
  columns: readonly DataTableColumn<TData>[],
  scope: string
) {
  let rules = ""
  for (const column of columns) {
    const pinned = column.getIsPinned()
    if (!pinned) continue
    const offset =
      pinned === "start" ? column.getStart("start") : column.getAfter("end")
    rules += `[data-pin-scope="${scope}"] [data-pin-column="${getCssName(column.id)}"]{inset-inline-${pinned}:${offset}px}`
  }
  return rules
}

// MARK: Scrolling

/** A row's height, read from a probe since it follows the density. */
function useRowHeight() {
  const [rowHeight, setRowHeight] = React.useState(48)
  const ref = React.useRef<HTMLSpanElement>(null)
  React.useLayoutEffect(() => {
    const probe = ref.current
    if (!probe) return
    const measure = () => {
      const height = probe.getBoundingClientRect().height
      if (height > 0) setRowHeight(height)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(probe)
    return () => observer.disconnect()
  }, [])
  return { ref, rowHeight }
}

/**
 * Skimming: while the scroll is fast, rows coming in draw as skeletons and
 * the real ones arrive once it slows, so every frame keeps up. Not while
 * focus is in a row, where an editor may be open.
 */
function useSkimming(viewportRef: React.RefObject<HTMLDivElement | null>) {
  const [isSkimming, setSkimming] = React.useState(false)
  const skimRef = React.useRef({ offset: 0, at: 0, timer: 0, forward: true })
  React.useEffect(() => () => window.clearTimeout(skimRef.current.timer), [])
  const onScroll = (instance: { scrollOffset: number | null }) => {
    const skim = skimRef.current
    const now = performance.now()
    const offset = instance.scrollOffset ?? 0
    const speed = Math.abs(offset - skim.offset) / Math.max(now - skim.at, 1)
    skim.forward = offset >= skim.offset
    skim.offset = offset
    skim.at = now
    if (speed < SKIM_SPEED) return
    if (viewportRef.current?.querySelector("tr:focus-within")) return
    setSkimming(true)
    window.clearTimeout(skim.timer)
    skim.timer = window.setTimeout(() => setSkimming(false), SKIM_SETTLE)
  }
  // Skimming draws far ahead in the direction of the scroll: skeletons are
  // cheap, and the screen never outruns them.
  const getRange = React.useCallback(
    (range: Range) => {
      if (!isSkimming) return defaultRangeExtractor(range)
      const { forward } = skimRef.current
      const start = Math.max(
        range.startIndex - (forward ? range.overscan : SKIM_AHEAD),
        0
      )
      const end = Math.min(
        range.endIndex + (forward ? SKIM_AHEAD : range.overscan),
        range.count - 1
      )
      return Array.from(
        { length: end - start + 1 },
        (_, index) => start + index
      )
    },
    [isSkimming]
  )
  return { isSkimming, onScroll, getRange }
}

// MARK: The content

/**
 * The scrolling table: a sticky header that sorts and filters, virtual
 * rows that edit in place, pinned columns, groups, loading and empty states,
 * and a footer of calculations. Give it a height (or let a sized DataTable
 * stretch it). With `useDataTable({ load })` it loads, refreshes and loads
 * more on its own; the props below override that.
 */
function DataTableContent<TData extends RowData>({
  table: ownTable,
  className,
  children,
  onKeyDown,
  ...ownOptions
}: Omit<React.ComponentProps<"div">, "onClick"> &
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
  const viewportRef = React.useRef<HTMLDivElement>(null)
  const labels = getLabels(table)
  const { state } = table
  const {
    loader,
    grouping,
    editCell,
    hasRowMenu = false,
  } = table.options.meta ?? {}
  const rows = table.getRowModel().rows
  const drawn = getDataTableRows(table)
  const status = loader?.status
  const loading =
    loadingProp ?? (status === "loading" || status === "refreshing")
  const error =
    errorProp ??
    (status === "error" ? <DataTableErrorState table={table} /> : undefined)

  const startColumns = table.getStartVisibleLeafColumns()
  const centerColumns = table.getCenterVisibleLeafColumns()
  const endColumns = table.getEndVisibleLeafColumns()
  const columns = React.useMemo(
    () => [...startColumns, ...centerColumns, ...endColumns],
    [startColumns, centerColumns, endColumns]
  )
  const columnCount = columns.length + 1
  const fillerIndex = startColumns.length + centerColumns.length
  const headers = [
    ...table.getStartLeafHeaders(),
    ...table.getCenterLeafHeaders(),
    ...table.getEndLeafHeaders(),
  ]
  const tableWidth = table.getTotalSize()
  const pinScope = React.useId().replace(/[^\w-]/g, "")
  const columnWidths = getColumnWidths(table, columns)

  // The rows in view: every one is as tall as the density says, unless an
  // app draws them. Stable callbacks: a new one makes the virtualizer measure
  // every row again, which is O(rows) on each render.
  const { ref: rowProbeRef, rowHeight } = useRowHeight()
  const { isSkimming, onScroll, getRange } = useSkimming(viewportRef)
  const { keyAt, headerOf } = drawn
  const estimateSize = React.useCallback(() => rowHeight, [rowHeight])
  // The header of the group at the top stays drawn, so it can stick there.
  const rangeExtractor = React.useCallback(
    (range: Range) => {
      const places = getRange(range)
      const header = headerOf(range.startIndex)
      return header === undefined || header >= (places[0] ?? 0)
        ? places
        : [header, ...places]
    },
    [getRange, headerOf]
  )
  const virtualizer = useVirtualizer({
    count: drawn.size,
    getScrollElement: () => viewportRef.current,
    estimateSize,
    getItemKey: keyAt,
    overscan,
    rangeExtractor,
    initialRect: INITIAL_RECT,
    onChange: onScroll,
  })
  React.useEffect(() => {
    virtualizer.measure()
  }, [virtualizer, rowHeight])

  // A new sort, filter, search or grouping starts from the first row: at once
  // for rows here, and when the new rows arrive for a loader.
  const groupedBy = grouping?.state.by ?? null
  const viewKey = loader
    ? loader.resultKey
    : JSON.stringify([
        state.sorting,
        state.columnFilters,
        state.globalFilter,
        groupedBy,
      ])
  React.useEffect(() => {
    // Reading the scroll range lays out the new rows, so a table already at
    // the top (the virtualizer knows from its last scroll) skips it.
    if (!virtualizer.scrollOffset) return
    virtualizer.scrollToOffset(0)
  }, [virtualizer, viewKey])

  const items = virtualizer.getVirtualItems()
  // The stuck header is drawn from further up: it isn't in view itself.
  const isStuck =
    items.length > 1 && (items[1]?.index ?? 0) - (items[0]?.index ?? 0) > 1
  const firstIndex = items[isStuck ? 1 : 0]?.index ?? 0
  const lastIndex = items.at(-1)?.index ?? -1

  // The windows in view load as the scroll reaches them (again when a new
  // view's rows arrive).
  const isWindowed = loader?.isWindowed ?? false
  const requestRanges = loader?.requestRanges
  const resultKey = loader?.resultKey
  const { getRanges } = drawn
  React.useEffect(() => {
    if (!isWindowed || !requestRanges || lastIndex < 0) return
    requestRanges(getRanges(firstIndex, lastIndex))
  }, [isWindowed, requestRanges, resultKey, getRanges, firstIndex, lastIndex])

  // Infinite scroll: once per approach to the end, never while loading.
  const requested = React.useRef(-1)
  React.useEffect(() => {
    if (!onLoadMore) return
    if (requested.current === rows.length) return
    if (
      shouldLoadMore({
        lastIndex,
        rowCount: drawn.size,
        threshold: loadMoreThreshold,
        hasMore,
        loading: loading || loadingMore,
      })
    ) {
      requested.current = rows.length
      onLoadMore()
    }
  }, [
    lastIndex,
    rows.length,
    drawn.size,
    hasMore,
    loading,
    loadingMore,
    loadMoreThreshold,
    onLoadMore,
  ])

  const isFirstLoad = loading && rows.length === 0
  const isRefetching = loading && rows.length > 0
  const isEmpty = !loading && !error && drawn.size === 0
  const isResizing = Boolean(state.columnResizing.isResizingColumn)
  const resizeGuide = useResizeGuide()
  const footer = useDataTableAggregates({
    table,
    aggregates: aggregatesProp,
    onAggregatesChange,
    isOff: !view.footer || isFirstLoad,
  })

  // What a row can do. The app's own rules are asked for every row drawn, and
  // nothing is asked while there are none.
  const [menu, setMenu] = React.useState<DataTableRowMenuState | null>(null)
  const latest = React.useRef({ table, onRowClick })
  React.useLayoutEffect(() => {
    latest.current = { table, onRowClick }
  })
  const [actions] = React.useState(() => ({
    onOpen: (row: Row<DataTableFeatures, TData>, source: "pointer" | "key") => {
      const { table, onRowClick } = latest.current
      table.runCommand("open-row", {
        row,
        source,
        openRow: () => onRowClick?.(row),
      })
    },
    onMenu: (
      row: Row<DataTableFeatures, TData>,
      trigger: HTMLElement,
      point?: { x: number; y: number }
    ) => {
      const { left, bottom } = trigger.getBoundingClientRect()
      setMenu({
        rowId: row.id,
        point: point ?? { x: left, y: bottom },
        trigger,
      })
    },
  }))
  const canOpen =
    onRowClick !== undefined || isCommandChanged(table, "open-row", ["run"])
  const isOpenRuled = isCommandChanged(table, "open-row", ["canRun", "isShown"])
  const isEditRuled = isCommandChanged(table, "edit-cell", [
    "canRun",
    "isShown",
  ])
  const isPickRuled = isCommandChanged(table, "select", ["canRun", "isShown"])
  const hasCommand = (id: string) =>
    table.commands.some((command) => command.id === id)
  const isOpenOn = canOpen && hasCommand("open-row")
  const isPickOn = hasCommand("select")
  const canEdit = editCell !== undefined && hasCommand("edit-cell")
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
      (!isPickRuled || table.canRunCommand("select", { row, rows: [row] })),
    editable: isEditRuled
      ? [...editableColumns].filter((id) =>
          table.canRunCommand("edit-cell", { row, column: table.getColumn(id) })
        )
      : undefined,
  })

  // Folding the group whose header is stuck leaves its rows behind: the
  // scroll goes to where the header is, so it stays under the pointer.
  function toggleGroup(group: DataTableGroupPlace, start: number) {
    const viewport = viewportRef.current
    if (viewport && viewport.scrollTop > start) viewport.scrollTop = start
    latest.current.table.runCommand("collapse", { group, source: "button" })
  }

  // Rows count on from the pages before; headers of groups count as rows.
  const first = drawn.at(0)
  const firstPlace = first?.kind === "row" && !drawn.isGrouped ? first.place : 0

  /** A command on a key, about the row and the column the focus is in. */
  function runKey(event: React.KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event)
    const { target, currentTarget } = event
    if (event.defaultPrevented || !(target instanceof HTMLElement)) return
    // Panels and menus are elsewhere in the page.
    if (!currentTarget.contains(target) || target.closest(TEXT_FIELDS)) return
    const line = target.closest('[data-slot="data-table-row"]')
    const cell = target.closest<HTMLTableCellElement>("td, th")?.cellIndex ?? -1
    const position =
      Number(line?.getAttribute("aria-rowindex")) - 2 - firstPlace
    const entry = line ? drawn.at(position) : undefined
    const row = entry?.kind === "row" ? entry.row : undefined
    const id = table.runShortcut(event.nativeEvent, {
      row,
      column: columns[cell > fillerIndex ? cell - 1 : cell],
      source: "key",
      openRow: row && canOpen ? () => onRowClick?.(row) : undefined,
    })
    if (id) event.preventDefault()
  }

  function drawGroup(group: DataTableGroupPlace, item: VirtualItem) {
    return (
      <DataTableMemo
        key={item.key}
        deps={[group, item.index, item.start, columnCount, renderGroup]}
      >
        {() => {
          const scope: DataTableGroupScope = {
            group,
            position: item.index,
            rowIndex: item.index + 2,
            columnCount,
            onToggle: () => toggleGroup(group, item.start),
          }
          return (
            <DataTableGroupContext value={scope}>
              {renderGroup ? renderGroup(group) : <DataTableGroupRow />}
            </DataTableGroupContext>
          )
        }}
      </DataTableMemo>
    )
  }

  function drawPending(item: VirtualItem, index: number) {
    const isFirstInView = item.index === firstIndex
    const height = renderRow ? item.size : undefined
    return (
      <DataTableMemo
        key={`pending-${item.index}`}
        deps={[
          index,
          columns,
          fillerIndex,
          loader,
          labels,
          isFirstInView,
          height,
        ]}
      >
        {() => (
          <DataTablePendingRow
            position={index}
            columns={columns}
            fillerIndex={fillerIndex}
            loader={loader}
            labels={labels}
            firstInView={isFirstInView}
            height={height}
          />
        )}
      </DataTableMemo>
    )
  }

  function drawItem(item: VirtualItem) {
    const entry = drawn.at(item.index)
    if (!entry) return null
    if (entry.kind === "group") return drawGroup(entry.group, item)
    const { row, place, group } = entry
    if (!row || isSkimming) return drawPending(item, entry.index)
    const isSelected = Boolean(state.rowSelection[row.id])
    const isOpen = row.id === openId
    const { isClickable, isPickable, editable } = getRules(row)
    return (
      <DataTableMemo
        key={row.id}
        deps={[
          row,
          isSelected,
          isOpen,
          item.index,
          firstPlace,
          place,
          columns,
          isClickable,
          isPickable,
          editableColumns,
          editable?.join(" "),
          hasRowMenu,
          labels,
          renderRow,
          renderRow ? group : group?.id,
        ]}
      >
        {() => {
          const scope: DataTableRowScope<TData> = {
            state: { row, number: place + 1, isSelected, isOpen, group },
            position: item.index,
            rowIndex: firstPlace + item.index + 2,
            isOdd: (drawn.isGrouped ? place : item.index) % 2 === 1,
            columns,
            fillerIndex,
            editable: editable ? new Set(editable) : editableColumns,
            isClickable,
            isPickable,
            hasMenu: hasRowMenu,
            measure: renderRow ? virtualizer.measureElement : undefined,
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

  // Each row, the header and the footer redraw only when what they show
  // changes: a scroll mounts the rows coming into view and nothing else,
  // and a resize restyles the table through its CSS variables.
  const lines: React.ReactNode[] = []
  let end = 0
  let gaps = 0
  const addGap = (until: number) => {
    if (until <= end) return
    lines.push(
      <tr key={`gap-${gaps}`} aria-hidden style={{ height: until - end }}>
        <td colSpan={columnCount} className="cn-data-table-spacer p-0" />
      </tr>
    )
    gaps += 1
  }
  if (!error && !isFirstLoad) {
    for (const item of items) {
      addGap(item.start)
      lines.push(drawItem(item))
      end = item.end
    }
    if (items.length > 0) addGap(virtualizer.getTotalSize())
  }

  return (
    <DataTableTableScope table={table}>
      <div
        data-slot="data-table-content"
        data-variant={variant}
        data-footer={view.footer ? "" : undefined}
        data-resizing={isResizing ? "" : undefined}
        onPointerDownCapture={resizeGuide.onPointerDownCapture}
        onKeyDown={runKey}
        className={cn(
          "cn-data-table-content relative flex min-h-0 flex-1 flex-col",
          className
        )}
        {...props}
      >
        <DataTableSortStatus table={table} />
        <DataTableColumnDrag table={table} viewportRef={viewportRef}>
          <style>{getPinRules(columns, pinScope)}</style>
          <div
            ref={viewportRef}
            data-slot="data-table-viewport"
            data-empty={isEmpty || error ? "" : undefined}
            data-grouped={drawn.isGrouped ? "" : undefined}
            // A size container has no width of its own; this keeps the table's
            // for a parent that shrinks to fit.
            style={{ containIntrinsicInlineSize: tableWidth }}
            className="cn-data-table-viewport @container relative min-h-0 flex-1 overflow-auto overscroll-none"
          >
            <span
              ref={rowProbeRef}
              aria-hidden
              className="pointer-events-none invisible absolute h-(--data-table-row-height) w-px"
            />
            <table
              data-slot="data-table-table"
              aria-rowcount={
                1 + (drawn.isGrouped ? drawn.size : drawn.rowCount)
              }
              aria-busy={loading || loadingMore}
              data-pin-scope={pinScope}
              style={{ minWidth: tableWidth }}
              className="cn-data-table-table w-full table-fixed border-separate border-spacing-0"
            >
              <colgroup>
                {columns.map((column, index) => (
                  <React.Fragment key={column.id}>
                    {index === fillerIndex && <col />}
                    <col style={{ width: columnWidths[index] }} />
                  </React.Fragment>
                ))}
                {fillerIndex >= columns.length && <col />}
              </colgroup>
              <thead
                data-slot="data-table-header"
                className="cn-data-table-header"
              >
                <DataTableMemo
                  deps={[
                    columns,
                    rows,
                    state.sorting,
                    state.columnFilters,
                    state.globalFilter,
                    state.columnVisibility,
                    state.pagination,
                    grouping,
                    table.commands,
                    labels,
                    renderColumnMenu,
                    renderSettings,
                  ]}
                >
                  {() => (
                    <tr aria-rowindex={1}>
                      {headers.map((header, index) => (
                        <React.Fragment key={header.id}>
                          {index === fillerIndex && (
                            <th aria-hidden className="cn-data-table-filler" />
                          )}
                          <DataTableHead
                            header={header}
                            table={table}
                            renderMenu={renderColumnMenu}
                            renderSettings={renderSettings}
                          />
                        </React.Fragment>
                      ))}
                      {fillerIndex >= columns.length && (
                        <th aria-hidden className="cn-data-table-filler" />
                      )}
                    </tr>
                  )}
                </DataTableMemo>
              </thead>
              <tbody
                data-slot="data-table-body"
                data-refetching={isRefetching ? "" : undefined}
                className="cn-data-table-body"
              >
                {lines}
                {!error && (isFirstLoad || loadingMore) && (
                  <DataTableSkeletonRows
                    columns={columns}
                    count={isFirstLoad ? 12 : 3}
                    fillerIndex={fillerIndex}
                  />
                )}
              </tbody>
              {view.footer && (
                <tfoot
                  data-slot="data-table-footer"
                  className="cn-data-table-footer"
                >
                  <DataTableMemo
                    deps={[
                      columns,
                      drawn,
                      labels,
                      footer.aggregates,
                      footer.values,
                      renderFooter,
                    ]}
                  >
                    {() => {
                      // A footer reads its header alone, whatever the rows are.
                      const scope = {
                        ...footer,
                        headers,
                        fillerIndex,
                      } as unknown as DataTableFooterScope
                      return (
                        <DataTableFooterContext value={scope}>
                          {renderFooter ? (
                            renderFooter()
                          ) : (
                            <DataTableFooterRow />
                          )}
                        </DataTableFooterContext>
                      )
                    }}
                  </DataTableMemo>
                </tfoot>
              )}
            </table>
          </div>
          <DataTableScrollLayer
            viewportRef={viewportRef}
            startWidth={table.getStartTotalSize()}
            endWidth={table.getEndTotalSize()}
          />
          {isRefetching && (
            <div
              aria-hidden
              data-slot="data-table-loading-bar"
              className="cn-data-table-loading-bar pointer-events-none absolute inset-x-0 z-30"
            />
          )}
          {resizeGuide.guide !== null && (
            <div
              aria-hidden
              data-slot="data-table-resize-guide"
              style={{ left: resizeGuide.guide }}
              className="cn-data-table-resize-guide pointer-events-none absolute inset-y-0 z-30"
            />
          )}
          {(isEmpty || error) && (
            <div
              data-slot="data-table-empty"
              className="cn-data-table-empty absolute inset-x-0 bottom-0 z-10 flex items-center justify-center"
            >
              {error ?? empty ?? <DataTableEmptyState table={table} />}
            </div>
          )}
          {children}
        </DataTableColumnDrag>
        {menu && (
          <DataTableRowMenu
            table={table}
            menu={menu}
            openRow={canOpen ? (row) => onRowClick?.(row) : undefined}
            onClose={() => setMenu(null)}
          />
        )}
      </div>
    </DataTableTableScope>
  )
}

export {
  DataTableContent,
  DataTableContentContext,
  type DataTableContentOptions,
}
