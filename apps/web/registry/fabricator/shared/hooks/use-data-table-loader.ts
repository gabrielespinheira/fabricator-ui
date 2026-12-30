"use client"

// Rows from a server for the Data Table: the first window for each view, the
// next ones as they come into view, retries, and an edited row put in place.
import * as React from "react"
import {
  type ColumnFiltersState,
  type PaginationState,
  type RowData,
  type SortingState,
} from "@tanstack/react-table"

import {
  type DataTableAggregates,
  type DataTableLoaderState,
  type DataTableLoaderStatus,
} from "@/registry/bases/__base__/lib/data-table-features"
import {
  type DataTableGroupCount,
  type DataTableRowRange,
} from "@/registry/bases/__base__/lib/data-table-group-model"
import {
  getWindowsToCancel,
  getWindowsToLoad,
  indexWindows,
  replaceDataTableWindowRow,
  replaceIndexedRow,
  retainDataTableWindows,
} from "@/registry/bases/__base__/lib/data-table-model"

/** What a loader is asked for: a window of rows and the view that orders them. */
export type DataTableQuery = {
  offset: number
  limit: number
  sorting: SortingState
  filters: ColumnFiltersState
  search: string
  /** The column rows group by. Rows come in the order of their groups. */
  groupBy?: string
}

export type DataTablePage<TData> = {
  rows: TData[]
  /** How many rows match the query in all. */
  total: number
  aggregates?: DataTableAggregates
  /**
   * With `groupBy`: every group that matches and how many rows it has, in the
   * order the rows come.
   */
  groups?: readonly DataTableGroupCount[]
}

export type DataTableLoader<TData> = (
  query: DataTableQuery,
  signal: AbortSignal
) => Promise<DataTablePage<TData>>

/** Search waits this long after the last keystroke before asking a loader. */
const SEARCH_DELAY = 250

/** A fast scroll asks for its windows this long after it settles. */
const SETTLE_DELAY = 120

const NO_WINDOWS: ReadonlySet<number> = new Set()

function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = React.useState(value)
  React.useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

type Remote<TData> = {
  request: AbortSignal | null
  key: string | null
  /** Rows by window, so a scroll can jump ahead and load what's in view. */
  windows: ReadonlyMap<number, TData[]>
  index: ReturnType<typeof indexWindows<TData>>
  total: number
  aggregates?: DataTableAggregates
  groups?: readonly DataTableGroupCount[]
  isWindowed: boolean
  error: unknown
  failed: boolean
}

type DataTableLoaderOptions<TData extends RowData> = {
  load: DataTableLoader<TData> | undefined
  sorting: SortingState
  columnFilters: ColumnFiltersState
  globalFilter: string
  pagination: PaginationState
  paginate: boolean
  pageSize: number
  maxCachedWindows: number
  groupBy: string | null
  queryKey: unknown
}

