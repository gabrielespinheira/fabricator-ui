"use client"

// A column: a quiet track under a header that says where work stands. The body
// scrolls on its own, draws only the cards in view once there are many, and
// answers for its own loading, error and empty states. The header and the empty
// state are parts an app can redraw.
import * as React from "react"
import {
  defaultRangeExtractor,
  measureElement as measureVirtualElement,
  useVirtualizer,
} from "@tanstack/react-virtual"
import { cn } from "cn"

import {
  type KanbanController,
  useKanbanPart,
} from "@/registry/bases/__base__/hooks/use-kanban"
import {
  createKanbanSizes,
  getKanbanCardShift,
  getKanbanLimitState,
  type KanbanColumn as KanbanColumnDefinition,
} from "@/registry/bases/__base__/lib/kanban-model"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { getPaletteVariables } from "@/registry/bases/__base__/lib/palette-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ControlMenu,
  type ControlMenuItem,
} from "@/registry/bases/__base__/ui/control-menu"
import { Input } from "@/registry/bases/__base__/ui/input"
import { getKanbanCommandGroups } from "@/registry/bases/__base__/ui/kanban-actions"
import { KanbanComposer } from "@/registry/bases/__base__/ui/kanban-composer"
import type { KanbanDragState } from "@/registry/bases/__base__/ui/kanban-drag"
import { PropertyMark } from "@/registry/bases/__base__/ui/property-icons"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

import {
  KanbanCard,
  type KanbanCardProps,
  type KanbanCardRenderers,
} from "./kanban-card"

const VIRTUAL_FROM = 30
const ESTIMATED_HEIGHT = 112

type KanbanColumnProps<Item> = React.ComponentProps<"section"> &
  KanbanCardRenderers<Item> &
  Pick<KanbanCardProps<Item>, "onMenu"> & {
    /** The board around it, by default. */
    board?: KanbanController<Item>
    column: KanbanColumnDefinition
    items: readonly Item[]
    laneId?: string | null
    drag?: KanbanDragState | null
    /** The card Tab reaches. */
    tabStopId?: string | null
    composing?: "start" | "end" | null
    onComposingChange?: (end: "start" | "end" | null) => void
    /** Opens the app's own way to add a card, instead of the composer. */
    onAddCard?: (columnId: string, laneId: string | null) => void
    /** The app's items in the column's menu. */
    getColumnActions?: (
      column: KanbanColumnDefinition
    ) => readonly ControlMenuItem[]
    /** "New card", under the cards and on the header's add button. */
    addLabel?: string
    /** An add button in the header too, which adds at the top. */
    hasHeaderAdd?: boolean
    /** Loads the next page on reaching the end, or behind a button. */
    paging?: "scroll" | "button"
    /**
     * Your own header: `KanbanColumnHeader` with children, or a line of yours
     * with `KanbanColumnTitle`, `KanbanColumnCount` and
     * `KanbanColumnActions` where they belong.
     */
    renderColumnHeader?: (column: KanbanColumnState<Item>) => React.ReactNode
    /** What a column without cards shows, over its add button. */
    renderEmptyColumn?: (column: KanbanColumnState<Item>) => React.ReactNode
  }

// MARK: The column around a part

type KanbanColumnState<Item> = {
  board: KanbanController<Item>
  column: KanbanColumnDefinition
  laneId: string | null
  /** The cards shown. */
  items: readonly Item[]
  /** Every card it holds, on the board or not. */
  count: number
  /** Whether a search or a filter leaves some out. */
  isFiltered: boolean
  /** Until the first page lands, the column can't know how many it holds. */
  isCounting: boolean
  /** Whether there are more cards than `count` says. */
  isPartial: boolean
  /** Why a card held over it can't land, or where it would. */
  hint: string | null
  isBlocked: boolean
  /** What its title is known by. */
  headingId: string
  /** Which of its fields is open in the header. */
  editing: { field: "name" | "limit"; isFromMenu: boolean } | null
  setEditing: (editing: KanbanColumnState<Item>["editing"]) => void
  addLabel: string
  /** Starts a card here; none when the column takes none. */
  add?: (end: "start" | "end") => void
  /** Whether the header has an add button, as `hasHeaderAdd` asks. */
  hasHeaderAdd: boolean
  isLoading: boolean
  /** The app's items in its menu. */
  actions: readonly ControlMenuItem[]
}

