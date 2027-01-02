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
import { flushSync } from "react-dom"

import {
  type DataTableFeatures,
  getDataTableRows,
} from "@/registry/bases/__base__/hooks/use-data-table"
import { isCommandChanged } from "@/registry/bases/__base__/hooks/use-data-table-commands"
import {
  createColumnLine,
  type DataTableColumnWindow,
  getColumnOffsets,
  getColumnWindow,
  getDrawnColumns,
  getHeadRows,
  getHeadTracks,
  WINDOWED_COLUMN_COUNT,
} from "@/registry/bases/__base__/lib/data-table-column-model"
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
  type DataTableCellProps,
  type DataTableColumn,
  DataTableGroupContext,
  type DataTableGroupScope,
  DataTableLineContext,
  type DataTableLineScope,
  DataTableMemo,
  DataTableRowContext,
  type DataTableRowScope,
  type DataTableRowState,
  type DataTableTable,
  DataTableTableScope,
  getCssName,
  getLabels,
  getTreeColumnId,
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
  DataTableHeadGroup,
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
import { usePreloadCalendar } from "@/registry/bases/__base__/ui/deferred-calendar"

/** The viewport before it's measured, so the first render draws rows. */
const INITIAL_RECT = { width: 0, height: 720 }
/** Its width then, for a table with more columns than it draws. */
const INITIAL_WIDTH = 1440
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
  /**
   * Props for a cell of a row beside ours: a color by its value, a title, or
   * the handlers of a feature you added. Keep the function between renders;
   * a new one draws the rows in view again, which is how it follows state.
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
  scope: string,
  startWidth: number
) {
  // The name of a group of columns stops where the pinned ones end.
  let rules = `[data-pin-scope="${scope}"] [data-slot="data-table-head-group"]:not([data-pinned]) [data-slot="data-table-head-group-label"]{inset-inline-start:calc(${startWidth}px + var(--density-12))}`
  for (const column of columns) {
    const pinned = column.getIsPinned()
    if (!pinned) continue
    const offset =
      pinned === "start" ? column.getStart("start") : column.getAfter("end")
    rules += `[data-pin-scope="${scope}"] [data-pin-column="${getCssName(column.id)}"]{inset-inline-${pinned}:${offset}px}`
  }
  return rules
}

/**
 * The columns in view, for a table with many: a row of 200 cells costs 200
 * cells for the twelve on screen. Columns keep their widths in the `<col>`s,
 * so the room of the others is exact and nothing moves as they come and go.
 */