export function useDataTableLoader<TData extends RowData>({
  load,
  sorting,
  columnFilters,
  globalFilter,
  pagination,
  paginate,
  pageSize,
  maxCachedWindows,
  groupBy,
  queryKey,
}: DataTableLoaderOptions<TData>) {
  const search = useDebounced(globalFilter, SEARCH_DELAY)
  const [remote, setRemote] = React.useState<Remote<TData>>(() => ({
    key: null,
    request: null,
    windows: new Map(),
    index: indexWindows(new Map<number, TData[]>(), pageSize),
    total: 0,
    isWindowed: !paginate,
    error: undefined,
    failed: false,
  }))
  const [failedWindows, setFailedWindows] =
    React.useState<ReadonlySet<number>>(NO_WINDOWS)
  const [attempt, setAttempt] = React.useState(0)
  const loadRef = React.useRef(load)
  React.useLayoutEffect(() => {
    loadRef.current = load
  })

  // Folded groups lie between the rows of a page, so a table that groups
  // loads what's in view, with pages too.
  const page = paginate && groupBy === null ? pagination : null
  const windowSize = paginate ? pagination.pageSize : pageSize
  const key = JSON.stringify([
    sorting,
    columnFilters,
    search,
    page,
    windowSize,
    attempt,
    groupBy,
    queryKey,
  ])
  const hasLoader = load !== undefined
  const windowIndex = remote.index

  // Requests out, by window. The view's first window counts as one.
  const pendingRef = React.useRef(new Map<number, AbortController>())
  // What a window request needs, read when it fires rather than when the
  // range was asked for.
  const viewRef = React.useRef({
    key,
    sorting,
    columnFilters,
    search,
    groupBy,
    remote,
    failedWindows,
    windowSize,
    maxCachedWindows,
  })
  React.useLayoutEffect(() => {
    viewRef.current = {
      key,
      sorting,
      columnFilters,
      search,
      groupBy,
      remote,
      failedWindows,
      windowSize,
      maxCachedWindows,
    }
  })

  React.useEffect(() => {
    const fetchRows = loadRef.current
    if (!fetchRows) return
    // Windows for the old view would land in the new one.
    const pending = pendingRef.current
    for (const controller of pending.values()) controller.abort()
    pending.clear()
    const controller = new AbortController()
    pending.set(0, controller)
    fetchRows(
      {
        offset: page ? page.pageIndex * page.pageSize : 0,
        limit: windowSize,
        sorting,
        filters: columnFilters,
        search,
        groupBy: groupBy ?? undefined,
      },
      controller.signal
    ).then(
      (next) => {
        if (pending.get(0) === controller) pending.delete(0)
        if (controller.signal.aborted) return
        const windows = new Map([[0, next.rows]])
        setRemote({
          key,
          request: controller.signal,
          windows,
          index: indexWindows(windows, windowSize),
          total: next.total,
          aggregates: next.aggregates,
          groups: groupBy === null ? undefined : next.groups,
          isWindowed: page === null,
          error: undefined,
          failed: false,
        })
        setFailedWindows(NO_WINDOWS)
      },
      (error: unknown) => {
        if (pending.get(0) === controller) pending.delete(0)
        if (controller.signal.aborted) return
        setRemote((current) => ({ ...current, key, error, failed: true }))
      }
    )
    return () => controller.abort()
  }, [
    key,
    page,
    windowSize,
    sorting,
    columnFilters,
    search,
    groupBy,
    hasLoader,
  ])

  const visibleWindows = React.useRef({ first: 0, last: 0 })
  const fetchWindow = React.useCallback((window: number) => {
    const fetchRows = loadRef.current
    if (!fetchRows) return
    const view = viewRef.current
    const controller = new AbortController()
    const pending = pendingRef.current
    pending.set(window, controller)
    fetchRows(
      {
        offset: window * view.windowSize,
        limit: view.windowSize,
        sorting: view.sorting,
        filters: view.columnFilters,
        search: view.search,
        groupBy: view.groupBy ?? undefined,
      },
      controller.signal
    ).then(
      (next) => {
        if (pending.get(window) === controller) pending.delete(window)
        if (controller.signal.aborted) return
        setRemote((current) => {
          if (current.key !== view.key) return current
          const windows = retainDataTableWindows(
            new Map(current.windows).set(window, next.rows),
            visibleWindows.current.first,
            visibleWindows.current.last,
            viewRef.current.maxCachedWindows
          )
          return {
            ...current,
            windows,
            index: indexWindows(windows, view.windowSize),
            total: next.total,
            aggregates: next.aggregates ?? current.aggregates,
            groups:
              view.groupBy === null
                ? undefined
                : (next.groups ?? current.groups),
          }
        })
      },
      () => {
        if (pending.get(window) === controller) pending.delete(window)
        if (controller.signal.aborted) return
        setFailedWindows((current) => new Set(current).add(window))
      }
    )
  }, [])

  // The windows a range needs. A slow scroll asks at once; a fast one waits
  // for the scroll to settle, so a fling doesn't ask for every window it
  // passes, and drops requests it has left behind.
  const rangeRef = React.useRef<{
    start: number
    at: number
    timer?: ReturnType<typeof setTimeout>
  }>({ start: 0, at: 0 })
  const loadRanges = React.useCallback(
    (ranges: readonly DataTableRowRange[]) => {
      const view = viewRef.current
      if (view.remote.key !== view.key || ranges.length === 0) return
      const size = view.windowSize
      const lookahead = Math.round(size / 4)
      const pending = pendingRef.current
      // The windows of each range. Folded groups can lie between two.
      const spans = ranges.map(({ start, end }) => ({
        first: Math.floor(Math.max(0, start - lookahead) / size),
        last: Math.floor((end - 1 + lookahead) / size),
      }))
      const first = Math.min(...spans.map((span) => span.first))
      const last = Math.max(...spans.map((span) => span.last))
      visibleWindows.current = { first, last }
      if (view.remote.windows.size > view.maxCachedWindows) {
        setRemote((current) => {
          if (current.key !== view.key) return current
          const windows = retainDataTableWindows(
            current.windows,
            first,
            last,
            view.maxCachedWindows
          )
          return windows === current.windows
            ? current
            : {
                ...current,
                windows,
                index: indexWindows(windows, view.windowSize),
              }
        })
      }
      const isPassed = (window: number) =>
        spans.every(
          (span) =>
            getWindowsToCancel([window], span.first, span.last).length > 0
        )
      for (const window of [...pending.keys()].filter(isPassed)) {
        pending.get(window)?.abort()
        pending.delete(window)
      }
      for (const { start, end } of ranges) {
        const windows = getWindowsToLoad({
          start: start - lookahead,
          end: end - 1 + lookahead,
          size,
          total: view.remote.total,
          loaded: new Set(view.remote.windows.keys()),
          pending: new Set(pending.keys()),
          failed: view.failedWindows,
        })
        for (const window of windows) fetchWindow(window)
      }
    },
    [fetchWindow]
  )
  const requestRanges = React.useCallback(
    (ranges: readonly DataTableRowRange[]) => {
      const start = ranges[0]?.start ?? 0
      const range = rangeRef.current
      const now = performance.now()
      const speed = Math.abs(start - range.start) / Math.max(now - range.at, 1)
      range.start = start
      range.at = now
      clearTimeout(range.timer)
      // Rows a second, against a window a second.
      if (speed * 1000 < viewRef.current.windowSize) {
        loadRanges(ranges)
        return
      }
      range.timer = setTimeout(() => loadRanges(ranges), SETTLE_DELAY)
    },
    [loadRanges]
  )
  const requestRange = React.useCallback(
    (start: number, end: number) => requestRanges([{ start, end: end + 1 }]),
    [requestRanges]
  )
  React.useEffect(() => () => clearTimeout(rangeRef.current.timer), [])

  const retryWindow = React.useCallback(
    (window: number) => {
      setFailedWindows((current) => {
        const next = new Set(current)
        next.delete(window)
        return next
      })
      fetchWindow(window)
    },
    [fetchWindow]
  )

  const status: DataTableLoaderStatus =
    remote.key !== key
      ? remote.key === null
        ? "loading"
        : "refreshing"
      : remote.failed
        ? "error"
        : "idle"

  const retry = React.useCallback(() => setAttempt((count) => count + 1), [])
  const state = React.useMemo<DataTableLoaderState | undefined>(
    () =>
      hasLoader
        ? {
            status,
            total: remote.total,
            windowSize,
            rowIndexAt: windowIndex.rowIndexAt,
            positionOf: windowIndex.positionOf,
            requestRange,
            requestRanges,
            isWindowed: remote.isWindowed,
            groups: remote.groups,
            failedWindows,
            retryWindow,
            retry,
            error: remote.error,
            aggregates: remote.aggregates,
            resultKey: remote.key,
          }
        : undefined,
    [
      hasLoader,
      status,
      remote.total,
      windowSize,
      windowIndex,
      requestRange,
      requestRanges,
      remote.isWindowed,
      remote.groups,
      failedWindows,
      retryWindow,
      retry,
      remote.error,
      remote.aggregates,
      remote.key,
    ]
  )

  // Puts an edited row in place while its request is still the current one.
  const latestRef = React.useRef({ windowSize, windowIndex, remote })
  React.useLayoutEffect(() => {
    latestRef.current = { windowSize, windowIndex, remote }
  })
  const createRowReplacer = React.useCallback(
    (rowIndex: number, row: TData) => {
      const { windowSize, windowIndex, remote } = latestRef.current
      const { request } = remote
      const position = windowIndex.positionOf(rowIndex)
      let expectedRow = row
      return (next: TData) => {
        const expected = expectedRow
        expectedRow = next
        setRemote((previous) => {
          if (!request || request.aborted || previous.request !== request)
            return previous
          const windows = replaceDataTableWindowRow(
            previous.windows,
            position,
            windowSize,
            next,
            expected
          )
          return windows === previous.windows
            ? previous
            : {
                ...previous,
                windows,
                index: replaceIndexedRow(previous.index, position, next),
              }
        })
      }
    },
    []
  )

  return {
    /** For the table's meta; none without a loader. */
    state,
    rows: windowIndex.rows,
    positionOf: windowIndex.positionOf,
    total: remote.total,
    createRowReplacer,
  }
}