// A context can't know the cards of the board in it: each reader names its own.
const KanbanColumnContext = React.createContext<unknown>(null)

/** The column around a part of it, or around a component of yours. */
function useKanbanColumn<Item = unknown>(): KanbanColumnState<Item> {
  const column = React.use(KanbanColumnContext)
  if (!column) throw new Error("A column's part must be inside <KanbanColumn>.")
  // Only `KanbanColumn` writes it, with a column.
  return column as KanbanColumnState<Item>
}

function KanbanColumn<Item>({
  board: ownBoard,
  column,
  items,
  laneId = null,
  drag,
  tabStopId,
  composing,
  onComposingChange,
  onAddCard,
  getColumnActions,
  addLabel: ownAddLabel,
  hasHeaderAdd = false,
  paging = "scroll",
  renderColumnHeader,
  renderEmptyColumn,
  onMenu,
  onOpenCard,
  getHref,
  getCover,
  renderCard,
  renderCardParts,
  openId,
  children,
  className,
  style,
  ...props
}: KanbanColumnProps<Item>) {
  const board = useKanbanPart("KanbanColumn", ownBoard)
  const { labels } = board
  const addLabel = ownAddLabel ?? labels.newCard
  const heading = React.useId()
  const [editing, setEditing] =
    React.useState<KanbanColumnState<Item>["editing"]>(null)
  const collapsed = board.view.collapsedColumns?.includes(column.id)
  const count =
    laneId === null && !board.lanes?.length
      ? (board.totals.get(column.id) ?? items.length)
      : items.length
  const page = board.pages?.get(column.id)
  const isLoading =
    page?.isLoading ||
    (board.isPaged && !page && board.columns.some(({ id }) => id === column.id))
  const target =
    drag?.target?.columnId === column.id && drag.target.laneId === laneId
      ? drag.target
      : null
  const isSource = drag?.columnId === column.id && drag.laneId === laneId
  const dragged = drag ? board.byId.get(drag.id) : undefined
  // A sorted board opens no slot, unless the app lets its cards be reordered.
  const isSorted =
    !!board.view.sort?.length &&
    !(
      target &&
      drag &&
      dragged !== undefined &&
      board.canRunCommand("move", {
        item: dragged,
        column: board.groups.find((entry) => entry.column.id === drag.columnId)
          ?.column,
        laneId: drag.laneId,
        index: drag.index,
        source: "drag",
      })
    )
  const { isFiltered } = board
  // Until the first page lands, the column can't know how many it holds.
  const isCounting =
    !!isLoading && items.length === 0 && page?.total === undefined
  // Where a new card is written: the app's own way, or the composer.
  const startAdding = (end: "start" | "end") =>
    onAddCard
      ? () => onAddCard(column.id, laneId)
      : board.canCreate && onComposingChange
        ? () => onComposingChange(end)
        : undefined
  const getAdding = (end: "start" | "end") => ({
    column,
    laneId,
    end,
    startAdding: startAdding(end),
  })
  const adding = board.getCommand("add-card", getAdding("end"))
  const isAddable = adding?.canRun ?? false
  const canAdd = isAddable && !isLoading
  const add = (end: "start" | "end") => {
    board.runCommand("add-card", { ...getAdding(end), source: "button" })
  }
  const collapse = { column, value: false, source: "button" as const }
  const shared = {
    "data-slot": "kanban-column",
    "data-kanban-column": column.id,
    "data-kanban-lane": laneId ?? undefined,
    // Gray is the track's own colour, so it has nothing to tint.
    "data-tinted":
      (board.view.colorColumns && !!column.color && column.color !== "gray") ||
      undefined,
    "data-drop-target": (target && !target.blocked) || undefined,
    "data-blocked": !!target?.blocked || undefined,
    style: {
      ...style,
      ...getPaletteVariables(column.color ?? "gray"),
    },
  }

  const state: KanbanColumnState<Item> = {
    board,
    column,
    laneId,
    items,
    count,
    isFiltered,
    isCounting,
    isPartial:
      page !== undefined &&
      page.total === undefined &&
      page.nextCursor !== null,
    hint:
      target?.blocked ??
      (target && isSorted
        ? labels.sortedBy(
            board.properties.find(
              ({ id }) => id === board.view.sort?.[0]?.propertyId
            )?.name
          )
        : null),
    isBlocked: !!target?.blocked,
    headingId: heading,
    editing,
    setEditing,
    addLabel,
    add: isAddable ? add : undefined,
    hasHeaderAdd,
    isLoading: !!isLoading,
    actions: getColumnActions?.(column) ?? [],
  }

  if (collapsed)
    return (
      <section
        {...props}
        {...shared}
        aria-labelledby={heading}
        data-collapsed=""
        className={cn("cn-kanban-column flex shrink-0 flex-col", className)}
      >
        <button
          type="button"
          aria-expanded={false}
          aria-label={labels.expandColumn(column.name)}
          disabled={!board.canRunCommand("collapse-column", collapse)}
          className="cn-kanban-rail flex flex-1 flex-col items-center"
          onClick={() => board.runCommand("collapse-column", collapse)}
        >
          <PropertyMark mark={column} />
          {isCounting ? (
            <Skeleton className="cn-kanban-count-skeleton" />
          ) : (
            <span className="cn-kanban-column-count tabular-nums">
              {board.formatCount(count)}
            </span>
          )}
          <span id={heading} className="cn-kanban-rail-name truncate">
            {column.name}
          </span>
        </button>
      </section>
    )

  return (
    <section
      {...props}
      {...shared}
      aria-labelledby={heading}
      className={cn(
        "cn-kanban-column group/kanban-column flex min-h-0 shrink-0 snap-start flex-col",
        className
      )}
    >
      <KanbanColumnContext value={state}>
        {renderColumnHeader ? (
          renderColumnHeader(state)
        ) : (
          <KanbanColumnHeader />
        )}
        <KanbanColumnBody
          board={board}
          column={column}
          items={items}
          isLoading={!!isLoading}
          isAdding={composing ?? null}
          onCreate={(title, end) => {
            board.runCommand("add-card", {
              ...getAdding(end),
              value: title,
              source: "key",
            })
          }}
          onComposingClose={() => onComposingChange?.(null)}
          drag={drag}
          isSource={isSource}
          target={isSorted || target?.blocked ? null : target}
          addLabel={addLabel}
          onAdd={canAdd ? () => add("end") : undefined}
          paging={paging}
          renderEmptyColumn={
            renderEmptyColumn && (() => renderEmptyColumn(state))
          }
          tabStopId={tabStopId}
          onMenu={onMenu}
          onOpenCard={onOpenCard}
          getHref={getHref}
          getCover={getCover}
          renderCard={renderCard}
          renderCardParts={renderCardParts}
          openId={openId}
        >
          {children}
        </KanbanColumnBody>
      </KanbanColumnContext>
    </section>
  )
}

