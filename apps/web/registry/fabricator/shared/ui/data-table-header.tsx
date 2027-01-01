"use client"

// The Data Table's header: what sorts, filters, moves and resizes a column,
// with the menu of each one.
import * as React from "react"
import {
  FlexRender,
  type Header,
  type RowData,
  Subscribe,
} from "@tanstack/react-table"

import { type DataTableFeatures } from "@/registry/bases/__base__/hooks/use-data-table"
import {
  canMoveColumn,
  getColumnPath,
} from "@/registry/bases/__base__/hooks/use-data-table-commands"
import { canDropBetween } from "@/registry/bases/__base__/lib/data-table-column-model"
import {
  type DataTableColumnMeta,
  isOptionsColumn,
} from "@/registry/bases/__base__/lib/data-table-features"
import {
  getColumnDropSlot,
  getEdgeScrollSpeed,
} from "@/registry/bases/__base__/lib/data-table-model"
import {
  BoardDragProvider,
  type BoardPointer,
  useBoardDragItem,
} from "@/registry/bases/__base__/lib/sortable"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  DataTableColumnIcon,
  getColumnLabel,
  hasOwnHeader,
} from "@/registry/bases/__base__/ui/data-table-cells"
import {
  DataTablePanelCommand,
  getDataTableCommandIcon,
} from "@/registry/bases/__base__/ui/data-table-commands"
import {
  type DataTableColumn,
  DataTableColumnContext,
  type DataTableTable,
  DataTableTableScope,
  getLabels,
  getPinColumn,
  getPinEdge,
  toggleData,
  useDataTableColumn,
  useDataTableContext,
  useDataTablePart,
} from "@/registry/bases/__base__/ui/data-table-context"
import { DataTableColumnFilter } from "@/registry/bases/__base__/ui/data-table-filters"
import { DataTableSettings } from "@/registry/bases/__base__/ui/data-table-settings"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import { Separator } from "@/registry/bases/__base__/ui/separator"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// MARK: The menu

/** Sort, filter, pin and hide for one column, in a popover from its header. */
function DataTableColumnMenu<TData extends RowData>({
  column,
  table: ownTable,
  children,
}: {
  column: DataTableColumn<TData>
  table?: DataTableTable<TData>
  /** Replaces what the menu holds, with our parts or yours. */
  children?: React.ReactNode
}) {
  const table = useDataTablePart("DataTableColumnMenu", ownTable)
  const label = getLabels(table).columnOptions(getColumnLabel(column))
  const isEmpty =
    !children &&
    !table.canRunCommand("filter", { column }) &&
    table.getCommands("column-menu", { column }).length === 0
  if (isEmpty) return null

  return (
    <Popover>
      <PopoverTrigger
        render={<Button variant="ghost" size="icon-xs" />}
        aria-label={label}
        data-slot="data-table-column-trigger"
        data-sortable-ignore=""
        data-filtered={column.getIsFiltered() ? "" : undefined}
        className="cn-data-table-column-trigger"
      >
        <IconPlaceholder
          lucide="ListFilterIcon"
          tabler="IconFilter"
          hugeicons="FilterHorizontalIcon"
          phosphor="FunnelSimpleIcon"
          remixicon="RiFilter3Line"
        />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={label}
        className="cn-data-table-panel"
      >
        <DataTableTableScope table={table}>
          <DataTableColumnContext value={column}>
            {children ?? (
              <>
                <DataTableColumnMenuTitle />
                <DataTableColumnMenuSort />
                <DataTableColumnMenuFilter />
                <DataTableColumnMenuActions />
              </>
            )}
          </DataTableColumnContext>
        </DataTableTableScope>
      </PopoverContent>
    </Popover>
  )
}

/** The column's type and name. */
function DataTableColumnMenuTitle() {
  const column = useDataTableColumn()
  return (
    <div className="cn-data-table-panel-header flex items-center">
      <DataTableColumnIcon meta={column.columnDef.meta} />
      <span className="truncate">{getColumnLabel(column)}</span>
    </div>
  )
}