function useColumnWindow<TData extends RowData>({
  table,
  columns,
  viewportRef,
}: {
  table: DataTableTable<TData>
  /** The columns that scroll. */
  columns: readonly DataTableColumn<TData>[]
  viewportRef: React.RefObject<HTMLDivElement | null>
}): DataTableColumnWindow | undefined {
  const isOn = columns.length >= WINDOWED_COLUMN_COUNT
  const sizing = table.state.columnSizing
  const pinnedWidth = table.getStartTotalSize() + table.getEndTotalSize()
  const offsets = React.useMemo(
    () =>
      isOn && sizing ? getColumnOffsets(columns.map((c) => c.getSize())) : [0],
    [isOn, columns, sizing]
  )
  const view = React.useRef({ start: 0, width: INITIAL_WIDTH })
  const [window, setWindow] = React.useState<DataTableColumnWindow>()
  const find = (current: DataTableColumnWindow | undefined) =>
    getColumnWindow({
      offsets,
      start: view.current.start,
      end: view.current.start + Math.max(0, view.current.width - pinnedWidth),
      current,
    })
  const latest = React.useRef(find)
  React.useLayoutEffect(() => {
    latest.current = find
  })

  React.useEffect(() => {
    const viewport = viewportRef.current
    if (!isOn || !viewport) return
    const update = () => setWindow((current) => latest.current(current))
    const onScroll = () => {
      const start = Math.abs(viewport.scrollLeft)
      if (start === view.current.start) return
      view.current.start = start
      // In the frame of the scroll, like the rows: a paint later, the edge of
      // a fast one would be empty.
      flushSync(update)
    }
    const observer = new ResizeObserver(() => {
      view.current = {
        start: Math.abs(viewport.scrollLeft),
        width: viewport.clientWidth,
      }
      update()
    })
    observer.observe(viewport)
    viewport.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      observer.disconnect()
      viewport.removeEventListener("scroll", onScroll)
    }
  }, [isOn, viewportRef])

  // Worked out again as it draws, so columns that were resized, moved or
  // hidden never leave the view short for a frame.
  return isOn ? find(window) : undefined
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
  style,
  children,
  onKeyDown,
  onFocusCapture,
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
  const headers = [
    ...table.getStartLeafHeaders(),
    ...table.getCenterLeafHeaders(),
    ...table.getEndLeafHeaders(),
  ]
  const startGroups = table.getStartHeaderGroups()
  const centerGroups = table.getCenterHeaderGroups()
  const endGroups = table.getEndHeaderGroups()
  const headRows = React.useMemo(
    () => getHeadRows([startGroups, centerGroups, endGroups]),
    [startGroups, centerGroups, endGroups]
  )
  const headCount = Math.max(1, headRows.length)
  const tableWidth = table.getTotalSize()
  const startWidth = table.getStartTotalSize()
  const pinScope = React.useId().replace(/[^\w-]/g, "")
  const { columnSizing } = state
  const columnWidths = React.useMemo(
    () => getColumnWidths(table, columns),
    // The table is new on every render; these are what its widths come from.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [columns, columnSizing, tableWidth]
  )

  // What a line draws: every column, or in a wide table the ones in view and
  // those in use (an editor that is open, a head being dragged or resized).
  const window = useColumnWindow({ table, columns: centerColumns, viewportRef })
  const [focused, setFocused] = React.useState<string>()
  const [dragged, setDragged] = React.useState<string | null>(null)
  const resized = state.columnResizing.isResizingColumn
  const kept = window
    ? columns
        .flatMap(({ id }, index) =>
          id === focused || id === dragged || id === resized ? [index] : []
        )
        .join(" ")
    : ""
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
        kept: kept ? kept.split(" ").map(Number) : [],
      }),
    [columns, startCount, endCount, first, last, kept]
  )
  const tree = table.options.meta?.tree
  const treeColumnId =
    tree && tree.columnId !== false
      ? getTreeColumnId(columns, tree.columnId)
      : undefined
  const isWindowed = window !== undefined
  const line = React.useMemo<DataTableLineScope<TData>>(
    () => ({ columns, tracks, isWindowed, treeColumnId }),
    [columns, tracks, isWindowed, treeColumnId]
  )

  /** The column a cell is in. */
  function getCellColumn(cell: HTMLTableCellElement | null) {
    if (!cell) return undefined
    const { columnId } = cell.dataset
    if (columnId) return columns.find(({ id }) => id === columnId)
    const track = tracks[cell.cellIndex]
    return track?.kind === "column" ? columns[track.index] : undefined
  }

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
  const isLoadingWindows = loader?.isWindowed ?? false
  const requestRanges = loader?.requestRanges
  const resultKey = loader?.resultKey
  const { getRanges } = drawn
  React.useEffect(() => {
    if (!isLoadingWindows || !requestRanges || lastIndex < 0) return
    requestRanges(getRanges(firstIndex, lastIndex))
  }, [
    isLoadingWindows,
    requestRanges,
    resultKey,
    getRanges,
    firstIndex,
    lastIndex,
  ])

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
  const isToggleRuled = isCommandChanged(table, "toggle-row", [
    "canRun",
    "isShown",
  ])
  const hasCommand = (id: string) =>
    table.commands.some((command) => command.id === id)
  const isOpenOn = canOpen && hasCommand("open-row")
  const isPickOn = hasCommand("select")
  const isToggleOn = tree !== undefined && hasCommand("toggle-row")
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

  // Folding the group whose header is stuck leaves its rows behind: the
  // scroll goes to where the header is, so it stays under the pointer.
  function toggleGroup(group: DataTableGroupPlace, start: number) {
    const viewport = viewportRef.current
    if (viewport && viewport.scrollTop > start) viewport.scrollTop = start
    latest.current.table.runCommand("collapse", { group, source: "button" })
  }

  // Rows count on from the pages before; headers of groups count as rows.
  const firstEntry = drawn.at(0)
  const firstPlace =
    firstEntry?.kind === "row" && !drawn.isGrouped ? firstEntry.place : 0
  /** The header's rows come first. */
  const getRowIndex = (position: number) =>
    headCount + firstPlace + position + 1

  /** A command on a key, about the row and the column the focus is in. */
  function runKey(event: React.KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event)
    const { target, currentTarget } = event
    if (event.defaultPrevented || !(target instanceof HTMLElement)) return
    // Panels and menus are elsewhere in the page.
    if (!currentTarget.contains(target) || target.closest(TEXT_FIELDS)) return
    const line = target.closest('[data-slot="data-table-row"]')
    const position =
      Number(line?.getAttribute("aria-rowindex")) - getRowIndex(0)
    const entry = line ? drawn.at(position) : undefined
    const row = entry?.kind === "row" ? entry.row : undefined
    const id = table.runShortcut(event.nativeEvent, {
      row,
      column: getCellColumn(target.closest<HTMLTableCellElement>("td, th")),
      source: "key",
      openRow: row && canOpen ? () => onRowClick?.(row) : undefined,
    })
    if (id) event.preventDefault()
  }

  function drawGroup(group: DataTableGroupPlace, item: VirtualItem) {
    return (
      <DataTableMemo
        key={item.key}
        deps={[
          group,
          item.index,
          item.start,
          headCount,
          columnCount,
          renderGroup,
        ]}
      >
        {() => {
          const scope: DataTableGroupScope = {
            group,
            position: item.index,
            rowIndex: getRowIndex(item.index),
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
        deps={[index, loader, labels, isFirstInView, height]}
      >
        {() => (
          <DataTablePendingRow
            position={index}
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
    const { isClickable, isPickable, canExpand, editable } = getRules(row)
    const isExpanded = canExpand && row.getIsExpanded()
    return (
      <DataTableMemo
        key={row.id}
        deps={[
          row,
          isSelected,
          isOpen,
          item.index,
          firstPlace,
          headCount,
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
            position: item.index,
            rowIndex: getRowIndex(item.index),
            isOdd: (drawn.isGrouped ? place : item.index) % 2 === 1,
            editable: editable ? new Set(editable) : editableColumns,
            isClickable,
            isPickable,
            hasMenu: hasRowMenu,
            getCellProps,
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

  // What every head draws again for; a scroll across the columns isn't in it.
  const headDeps = [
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
  ]

  function drawHeadRow(cells: (typeof headRows)[number], rowAt: number) {
    const parts: React.ReactNode[] = []
    const span = headCount > 1 ? headCount : undefined
    const filler =
      rowAt > 0 ? null : (
        <th
          key="filler"
          aria-hidden
          rowSpan={span}
          className="cn-data-table-filler"
        />
      )
    const style =
      rowAt > 0
        ? ({ "--data-table-head-row": rowAt } as React.CSSProperties)
        : undefined
    const centerEnd = columns.length - endCount
    let hasFiller = false
    for (const track of getHeadTracks(cells, getDrawnColumns(tracks))) {
      const from = track.kind === "gap" ? track.from : track.cell.from
      if (!hasFiller && from >= centerEnd) {
        parts.push(filler)
        hasFiller = true
      }
      if (track.kind === "gap") {
        parts.push(
          <th
            key={`gap-${from}`}
            aria-hidden
            data-gap=""
            colSpan={track.span}
            rowSpan={track.rowSpan > 1 ? track.rowSpan : undefined}
            style={style}
            className="cn-data-table-filler"
          />
        )
        continue
      }
      const { head, isGroup, rowSpan } = track.cell
      const place = {
        style,
        "aria-colindex": isWindowed ? from + 1 : undefined,
      }
      parts.push(
        <DataTableMemo
          key={head.id}
          deps={[...headDeps, head, from, rowAt, rowSpan, isWindowed]}
        >
          {() =>
            isGroup ? (
              <DataTableHeadGroup
                header={head}
                columns={columns.slice(from, from + track.cell.span)}
                place={place}
              />
            ) : (
              <DataTableHead
                header={head}
                table={table}
                rowSpan={rowSpan > 1 ? rowSpan : undefined}
                place={place}
                renderMenu={renderColumnMenu}
                renderSettings={renderSettings}
              />
            )
          }
        </DataTableMemo>
      )
    }
    if (!hasFiller) parts.push(filler)
    return (
      <tr key={rowAt} aria-rowindex={rowAt + 1}>
        {parts}
      </tr>
    )
  }

  // A date column opens a calendar, in its filter and in its cells.
  usePreloadCalendar(
    columns.some(({ columnDef }) => columnDef.meta?.type === "date")
  )

  return (
    <DataTableTableScope table={table}>
      <DataTableLineContext value={line}>
        <div
          data-slot="data-table-content"
          data-variant={variant}
          data-footer={view.footer ? "" : undefined}
          data-resizing={isResizing ? "" : undefined}
          data-tall-header={headCount > 1 ? "" : undefined}
          style={
            headCount > 1
              ? ({
                  "--data-table-head-rows": headCount,
                  ...style,
                } as React.CSSProperties)
              : style
          }
          onPointerDownCapture={resizeGuide.onPointerDownCapture}
          onKeyDown={runKey}
          onFocusCapture={(event) => {
            onFocusCapture?.(event)
            const { target, currentTarget } = event
            // A panel opened from a cell is elsewhere; its column stays.
            if (!isWindowed || !currentTarget.contains(target)) return
            const cell = target.closest<HTMLTableCellElement>("td, th")
            setFocused(getCellColumn(cell)?.id)
          }}
          className={cn(
            "cn-data-table-content relative flex min-h-0 flex-1 flex-col",
            className
          )}
          {...props}
        >
          <DataTableSortStatus table={table} />
          <DataTableColumnDrag
            table={table}
            viewportRef={viewportRef}
            onDragChange={setDragged}
          >
            <style>{getPinRules(columns, pinScope, startWidth)}</style>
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
                aria-rowcount={headCount + drawn.lineCount}
                aria-colcount={isWindowed ? columns.length : undefined}
                aria-busy={loading || loadingMore}
                data-pin-scope={pinScope}
                style={{ minWidth: tableWidth }}
                className="cn-data-table-table w-full table-fixed border-separate border-spacing-0"
              >
                <DataTableMemo deps={[columns, columnWidths, endCount]}>
                  {() => (
                    <colgroup>
                      {columns.map((column, index) => (
                        <React.Fragment key={column.id}>
                          {index === columns.length - endCount && <col />}
                          <col style={{ width: columnWidths[index] }} />
                        </React.Fragment>
                      ))}
                      {endCount === 0 && <col />}
                    </colgroup>
                  )}
                </DataTableMemo>
                <thead
                  data-slot="data-table-header"
                  className="cn-data-table-header"
                >
                  <DataTableMemo deps={[...headDeps, headRows, tracks]}>
                    {() => headRows.map(drawHeadRow)}
                  </DataTableMemo>
                </thead>
                <tbody
                  data-slot="data-table-body"
                  data-refetching={isRefetching ? "" : undefined}
                  className="cn-data-table-body"
                >
                  {lines}
                  {!error && (isFirstLoad || loadingMore) && (
                    <DataTableSkeletonRows count={isFirstLoad ? 12 : 3} />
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
              startWidth={startWidth}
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
      </DataTableLineContext>
    </DataTableTableScope>
  )
}

export {
  DataTableContent,
  DataTableContentContext,
  type DataTableContentOptions,
}