/** A column's first line: what it is, how much is in it, and what to do. */
function KanbanColumnHeader({
  className,
  children,
  ...props
}: React.ComponentProps<"header">) {
  const { column } = useKanbanColumn()
  return (
    <header
      data-slot="kanban-column-header"
      className={cn("cn-kanban-column-header flex items-center", className)}
      {...props}
    >
      {children ?? (
        <>
          <PropertyMark mark={column} />
          <KanbanColumnTitle />
          <KanbanColumnCount />
          <KanbanColumnHint />
          <KanbanColumnActions />
        </>
      )}
    </header>
  )
}

/** The column's name, and the field it becomes. `children` change the text. */
function KanbanColumnTitle({
  className,
  children,
}: React.ComponentProps<"h2">) {
  const { board, column, headingId, editing, setEditing } = useKanbanColumn()
  const Heading = board.lanes?.length ? "h3" : "h2"
  if (editing?.field === "name")
    return (
      <KanbanHeaderField
        isFromMenu={editing.isFromMenu}
        label={board.labels.nameOf(column.name)}
        initial={column.name}
        onClose={() => setEditing(null)}
        onCommit={(value) => {
          board.runCommand("rename-column", { column, value, source: "key" })
        }}
      />
    )
  const rename = {
    column,
    source: "pointer" as const,
    startEditing: () => setEditing({ field: "name", isFromMenu: false }),
  }
  const canRename = board.canRunCommand("rename-column", rename)
  return (
    <Heading
      id={headingId}
      data-editable={canRename || undefined}
      className={cn("cn-kanban-column-title min-w-0 truncate", className)}
      onDoubleClick={
        canRename
          ? () => {
              board.runCommand("rename-column", rename)
            }
          : undefined
      }
    >
      {children ?? column.name}
    </Heading>
  )
}