/** The commands of the column's menu in the group `sort`, side by side. */
function DataTableColumnMenuSort() {
  const table = useDataTableContext()
  const column = useDataTableColumn()
  const details = { column, source: "menu", surface: "column-menu" } as const
  const views = table
    .getCommands("column-menu", details)
    .filter(({ group }) => group === "sort")
  if (views.length === 0) return null
  return (
    <div className="cn-data-table-panel-sort grid grid-cols-2">
      {views.map((view) => (
        <Button
          key={view.id}
          variant={view.isActive ? "secondary" : "outline"}
          size="sm"
          aria-pressed={view.isActive}
          disabled={!view.canRun}
          onClick={() => table.runCommand(view.id, details)}
        >
          {view.icon ?? getDataTableCommandIcon(view.id)}
          {view.label}
        </Button>
      ))}
    </div>
  )
}

/** The column's filter, while the `filter` command is on for it. */
function DataTableColumnMenuFilter() {
  const table = useDataTableContext()
  const column = useDataTableColumn()
  if (!table.canRunCommand("filter", { column })) return null
  return (
    <>
      <Separator />
      <DataTableColumnFilter />
    </>
  )
}

/** Every other command of the column's menu: move, pin, hide and yours. */
function DataTableColumnMenuActions() {
  const table = useDataTableContext()
  const column = useDataTableColumn()
  // Left and right follow the table's direction, read once as the menu opens.
  const ref = React.useRef<HTMLDivElement>(null)
  const [direction, setDirection] = React.useState<"ltr" | "rtl">("ltr")
  React.useLayoutEffect(() => {
    if (ref.current && getComputedStyle(ref.current).direction === "rtl")
      setDirection("rtl")
  }, [])
  const details = {
    column,
    direction,
    source: "menu",
    surface: "column-menu",
  } as const
  const views = table
    .getCommands("column-menu", details)
    .filter(({ group }) => group !== "sort")
  if (views.length === 0) return null
  return (
    <>
      <Separator />
      <div ref={ref} className="cn-data-table-panel-actions grid grid-cols-2">
        {views.map((view) => (
          <DataTablePanelCommand
            key={view.id}
            view={view}
            isOn={view.id === "pin" && column.getIsPinned() !== false}
            onRun={(id) => table.runCommand(id, details)}
          />
        ))}
      </div>
    </>
  )
}

// MARK: A head

function DataTableSortIcon({
  meta,
  direction,
}: {
  meta?: DataTableColumnMeta
  direction: false | "asc" | "desc"
}) {
  const isBare = meta?.icon === null
  if (isBare && !direction) return null
  return (
    <span
      aria-hidden
      data-slot="data-table-sort-icon"
      data-direction={direction || undefined}
      data-bare={isBare ? "" : undefined}
      className="cn-data-table-sort-icon grid shrink-0 place-items-center"
    >
      {!isBare && (
        <span className="cn-data-table-sort-type col-start-1 row-start-1 grid place-items-center">
          <DataTableColumnIcon meta={meta} />
        </span>
      )}
      <span className="cn-data-table-sort-arrow col-start-1 row-start-1 grid place-items-center">
        <IconPlaceholder
          lucide="ArrowUpIcon"
          tabler="IconArrowUp"
          hugeicons="ArrowUp01Icon"
          phosphor="ArrowUpIcon"
          remixicon="RiArrowUpLine"
        />
      </span>
    </span>
  )
}

/** Says the new order once a sort settles; headers only carry `aria-sort`. */
function DataTableSortStatus<TData extends RowData>({
  table,
}: {
  table: DataTableTable<TData>
}) {
  const sorting = table.state.sorting
  const labels = getLabels(table)
  const announcement = React.useMemo(() => {
    if (sorting.length === 0) return labels.notSorted
    return labels.sortedBy(
      sorting.map(({ id, desc }) => {
        const column = table.getColumn(id)
        return {
          name: column ? getColumnLabel(column) : id,
          isDescending: desc,
        }
      })
    )
  }, [labels, sorting, table])
  return (
    <span role="status" className="sr-only">
      {announcement}
    </span>
  )
}

/** Presses of a head: its next order, or the one an app left on. */
function toggleSort<TData extends RowData>(
  table: DataTableTable<TData>,
  column: DataTableColumn<TData>,
  isMulti: boolean
) {
  const run = (direction: "asc" | "desc") =>
    table.runCommand(SORT_COMMANDS[direction], {
      column,
      isMulti,
      source: "pointer",
    })
  const next = column.getNextSortingOrder()
  if (next && run(next)) return
  // Running the order it has takes it off.
  const sorted = column.getIsSorted()
  run(sorted || (next === "asc" ? "desc" : "asc"))
}