/** How many cards the column holds, its limit, and whether it's locked. */
function KanbanColumnCount() {
  const {
    board,
    column,
    items,
    count,
    isFiltered,
    isCounting,
    isPartial,
    editing,
    setEditing,
  } = useKanbanColumn()
  const { labels, formatCount } = board
  const limit = getKanbanLimitState(column, count)
  const limitText =
    column.limit === undefined ? undefined : formatCount(column.limit)
  return (
    <>
      {editing?.field === "limit" ? (
        <KanbanHeaderField
          isNumeric
          isFromMenu={editing.isFromMenu}
          label={labels.limitOf(column.name)}
          placeholder={labels.noLimit}
          initial={column.limit === undefined ? "" : String(column.limit)}
          onClose={() => setEditing(null)}
          onCommit={(text) => {
            const value = text === "" ? null : Number(text)
            if (value === null || (Number.isInteger(value) && value >= 0))
              board.runCommand("limit-column", { column, value, source: "key" })
          }}
        />
      ) : (
        <span
          data-slot="kanban-column-count"
          data-limit={limit ?? undefined}
          className="cn-kanban-column-count inline-flex shrink-0 items-center tabular-nums"
        >
          {limit === "over" && (
            <IconPlaceholder
              lucide="TriangleAlertIcon"
              tabler="IconAlertTriangle"
              hugeicons="Alert02Icon"
              phosphor="WarningIcon"
              remixicon="RiErrorWarningLine"
            />
          )}
          {isCounting ? (
            <Skeleton className="cn-kanban-count-skeleton" />
          ) : isFiltered && !board.isManual ? (
            labels.shownOf(formatCount(items.length), formatCount(count))
          ) : (
            labels.cardCount(
              `${formatCount(count)}${isPartial ? "+" : ""}`,
              limitText
            )
          )}
          <span className="sr-only">
            {labels.countHint(limitText, limit === "over")}
          </span>
        </span>
      )}
      {column.isLocked && (
        <span
          title={labels.locked}
          className="cn-kanban-column-lock inline-flex"
        >
          <IconPlaceholder
            lucide="LockIcon"
            tabler="IconLock"
            hugeicons="ShieldIcon"
            phosphor="LockIcon"
            remixicon="RiLockLine"
          />
          <span className="sr-only">{labels.locked}</span>
        </span>
      )}
    </>
  )
}

/** What happens to a card held over the column. It also takes the free room. */
function KanbanColumnHint() {
  const { editing, hint, isBlocked } = useKanbanColumn()
  // The name's field takes the hint's room.
  if (editing?.field === "name") return null
  return (
    <span
      data-slot="kanban-column-hint"
      data-blocked={isBlocked || undefined}
      className="cn-kanban-column-hint peer/kanban-hint min-w-0 flex-1 truncate text-end"
    >
      {hint}
    </span>
  )
}

/** The column's menu, its add button, and what you put before them. */
function KanbanColumnActions({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const {
    board,
    column,
    laneId,
    actions,
    add,
    addLabel,
    hasHeaderAdd,
    isLoading,
    setEditing,
  } = useKanbanColumn()
  const { labels } = board
  const startEditing = (field: "name" | "limit") => () =>
    setEditing({ field, isFromMenu: true })
  // The name and the limit are typed in different places of the header.
  const groups = getKanbanCommandGroups(board, "column-menu", {
    column,
    laneId,
    startEditing: startEditing("name"),
  }).map((group) => ({
    ...group,
    items: group.items.map((item) =>
      item.id === "limit-column" && item.type !== "submenu"
        ? {
            ...item,
            onSelect: () => {
              board.runCommand("limit-column", {
                column,
                laneId,
                startEditing: startEditing("limit"),
                source: "menu",
                surface: "column-menu",
              })
            },
          }
        : item
    ),
  }))
  const menu = [{ id: "app", items: actions }, ...groups]
  return (
    <div
      className={cn(
        "cn-kanban-column-actions flex shrink-0 items-center",
        className
      )}
      {...props}
    >
      {children}
      {menu.some(({ items }) => items.length > 0) && (
        <ControlMenu
          label={labels.columnOptions(column.name)}
          align="end"
          className="cn-kanban-column-more"
          groups={menu}
        >
          <IconPlaceholder
            lucide="EllipsisIcon"
            tabler="IconDots"
            hugeicons="MoreHorizontalCircle01Icon"
            phosphor="DotsThreeIcon"
            remixicon="RiMoreLine"
          />
        </ControlMenu>
      )}
      {/* While a page loads the button stays, so the menu beside it doesn't move. */}
      {hasHeaderAdd && add && (
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={labels.addIn(addLabel, column.name)}
          disabled={isLoading}
          focusableWhenDisabled
          className="cn-kanban-column-more"
          onClick={() => add("start")}
        >
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
          />
        </Button>
      )}
    </div>
  )
}

function KanbanHeaderField({
  label,
  initial,
  placeholder,
  isNumeric = false,
  isFromMenu,
  onCommit,
  onClose,
}: {
  label: string
  initial: string
  placeholder?: string
  isNumeric?: boolean
  isFromMenu: boolean
  onCommit: (text: string) => void
  onClose: () => void
}) {
  const isCancelled = React.useRef(false)
  const isSettled = React.useRef(false)
  const field = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    function settle() {
      isSettled.current = true
      field.current?.focus()
      field.current?.select()
    }
    if (!isFromMenu) return settle()
    // The menu that opened this puts focus back on its trigger as it leaves,
    // so the field takes it after that, and only then listens for a blur.
    const timer = setTimeout(settle, 220)
    return () => clearTimeout(timer)
  }, [isFromMenu])
  return (
    <Input
      ref={field}
      aria-label={label}
      defaultValue={initial}
      placeholder={placeholder}
      inputMode={isNumeric ? "numeric" : undefined}
      data-numeric={isNumeric || undefined}
      className="cn-kanban-header-field"
      onBlur={(event) => {
        if (!isSettled.current) return
        if (!isCancelled.current) onCommit(event.target.value.trim())
        onClose()
      }}
      onKeyDown={(event) => {
        if (isImeComposing(event.nativeEvent)) return
        if (event.key === "Escape") {
          event.stopPropagation()
          isCancelled.current = true
          event.currentTarget.blur()
        }
        if (event.key === "Enter") event.currentTarget.blur()
      }}
    />
  )
}

/** The space between cards, which the density decides. */
function useListGap(list: React.RefObject<HTMLElement | null>) {
  const [gap, setGap] = React.useState(8)
  React.useLayoutEffect(() => {
    if (!list.current) return
    const next = Number.parseFloat(getComputedStyle(list.current).rowGap)
    if (Number.isFinite(next)) setGap(next)
  }, [list])
  return gap
}

type KanbanColumnBodyProps<Item> = KanbanCardRenderers<Item> &
  Pick<KanbanCardProps<Item>, "onMenu"> & {
    board: KanbanController<Item>
    column: KanbanColumnDefinition
    items: readonly Item[]
    renderEmptyColumn?: () => React.ReactNode
    isLoading: boolean
    isAdding: "start" | "end" | null
    onCreate: (title: string, end: "start" | "end") => void
    onComposingClose: () => void
    drag?: KanbanDragState | null
    isSource: boolean
    target: KanbanDragState["target"]
    addLabel: string
    onAdd?: () => void
    paging: "scroll" | "button"
    tabStopId?: string | null
    children?: React.ReactNode
  }