const SORT_COMMANDS = {
  asc: "sort-ascending",
  desc: "sort-descending",
} as const

/** A header's sort button, type icon and options. Select and actions columns draw their own. */
function DataTableColumnHeader<TData extends RowData>({
  header,
  table: ownTable,
  renderMenu,
  renderSettings,
}: {
  header: Header<DataTableFeatures, TData, unknown>
  table?: DataTableTable<TData>
  /** What the column's menu holds, in place of ours. */
  renderMenu?: (column: DataTableColumn<TData>) => React.ReactNode
  /** What the settings hold, in place of ours. */
  renderSettings?: () => React.ReactNode
}) {
  const table = useDataTablePart("DataTableColumnHeader", ownTable)
  const labels = getLabels(table)
  const column = header.column
  const meta = column.columnDef.meta
  if (meta?.kind) {
    return (
      <div
        data-slot="data-table-head-content"
        className="cn-data-table-head-content flex min-w-0 items-center"
      >
        {meta.kind !== "actions" ? (
          <FlexRender header={header} />
        ) : table.options.meta?.settings !== false ? (
          <DataTableSettings table={table}>
            {renderSettings?.()}
          </DataTableSettings>
        ) : hasOwnHeader(column) ? (
          <FlexRender header={header} />
        ) : (
          <span className="sr-only">
            {isOptionsColumn(column) ? labels.options : getColumnLabel(column)}
          </span>
        )}
      </div>
    )
  }

  const label = hasOwnHeader(column) ? (
    <FlexRender header={header} />
  ) : (
    <span className="truncate">{getColumnLabel(column)}</span>
  )
  const sorted = column.getIsSorted()
  const canSort =
    table.canRunCommand("sort-ascending", { column }) ||
    table.canRunCommand("sort-descending", { column })
  const sortIndex = column.getSortIndex()
  const multiSort = table.state.sorting.length > 1

  return (
    <div
      data-slot="data-table-head-content"
      className="cn-data-table-head-content flex min-w-0 items-center"
    >
      {canSort ? (
        <button
          type="button"
          data-slot="data-table-sort"
          data-sorted={sorted || undefined}
          onClick={(event) => toggleSort(table, column, event.shiftKey)}
          className="cn-data-table-sort flex min-w-0 items-center outline-none"
        >
          <DataTableSortIcon meta={meta} direction={sorted} />
          {label}
          {/* Says the header sorts; aria-sort only marks the sorted one. */}
          <span className="sr-only">{`, ${labels.sortable}`}</span>
          {multiSort && sortIndex >= 0 && (
            <span className="cn-data-table-sort-index">{sortIndex + 1}</span>
          )}
        </button>
      ) : (
        <span className="cn-data-table-sort flex min-w-0 items-center">
          <DataTableSortIcon meta={meta} direction={false} />
          {label}
        </span>
      )}
      <DataTableColumnMenu column={column} table={table}>
        {renderMenu?.(column)}
      </DataTableColumnMenu>
    </div>
  )
}

/** Where a head is: its column in a wide table, its row in a tall header. */
type DataTableHeadPlace = Pick<
  React.ComponentProps<"th">,
  "aria-colindex" | "style"
>

/**
 * The name over a group of columns, across all of them. It stays in view
 * while they scroll sideways.
 */
function DataTableHeadGroup<TData extends RowData>({
  header,
  columns,
  place,
}: {
  header: Header<DataTableFeatures, TData, unknown>
  /** The columns under it, in order. */
  columns: readonly DataTableColumn<TData>[]
  place?: DataTableHeadPlace
}) {
  const { column } = header
  const first = columns[0]
  const last = columns.at(-1)
  // Pinned, it holds to the edge with the column of it nearest to that.
  const side = first?.getIsPinned() || undefined
  const anchor = side === "end" ? last : first
  const edge = side === "end" ? first : last
  return (
    <th
      scope="colgroup"
      colSpan={columns.length}
      data-slot="data-table-head-group"
      data-pinned={side}
      data-pin-column={anchor && getPinColumn(anchor)}
      data-pin-edge={edge && getPinEdge(edge)}
      {...place}
      className="cn-data-table-head-group"
    >
      <div className="cn-data-table-head-group-content flex items-center">
        <span
          data-slot="data-table-head-group-label"
          className="cn-data-table-head-group-label min-w-0 truncate"
        >
          {hasOwnHeader(column) ? (
            <FlexRender header={header} />
          ) : (
            getColumnLabel(column)
          )}
        </span>
      </div>
    </th>
  )
}

/**
 * A column's head: sticky, sorting from its label, and the handle that
 * drags the column to a new place (a column of checkboxes or settings
 * stays where it is).
 */
function DataTableHead<TData extends RowData>({
  header,
  table,
  rowSpan,
  place,
  ...renderers
}: {
  header: Header<DataTableFeatures, TData, unknown>
  table: DataTableTable<TData>
  /** As tall as the header, outside the groups of its other columns. */
  rowSpan?: number
  place?: DataTableHeadPlace
} & Pick<
  React.ComponentProps<typeof DataTableColumnHeader<TData>>,
  "renderMenu" | "renderSettings"
>) {
  const column = header.column
  const movable =
    canMoveColumn(column) && table.canRunCommand("reorder", { column })
  const { ref, isDragging } = useBoardDragItem(column.id, !movable)
  const sorted = column.getIsSorted()
  return (
    <th
      ref={ref}
      scope="col"
      data-slot="data-table-head"
      data-column-id={column.id}
      data-movable={movable ? "" : undefined}
      data-dragging={isDragging ? "" : undefined}
      data-pinned={column.getIsPinned() || undefined}
      data-kind={column.columnDef.meta?.kind}
      aria-sort={
        sorted === "asc"
          ? "ascending"
          : sorted === "desc"
            ? "descending"
            : undefined
      }
      data-pin-column={getPinColumn(column)}
      data-pin-edge={getPinEdge(column)}
      rowSpan={rowSpan}
      data-tall={rowSpan ? "" : undefined}
      {...place}
      className="cn-data-table-head"
    >
      <DataTableColumnHeader header={header} table={table} {...renderers} />
      <DataTableResizeHandle header={header} table={table} />
    </th>
  )
}

// MARK: Dragging a column

const HEAD = 'th[data-slot="data-table-head"]'
const HEAD_SELECTOR = `${HEAD}[data-movable]`

/** The column dragged by its head, and its pinned side. */
type DataTableColumnDragState = {
  id: string
  side: "start" | "end" | false
}

/**
 * Dragging columns by their heads. The head stays put and a copy of it
 * follows the pointer along the header; the column dims, and a line shows
 * the gap it lands in. Unpinned columns scroll into reach near the edges.
 * Columns move inside their pinned side and never split a group; the keyboard
 * moves them from the column's options.
 */