function KanbanColumnBody<Item>({
  board,
  column,
  items,
  isLoading,
  isAdding,
  onCreate,
  onComposingClose,
  drag,
  isSource,
  target,
  addLabel,
  onAdd,
  paging,
  renderEmptyColumn,
  tabStopId,
  children,
  onMenu,
  ...renderers
}: KanbanColumnBodyProps<Item>) {
  const viewport = React.useRef<HTMLDivElement>(null)
  const list = React.useRef<HTMLUListElement>(null)
  const gap = useListGap(list)
  const page = board.pages?.get(column.id)
  const hasMore =
    !isLoading &&
    page !== undefined &&
    page.error === undefined &&
    page.nextCursor !== null
  const isPagedByButton = paging === "button"
  const isLoadingMore = isLoading && items.length > 0
  const isVirtual = items.length > VIRTUAL_FROM
  const { getId, getCardKey, labels } = board
  const keepMounted = [drag?.id, tabStopId, renderers.openId].flatMap((id) =>
    id ? items.findIndex((item) => getId(item) === id) : []
  )
  const getItemKey = React.useCallback(
    (index: number) => {
      const item = items[index]
      return item === undefined ? index : getCardKey(getId(item))
    },
    [items, getCardKey, getId]
  )
  // Cards are placed at their measured or most common height before they are
  // drawn, so a new page or a fast scroll doesn't open gaps that then close.
  const [sizes] = React.useState(() => createKanbanSizes(ESTIMATED_HEIGHT))
  React.useLayoutEffect(() => {
    if (isVirtual || !list.current) return
    for (const node of list.current.querySelectorAll<HTMLElement>(
      ":scope > [data-index]"
    )) {
      const item = items[Number(node.dataset.index)]
      if (item !== undefined)
        sizes.record(getId(item), Math.round(node.offsetHeight))
    }
  }, [items, isVirtual, getId, sizes])
  const virtual = useVirtualizer({
    count: items.length,
    enabled: isVirtual,
    getScrollElement: () => viewport.current,
    estimateSize: (index) => {
      const item = items[index]
      // No card has the empty key, so a missing one gets the common size.
      return sizes.estimate(item === undefined ? "" : getId(item))
    },
    measureElement: (element, entry, instance) => {
      const size = measureVirtualElement(element, entry, instance)
      const item = items[instance.indexFromElement(element)]
      if (item !== undefined) sizes.record(getId(item), size)
      return size
    },
    getItemKey,
    overscan: 5,
    gap,
    rangeExtractor: (range) =>
      [
        ...new Set([
          ...defaultRangeExtractor(range),
          ...keepMounted.filter((index) => index >= 0),
        ]),
      ].sort((left, right) => left - right),
  })
  // While the list scrolls, the virtualizer waits a frame to measure a card it
  // just drew, so the card shows at its estimate and then the cards below jump.
  // A card at or below the scroll position is measured before paint instead:
  // nothing above it moves, so the scroll needs no correction.
  const measureCard = React.useCallback(
    (node: HTMLElement | null) => {
      virtual.measureElement(node)
      if (!node || !virtual.isScrolling) return
      const index = virtual.indexFromElement(node)
      const entry = virtual
        .getVirtualItems()
        .find((candidate) => candidate.index === index)
      if (
        !entry ||
        virtual.itemSizeCache.has(entry.key) ||
        entry.start < (virtual.scrollOffset ?? 0)
      )
        return
      const item = items[index]
      if (item === undefined) return
      const size = Math.round(node.getBoundingClientRect().height)
      sizes.record(getId(item), size)
      virtual.resizeItem(index, size)
    },
    [virtual, sizes, getId, items]
  )
  const isDragging = drag?.phase === "dragging"
  // Cards slide only while one is held. On a drop the list already has the
  // card in place, so the slide ends in the same frame, with nothing to play.
  const isSliding = isDragging || drag?.phase === "cancelling"
  const { isFiltered } = board
  const canAdd = !!onAdd && !hasMore
  // An empty column offers the add row in place of a message, where the first
  // card would sit.
  const isAddFirst =
    items.length === 0 &&
    !isLoading &&
    page?.error === undefined &&
    !isFiltered &&
    !target

  function renderItem(item: Item, index: number, position?: number) {
    const id = getId(item)
    return (
      <KanbanCard
        key={getCardKey(id)}
        {...renderers}
        board={board}
        item={item}
        index={index}
        siblings={page?.total ?? items.length}
        isTabStop={tabStopId === id}
        isDragging={drag?.id === id}
        shift={
          isDragging
            ? getKanbanCardShift({
                index,
                sourceIndex: isSource ? drag.index : null,
                dropIndex: target?.index ?? null,
                distance: drag.distance,
              })
            : 0
        }
        onMenu={onMenu}
        onSelectRange={(to) => {
          const range = items.map(getId)
          const picked = new Set(board.getSelectionRange(to, range))
          board.runCommand("select", {
            item,
            items: items.filter((entry) => picked.has(getId(entry))),
            range,
            source: "pointer",
          })
        }}
        data-index={index}
        data-virtual={position !== undefined || undefined}
        style={
          position === undefined
            ? undefined
            : { position: "absolute", insetInline: 0, top: position }
        }
        ref={position === undefined ? undefined : measureCard}
      />
    )
  }
  // The list keeps room for the slot it opened and gives up the one it lost.
  const room =
    !isDragging || isSource === !!target
      ? 0
      : target
        ? drag.distance
        : -drag.distance

  return (
    <div
      ref={viewport}
      data-slot="kanban-column-body"
      aria-busy={isLoading || undefined}
      className="cn-kanban-column-body min-h-0 flex-1 scroll-fade-y overflow-y-auto"
    >
      {children ?? (
        <>
          {isAdding === "start" && (
            <KanbanComposer
              label={labels.addIn(addLabel, column.name)}
              placeholder={labels.cardTitle}
              hint={labels.composerHint}
              onCreate={(title) => onCreate(title, "start")}
              onClose={onComposingClose}
            />
          )}
          <ul
            ref={list}
            aria-label={labels.cardsIn(column.name)}
            data-slot="kanban-card-list"
            data-sliding={isSliding || undefined}
            className="cn-kanban-card-list relative flex list-none flex-col"
            style={{
              height: isVirtual ? virtual.getTotalSize() : undefined,
              marginBottom: room,
            }}
          >
            {isVirtual
              ? virtual.getVirtualItems().map(({ index, start }) => {
                  const item = items[index]
                  return item === undefined
                    ? null
                    : renderItem(item, index, start)
                })
              : items.map((item, index) => renderItem(item, index))}
            {isDragging && target && (
              <li
                aria-hidden="true"
                data-slot="kanban-drop-slot"
                className="cn-kanban-drop-slot pointer-events-none absolute inset-x-0"
                style={{ top: target.top, height: drag.height }}
              />
            )}
          </ul>
          <KanbanColumnStatus
            board={board}
            column={column}
            isEmpty={items.length === 0}
            isLoading={isLoading}
            hasButton={isPagedByButton}
            error={page?.error}
            hasRoom={!!target}
            renderEmpty={renderEmptyColumn}
          />
          {hasMore && !isPagedByButton && (
            <KanbanMoreSentinel
              viewport={viewport}
              onReach={() => board.loadMore(column.id)}
            />
          )}
          {(hasMore || isLoadingMore) && isPagedByButton && (
            <Button
              variant="ghost"
              loading={isLoadingMore}
              className="cn-kanban-add w-full"
              onClick={() => board.loadMore(column.id)}
            >
              {labels.loadMore}
            </Button>
          )}
          {isAdding === "end" ? (
            <KanbanComposer
              label={labels.addIn(addLabel, column.name)}
              placeholder={labels.cardTitle}
              hint={labels.composerHint}
              onCreate={(title) => onCreate(title, "end")}
              onClose={onComposingClose}
            />
          ) : (
            canAdd && (
              <Button
                variant="ghost"
                data-first={isAddFirst || undefined}
                className="cn-kanban-add cn-kanban-add-card w-full"
                onClick={onAdd}
              >
                <IconPlaceholder
                  lucide="PlusIcon"
                  tabler="IconPlus"
                  hugeicons="PlusSignIcon"
                  phosphor="PlusIcon"
                  remixicon="RiAddLine"
                />
                {addLabel}
              </Button>
            )
          )}
        </>
      )}
    </div>
  )
}