function DataTableColumnDrag<TData extends RowData>({
  table,
  viewportRef,
  onDragChange,
  children,
}: {
  table: DataTableTable<TData>
  viewportRef: React.RefObject<HTMLDivElement | null>
  /** The column being dragged, which has to stay drawn. */
  onDragChange: (id: string | null) => void
  children: React.ReactNode
}) {
  const [drag, setDrag] = React.useState<DataTableColumnDragState | null>(null)
  const pointer = React.useRef<BoardPointer | null>(null)
  const slot = React.useRef<{ targetId: string; edge: number } | null>(null)
  const dragged = React.useRef<string | null>(null)
  const markerRef = React.useRef<HTMLDivElement>(null)
  const shadeRef = React.useRef<HTMLDivElement>(null)
  const startWidth = table.getStartTotalSize()
  const endWidth = table.getEndTotalSize()
  const latestTable = React.useRef(table)
  React.useLayoutEffect(() => {
    latestTable.current = table
  })

  // One frame loop while dragging: scroll near the edges, find the gap,
  // and place the line and the dim straight on the DOM, so nothing redraws.
  React.useEffect(() => {
    const viewport = viewportRef.current
    // The content frame, which the line and the dim are placed in.
    const root = viewport?.parentElement
    const marker = markerRef.current
    const shade = shadeRef.current
    if (!drag || !viewport || !root || !marker || !shade) return
    const rtl = getComputedStyle(viewport).direction === "rtl"
    const side = drag.side || ""
    const paths = new Map(
      latestTable.current
        .getAllLeafColumns()
        .map((column) => [column.id, getColumnPath(column)])
    )
    let frame = 0
    let held = 0
    let placed = ""
    const step = () => {
      frame = requestAnimationFrame(step)
      const point = pointer.current
      if (!point) return
      const view = viewport.getBoundingClientRect()
      // The part of the viewport the dragged column's side shows.
      const from = side === "end" ? view.right - endWidth : view.left
      const to = side === "start" ? view.left + startWidth : view.right
      const lower = side ? from : view.left + (rtl ? endWidth : startWidth)
      const upper = side ? to : view.right - (rtl ? startWidth : endWidth)
      if (!side) {
        const speed = getEdgeScrollSpeed(point.x, lower, upper)
        // Eases in, so brushing an edge on the way past doesn't throw it.
        held = speed ? Math.min(1, held + 0.05) : 0
        if (speed) viewport.scrollLeft += speed * held
      }
      const box = root.getBoundingClientRect()
      const axis = (x: number) => (rtl ? -x : x)
      const heads = [
        ...viewport.querySelectorAll<HTMLElement>(HEAD_SELECTOR),
      ].filter((head) => (head.dataset.pinned ?? "") === side)
      const rects = heads.map((head) => ({
        id: head.dataset.columnId ?? "",
        rect: head.getBoundingClientRect(),
      }))
      // A group with no other column in it moves along.
      const own = (paths.get(drag.id) ?? []).filter((group) =>
        rects.some(({ id }) => id !== drag.id && paths.get(id)?.includes(group))
      )
      const next = getColumnDropSlot({
        boxes: rects.map(({ id, rect }) => ({
          id,
          start: axis(rtl ? rect.right : rect.left),
          end: axis(rtl ? rect.left : rect.right),
        })),
        sourceId: drag.id,
        position: axis(point.x),
        canDrop: (before, after) =>
          canDropBetween(
            own,
            before === undefined ? undefined : paths.get(before),
            after === undefined ? undefined : paths.get(after)
          ),
      })
      slot.current = next
      const clamp = (x: number) => Math.min(Math.max(x, lower), upper)
      const edge = next ? clamp(axis(next.edge)) - box.left : null
      const source = rects.find(({ id }) => id === drag.id)?.rect
      const left = source ? clamp(source.left) - box.left : 0
      const width = source ? clamp(source.right) - clamp(source.left) : 0
      const key = `${edge}:${left}:${width}`
      if (key === placed) return
      placed = key
      marker.hidden = edge === null
      if (edge !== null) marker.style.transform = `translateX(${edge}px)`
      shade.style.transform = `translateX(${left}px)`
      shade.style.width = `${width}px`
    }
    frame = requestAnimationFrame(step)
    toggleData(root, "columnDragging", true)
    return () => {
      cancelAnimationFrame(frame)
      toggleData(root, "columnDragging", false)
    }
  }, [drag, viewportRef, startWidth, endWidth])

  return (
    <BoardDragProvider
      axis="x"
      renderOverlay={(id) => {
        const column = table.getColumn(id)
        if (!column) return null
        return (
          <div
            data-slot="data-table-drag-overlay"
            className="cn-data-table-drag-overlay flex size-full items-center"
          >
            <span className="cn-data-table-sort-icon grid shrink-0 place-items-center">
              <DataTableColumnIcon meta={column.columnDef.meta} />
            </span>
            <span className="truncate">{getColumnLabel(column)}</span>
          </div>
        )
      }}
      onStart={(id, point) => {
        const column = table.getColumn(id)
        if (!column) return
        pointer.current = point
        slot.current = null
        dragged.current = id
        setDrag({ id, side: column.getIsPinned() })
        onDragChange(id)
      }}
      onMove={(point) => {
        pointer.current = point
      }}
      onEnd={(point) => {
        const target = slot.current
        const id = dragged.current
        pointer.current = null
        slot.current = null
        dragged.current = null
        setDrag(null)
        onDragChange(null)
        const column = id ? table.getColumn(id) : undefined
        if (point && target && column)
          table.runCommand("reorder", {
            column,
            targetId: target.targetId,
            source: "pointer",
          })
      }}
      onLand={() => Promise.resolve()}
    >
      {children}
      {drag && (
        <>
          <div
            ref={shadeRef}
            aria-hidden
            data-slot="data-table-drag-shade"
            className="cn-data-table-drag-shade pointer-events-none absolute inset-y-0 left-0 z-20"
          />
          <div
            ref={markerRef}
            aria-hidden
            hidden
            data-slot="data-table-drop-marker"
            className="cn-data-table-drop-marker pointer-events-none absolute inset-y-0 left-0 z-30"
          />
        </>
      )}
    </BoardDragProvider>
  )
}

// MARK: Resizing

const RESIZE_STEP = 16

/**
 * While a column resizes from its edge, the page keeps the resize cursor
 * (nothing under the pointer changes it, nothing selects) and a line follows
 * the edge down the table. Pointer only: the keyboard resizes in steps.
 */
function useResizeGuide() {
  const [guide, setGuide] = React.useState<number | null>(null)
  const stopRef = React.useRef<(() => void) | null>(null)
  React.useEffect(() => () => stopRef.current?.(), [])

  const onPointerDownCapture = (event: React.PointerEvent<HTMLElement>) => {
    const handle = event.target
    if (
      !(handle instanceof HTMLElement) ||
      handle.dataset.slot !== "data-table-resize"
    ) {
      return
    }
    const root = event.currentTarget
    const page = document.documentElement.style
    const saved = { cursor: page.cursor, userSelect: page.userSelect }
    page.cursor = "col-resize"
    page.userSelect = "none"
    let frame = 0
    const measure = () => {
      frame = 0
      // The middle of the handle, where its line is, in either direction.
      const edge = handle.getBoundingClientRect()
      const box = root.getBoundingClientRect()
      const x = (edge.left + edge.right) / 2 - box.left
      setGuide(Math.min(Math.max(x, 0), box.width))
    }
    const move = () => {
      frame ||= requestAnimationFrame(measure)
    }
    const stop = () => {
      cancelAnimationFrame(frame)
      page.cursor = saved.cursor
      page.userSelect = saved.userSelect
      setGuide(null)
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", stop)
      window.removeEventListener("pointercancel", stop)
      stopRef.current = null
    }
    stopRef.current?.()
    stopRef.current = stop
    measure()
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", stop)
    window.addEventListener("pointercancel", stop)
  }

  return { guide, onPointerDownCapture }
}

/** The width a column's head, footer and drawn rows need to show in full. */
function measureColumnContent(head: HTMLElement) {
  const table = head.closest("table")
  const viewport = table?.parentElement
  if (!table || !viewport) return 0
  // The browser sizes the columns to their contents for one read, then the
  // set widths come back before anything paints.
  const { scrollLeft } = viewport
  const { tableLayout, width, minWidth } = table.style
  const cols = [...table.querySelectorAll("col")]
  const colWidths = cols.map((col) => col.style.width)
  table.style.tableLayout = "auto"
  table.style.width = "max-content"
  table.style.minWidth = "0"
  for (const col of cols) col.style.width = "auto"
  const content = Math.ceil(head.getBoundingClientRect().width)
  table.style.tableLayout = tableLayout
  table.style.width = width
  table.style.minWidth = minWidth
  cols.forEach((col, index) => (col.style.width = colWidths[index] ?? ""))
  viewport.scrollLeft = scrollLeft
  return content
}

/** The most of the table's width a column takes when it fits its contents. */
const FIT_LIMIT = 0.75