/** Asks for the next page before the end is in sight. */
function KanbanMoreSentinel({
  viewport,
  onReach,
}: {
  viewport: React.RefObject<HTMLDivElement | null>
  onReach: () => void
}) {
  const mark = React.useRef<HTMLDivElement>(null)
  const reach = React.useRef(onReach)
  React.useEffect(() => {
    reach.current = onReach
  })
  React.useEffect(() => {
    if (!mark.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting))
          reach.current()
      },
      { root: viewport.current, rootMargin: "600px 0px" }
    )
    observer.observe(mark.current)
    return () => observer.disconnect()
  }, [viewport])
  return <div ref={mark} aria-hidden="true" className="h-px" />
}

function KanbanCardSkeleton({ isShort = false }: { isShort?: boolean }) {
  return (
    <div
      data-slot="kanban-card-skeleton"
      className="cn-kanban-card cn-kanban-card-skeleton"
    >
      <div className="cn-kanban-card-content flex flex-col">
        <div className="cn-kanban-card-head flex items-center">
          <Skeleton className="cn-kanban-skeleton-line w-1/4" />
        </div>
        <div className="cn-kanban-skeleton-title flex items-center">
          <Skeleton
            className="cn-kanban-skeleton-line w-full data-[short=true]:w-3/5"
            data-short={isShort}
          />
        </div>
        <div className="cn-kanban-card-properties flex items-center">
          <Skeleton className="cn-kanban-skeleton-chip w-14" />
          <Skeleton className="cn-kanban-skeleton-chip w-20" />
        </div>
      </div>
    </div>
  )
}

function KanbanColumnStatus<Item>({
  board,
  column,
  isEmpty,
  isLoading,
  hasButton,
  error,
  hasRoom,
  renderEmpty,
}: {
  board: KanbanController<Item>
  column: KanbanColumnDefinition
  isEmpty: boolean
  isLoading: boolean
  /** "Load more" shows the wait for the next page itself. */
  hasButton: boolean
  error: unknown
  hasRoom: boolean
  renderEmpty?: () => React.ReactNode
}) {
  const { labels } = board
  if (isLoading && hasButton && !isEmpty)
    return (
      <span role="status" className="sr-only">
        {labels.loadingMore}
      </span>
    )
  if (isLoading)
    return (
      <div
        role="status"
        data-slot="kanban-column-loading"
        data-empty={isEmpty || undefined}
        className="cn-kanban-loading flex flex-col"
      >
        <span className="sr-only">
          {isEmpty ? labels.loading : labels.loadingMore}
        </span>
        <KanbanCardSkeleton />
        <KanbanCardSkeleton isShort />
        {isEmpty && <KanbanCardSkeleton />}
      </div>
    )
  if (error !== undefined)
    return (
      <div
        data-slot="kanban-column-error"
        className="cn-kanban-column-message flex flex-col items-center"
      >
        <IconPlaceholder
          lucide="CircleAlertIcon"
          tabler="IconExclamationCircle"
          hugeicons="AlertCircleIcon"
          phosphor="WarningCircleIcon"
          remixicon="RiErrorWarningLine"
        />
        <p role="alert">
          {isEmpty ? labels.loadFailed : labels.loadMoreFailed}
        </p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => board.retry(column.id)}
        >
          {labels.tryAgain}
        </Button>
      </div>
    )
  if (!isEmpty || hasRoom) return null
  return renderEmpty ? renderEmpty() : <KanbanColumnEmpty />
}

/**
 * What a column without cards says: nothing over its add button, unless a
 * filter leaves its cards out. `children` say something else, always.
 */
function KanbanColumnEmpty({
  className,
  children,
  ...props
}: React.ComponentProps<"p">) {
  const { board, isFiltered, add } = useKanbanColumn()
  const { labels } = board
  if (children === undefined && !isFiltered && add) return null
  return (
    <p
      data-slot="kanban-column-empty"
      className={cn("cn-kanban-column-message", className)}
      {...props}
    >
      {children ?? (isFiltered ? labels.noMatches : labels.empty)}
    </p>
  )
}

export {
  KanbanColumn,
  KanbanColumnActions,
  KanbanColumnCount,
  KanbanColumnEmpty,
  KanbanColumnHeader,
  KanbanColumnHint,
  KanbanColumnTitle,
  useKanbanColumn,
  type KanbanColumnProps,
  type KanbanColumnState,
}