function DataTableResizeHandle<TData extends RowData>({
  header,
  table,
}: {
  header: Header<DataTableFeatures, TData, unknown>
  table: DataTableTable<TData>
}) {
  const column = header.column
  // The width on screen, which is the column's size plus its share of the
  // room left over. Read when the handle takes focus.
  const [shownWidth, setShownWidth] = React.useState<number>()
  if (!column.getCanResize()) return null
  const labels = getLabels(table)
  const handler = header.getResizeHandler()
  const minSize = column.columnDef.minSize ?? 40

  const getHead = (handle: HTMLElement) =>
    handle.closest<HTMLElement>('[data-slot="data-table-head"]')

  // The columns before this one keep the width they show, so its edge stays
  // under the pointer; the ones after it take up the difference.
  const setWidth = (head: HTMLElement, width: number) => {
    const held: Record<string, number> = {}
    const heads = new Map(
      [...(head.closest("thead")?.querySelectorAll<HTMLElement>(HEAD) ?? [])]
        // In a header of groups, heads aren't all in one row.
        .map((other) => [other.dataset.columnId, other])
    )
    for (const other of [
      ...table.getStartVisibleLeafColumns(),
      ...table.getCenterVisibleLeafColumns(),
      ...table.getEndVisibleLeafColumns(),
    ]) {
      if (other.id === column.id) break
      // One out of view has the width it was given: there is no room to share.
      const shown = heads.get(other.id)
      if (!shown || other.columnDef.meta?.kind) continue
      held[other.id] = shown.getBoundingClientRect().width
    }
    table.setColumnSizing((sizes) => ({
      ...held,
      ...sizes,
      [column.id]: Math.max(minSize, width),
    }))
  }

  // The resize starts with the first move, from the width on screen: a
  // press alone sets nothing, so a double-click only fits the column.
  const startResize = (event: React.MouseEvent | React.TouchEvent) => {
    const head = getHead(event.currentTarget as HTMLElement)
    if (!head) return
    const page = head.ownerDocument
    const waiting = new AbortController()
    const { signal } = waiting
    const stop = () => waiting.abort()
    const start = (moved: MouseEvent | TouchEvent) => {
      if (
        "clientX" in event &&
        "clientX" in moved &&
        moved.clientX === event.clientX
      ) {
        return
      }
      stop()
      const width = head.getBoundingClientRect().width
      setWidth(head, width)
      handler(event)
      table.setColumnResizing((resizing) => ({
        ...resizing,
        startSize: width,
        columnSizingStart: [[column.id, width]],
      }))
    }
    if ("touches" in event) {
      page.addEventListener("touchmove", start, { signal })
      page.addEventListener("touchend", stop, { signal })
      page.addEventListener("touchcancel", stop, { signal })
    } else {
      page.addEventListener("mousemove", start, { signal })
      page.addEventListener("mouseup", stop, { signal })
    }
  }

  const fitContent = (handle: HTMLElement) => {
    const head = getHead(handle)
    const viewport = head?.closest("table")?.parentElement
    if (!head || !viewport) return
    const limit = Math.floor(viewport.clientWidth * FIT_LIMIT)
    setWidth(head, Math.min(measureColumnContent(head), limit))
  }

  // The handle follows its column's width on its own, so a drag redraws it
  // and not every head.
  return (
    <Subscribe
      source={table.store}
      selector={(state) => ({
        size: state.columnSizing[column.id],
        resizing: state.columnResizing.isResizingColumn === column.id,
      })}
    >
      {({ size }) => (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={labels.resize(getColumnLabel(column))}
          aria-valuenow={Math.round(
            size === undefined
              ? (shownWidth ?? column.getSize())
              : column.getSize()
          )}
          aria-valuemin={minSize}
          tabIndex={0}
          data-slot="data-table-resize"
          data-sortable-ignore=""
          data-resizing={column.getIsResizing() ? "" : undefined}
          onFocus={(event) =>
            setShownWidth(
              getHead(event.currentTarget)?.getBoundingClientRect().width
            )
          }
          onMouseDown={startResize}
          onTouchStart={startResize}
          onDoubleClick={(event) => fitContent(event.currentTarget)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault()
              fitContent(event.currentTarget)
              return
            }
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
              return
            }
            event.preventDefault()
            const head = getHead(event.currentTarget)
            if (!head) return
            const step = event.shiftKey ? RESIZE_STEP * 3 : RESIZE_STEP
            const width = head.getBoundingClientRect().width
            setWidth(
              head,
              event.key === "ArrowLeft" ? width - step : width + step
            )
          }}
          className="cn-data-table-resize absolute inset-y-0 end-0 z-10 touch-none outline-none select-none"
        />
      )}
    </Subscribe>
  )
}

export {
  DataTableColumnDrag,
  DataTableColumnHeader,
  DataTableColumnMenu,
  DataTableColumnMenuActions,
  DataTableColumnMenuFilter,
  DataTableColumnMenuSort,
  DataTableColumnMenuTitle,
  DataTableHead,
  DataTableHeadGroup,
  DataTableSortStatus,
  useResizeGuide,
}
