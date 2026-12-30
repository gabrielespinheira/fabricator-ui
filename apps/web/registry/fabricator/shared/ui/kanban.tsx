"use client"

// Kanban: cards in columns that people drag, sort and open. The app owns the
// records and the rules; useKanban owns everything between a gesture and a
// saved change. `KanbanRoot` holds that and the keyboard, the parts below draw
// it, and `Kanban` is those parts put together.
import * as React from "react"
import { cn } from "cn"

import {
  type KanbanController,
  type KanbanOptions,
  KanbanProvider,
  splitKanbanOptions,
  useKanban,
  useKanbanBoardGroups,
  useKanbanContext,
  useKanbanPart,
} from "@/registry/bases/__base__/hooks/use-kanban"
import {
  getKanbanCardPlace,
  type KanbanCommandDetails,
} from "@/registry/bases/__base__/hooks/use-kanban-commands"
import { useKanbanKeys } from "@/registry/bases/__base__/hooks/use-kanban-keys"
import { KANBAN_LABELS } from "@/registry/bases/__base__/lib/kanban-labels"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { LocaleProvider, translate } from "@/registry/bases/__base__/lib/locale"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ControlMenu,
  type ControlMenuItem,
} from "@/registry/bases/__base__/ui/control-menu"
import { Input } from "@/registry/bases/__base__/ui/input"
import { getKanbanCardGroups } from "@/registry/bases/__base__/ui/kanban-actions"
import {
  KanbanCardOverlay,
  type KanbanCardRenderers,
} from "@/registry/bases/__base__/ui/kanban-card"
import {
  KanbanColumn,
  type KanbanColumnProps,
} from "@/registry/bases/__base__/ui/kanban-column"
import {
  KanbanDrag,
  type KanbanDropTarget,
} from "@/registry/bases/__base__/ui/kanban-drag"
import {
  KanbanFloats,
  KanbanNotices,
  KanbanSelectionBar,
} from "@/registry/bases/__base__/ui/kanban-messages"
import { KanbanToolbar } from "@/registry/bases/__base__/ui/kanban-toolbar"
import { PropertyMark } from "@/registry/bases/__base__/ui/property-icons"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type KanbanBoardProps<Item> = React.ComponentProps<"div"> &
  KanbanCardRenderers<Item> &
  Pick<
    KanbanColumnProps<Item>,
    | "onAddCard"
    | "getColumnActions"
    | "addLabel"
    | "hasHeaderAdd"
    | "paging"
    | "renderColumnHeader"
    | "renderEmptyColumn"
  > & {
    /** The board around it, by default. */
    board?: KanbanController<Item>
    /** The app's items in a card's menu. */
    getCardActions?: (item: Item) => readonly ControlMenuItem[]
    /**
     * What the columns stand on. `wash` tints the page behind them; `solid`
     * covers it, no taller than its cards, for a board over a picture.
     */
    surface?: "wash" | "solid"
  }

type KanbanFrameProps = {
  className?: string
  /** What the board is called, for a screen reader. */
  label?: string
  /** `fill` takes the height it is given; columns scroll inside it. */
  fit?: "content" | "fill"
  /**
   * Room kept free at the foot, in pixels or any CSS length, for something of
   * yours that floats there: the last cards and the messages stay clear of it.
   */
  bottomInset?: number | string
}

type KanbanProps<Item> = KanbanOptions<Item> &
  KanbanFrameProps &
  Omit<
    KanbanBoardProps<Item>,
    "board" | "children" | keyof React.ComponentProps<"div">
  > & {
    children?: (board: KanbanController<Item>) => React.ReactNode
    renderToolbar?: (board: KanbanController<Item>) => React.ReactNode
  }

type KanbanRootProps<Item> = KanbanFrameProps &
  Omit<React.ComponentProps<"section">, "children"> & {
    children?: React.ReactNode
  } & (
    | (KanbanOptions<Item> & { board?: undefined })
    /** A board made with `useKanban`, for an app that needs it outside. */
    | { board: KanbanController<Item> }
  )

/**
 * The board without a look: its cards, its commands, its keyboard and its
 * words, for the parts inside it. It draws none of them by itself.
 */
function KanbanRoot<Item>(props: KanbanRootProps<Item>) {
  if (props.board !== undefined) return <KanbanFrame {...props} />
  return <KanbanOwnRoot {...props} />
}

function KanbanOwnRoot<Item>(
  props: Extract<KanbanRootProps<Item>, { board?: undefined }>
) {
  const { options, frame } = splitKanbanOptions<Item>(props)
  const board = useKanban(options)
  return <KanbanFrame {...frame} board={board} />
}

function KanbanFrame<Item>({
  board,
  label,
  fit = "content",
  bottomInset,
  className,
  style,
  children,
  onKeyDown,
  ...props
}: Extract<KanbanRootProps<Item>, { board: KanbanController<Item> }>) {
  const root = React.useRef<HTMLElement>(null)
  const { labels } = board
  // Cards outside a `KanbanBoard`, and the keys no card needs.
  const handleKeyDown = useKanbanKeys({ board, root })
  // The words of this board reach every part in it, an app's own included.
  const words = React.useMemo(
    () => [translate(KANBAN_LABELS, labels)],
    [labels]
  )
  return (
    <LocaleProvider locale={board.locale} labels={words}>
      <KanbanProvider board={board}>
        <section
          {...props}
          ref={root}
          aria-label={label ?? labels.board}
          data-slot="kanban"
          data-fit={fit}
          className={cn("cn-kanban relative flex min-w-0 flex-col", className)}
          style={getInsetStyle(bottomInset, style)}
          onKeyDown={(event) => {
            onKeyDown?.(event)
            handleKeyDown(event)
          }}
        >
          {children}
          <p className="sr-only" role="status" data-slot="kanban-announcer">
            {board.announcement}
          </p>
        </section>
      </KanbanProvider>
    </LocaleProvider>
  )
}

function getInsetStyle(
  bottomInset: number | string | undefined,
  style: React.CSSProperties | undefined
): React.CSSProperties | undefined {
  if (bottomInset === undefined) return style
  const inset: Record<`--${string}`, string> = {
    "--kanban-bottom-inset":
      typeof bottomInset === "number" ? `${bottomInset}px` : bottomInset,
  }
  return { ...style, ...inset }
}

function Kanban<Item>({
  label,
  fit,
  bottomInset,
  className,
  children,
  renderToolbar,
  onAddCard,
  getColumnActions,
  getCardActions,
  addLabel,
  hasHeaderAdd,
  paging,
  surface,
  renderColumnHeader,
  renderEmptyColumn,
  onOpenCard,
  getHref,
  getCover,
  renderCard,
  renderCardParts,
  openId,
  ...options
}: KanbanProps<Item>) {
  const board = useKanban(options)
  return (
    <KanbanRoot
      board={board}
      label={label}
      fit={fit}
      bottomInset={bottomInset}
      className={className}
    >
      {children ? (
        children(board)
      ) : (
        <>
          {renderToolbar ? renderToolbar(board) : <KanbanToolbar />}
          <KanbanBoard<Item>
            onAddCard={onAddCard}
            getColumnActions={getColumnActions}
            getCardActions={getCardActions}
            addLabel={addLabel}
            hasHeaderAdd={hasHeaderAdd}
            paging={paging}
            surface={surface}
            renderColumnHeader={renderColumnHeader}
            renderEmptyColumn={renderEmptyColumn}
            onOpenCard={onOpenCard}
            getHref={getHref}
            getCover={getCover}
            renderCard={renderCard}
            renderCardParts={renderCardParts}
            openId={openId}
          />
        </>
      )}
      <KanbanFloats>
        <KanbanNotices />
        <KanbanSelectionBar />
      </KanbanFloats>
    </KanbanRoot>
  )
}

function KanbanBoard<Item>({
  board: ownBoard,
  className,
  onAddCard,
  getColumnActions,
  getCardActions,
  addLabel,
  hasHeaderAdd,
  paging,
  surface = "wash",
  renderColumnHeader,
  renderEmptyColumn,
  onOpenCard,
  getHref,
  getCover,
  renderCard,
  renderCardParts,
  openId,
  children,
  onKeyDown,
  onFocus,
  onContextMenu,
  ...props
}: KanbanBoardProps<Item>) {
  const board = useKanbanPart("KanbanBoard", ownBoard)
  const { labels, composing } = board
  const root = React.useRef<HTMLDivElement>(null)
  const [focusedId, setFocusedId] = React.useState<string | null>(null)
  const [menu, setMenu] = React.useState<{
    id: string
    point: { x: number; y: number }
  } | null>(null)
  const { hidden, visible, laneGroups, hasLanes } = useKanbanBoardGroups(board)
  const heldId = focusedId === null ? null : board.resolveId(focusedId)
  const tabStopId =
    heldId !== null && board.byId.has(heldId)
      ? heldId
      : (visible
          .flatMap(({ items }) => items.slice(0, 1))
          .map(board.getId)[0] ?? null)
  const handleKeyDown = useKanbanKeys<Item>({
    board,
    root,
    getDetails: (details) => {
      const { item, column, laneId = null } = details
      return {
        ...details,
        ...(item !== undefined && onOpenCard
          ? { openCard: () => onOpenCard(item) }
          : undefined),
        ...(column && onAddCard
          ? { startAdding: () => onAddCard(column.id, laneId) }
          : undefined),
      }
    },
  })
  /** The cards a drag of one takes, that one first. */
  const getItems = (id: string) => {
    const others = board.selectedIds.has(id)
      ? [...board.selectedIds].filter((entry) => entry !== id)
      : []
    return [id, ...others].flatMap((entry) => {
      const item = board.byId.get(entry)
      return item === undefined ? [] : [item]
    })
  }
  const getDrop = (
    id: string,
    target: Omit<KanbanDropTarget, "blocked">
  ): KanbanCommandDetails<Item> => ({
    item: board.byId.get(id),
    items: getItems(id),
    column: board.groups.find(({ column }) => column.id === target.columnId)
      ?.column,
    laneId: target.laneId,
    index: target.index,
    source: "drag",
  })
  /** Whether a drop only asks for another place in its own sorted column. */
  const isSortedPlace = (id: string, columnId: string) => {
    const item = board.byId.get(id)
    return (
      !!board.view.sort?.length &&
      item !== undefined &&
      getKanbanCardPlace(board, item)?.column.id === columnId
    )
  }
  const opened = menu ? board.byId.get(menu.id) : undefined

  function closeMenu() {
    const id = menu?.id
    setMenu(null)
    if (!id) return
    requestAnimationFrame(() => {
      if (document.activeElement && document.activeElement !== document.body)
        return
      root.current
        ?.querySelector<HTMLElement>(
          `[data-kanban-id="${CSS.escape(id)}"] [data-kanban-focus]`
        )
        ?.focus()
    })
  }

  return (
    <KanbanDrag
      root={root}
      getCount={(id) => getItems(id).length}
      getBlocked={(id, target) =>
        board.getMoveBlock(
          getItems(id).map(board.getId),
          target.columnId,
          target.index,
          target.laneId
        ) ??
        (board.canRunCommand("move", getDrop(id, target)) ||
        isSortedPlace(id, target.columnId)
          ? null
          : labels.cannotMove)
      }
      onDrop={(id, target) => {
        const drop = getDrop(id, target)
        if (!board.canRunCommand("move", drop)) return false
        const answer = board.startCommand("move", drop)
        // One that asks first leaves the card where it was until then.
        return answer !== false && !(answer instanceof Promise)
      }}
      renderOverlay={(id, count) => {
        const item = board.byId.get(id)
        return item === undefined ? null : (
          <KanbanCardOverlay
            board={board}
            item={item}
            count={count}
            renderCard={renderCard}
            renderCardParts={renderCardParts}
            getCover={getCover}
          />
        )
      }}
    >
      {(drag) => (
        // The board's keys are its cards'; the region itself takes no focus. It
        // is positioned, so text for screen readers scrolls with its column
        // instead of widening the page.
        <div
          {...props}
          ref={root}
          data-slot="kanban-board"
          data-surface={surface}
          data-dragging={drag?.phase === "dragging" || undefined}
          className={cn(
            "cn-kanban-board relative flex min-h-0 min-w-0 flex-1 scroll-fade-x flex-col overflow-x-auto",
            className
          )}
          onKeyDown={(event) => {
            onKeyDown?.(event)
            handleKeyDown(event)
          }}
          onFocus={(event) => {
            onFocus?.(event)
            const id =
              event.target.closest<HTMLElement>("[data-kanban-id]")?.dataset
                .kanbanId
            if (id) setFocusedId(id)
          }}
          onContextMenu={(event) => {
            onContextMenu?.(event)
            if (event.defaultPrevented) return
            const id =
              event.target instanceof Element
                ? event.target.closest<HTMLElement>("[data-kanban-id]")?.dataset
                    .kanbanId
                : undefined
            if (!id) return
            event.preventDefault()
            setMenu({ id, point: { x: event.clientX, y: event.clientY } })
          }}
        >
          {children ?? (
            <>
              {laneGroups.map((lane) => {
                const { groups, count } = lane
                if (hasLanes && lane.id === null && count === 0) return null
                const key = lane.id ?? ""
                const isCollapsed =
                  hasLanes && !!board.view.collapsedLanes?.includes(key)
                return (
                  <div
                    key={key}
                    data-slot="kanban-lane"
                    className={cn(
                      "cn-kanban-lane flex flex-col",
                      // Lanes keep their height and the board scrolls.
                      hasLanes ? "shrink-0" : "min-h-0 flex-1"
                    )}
                  >
                    {hasLanes && (
                      <button
                        type="button"
                        aria-expanded={!isCollapsed}
                        className="cn-kanban-lane-title sticky left-0 flex w-fit items-center"
                        onClick={() => {
                          const collapsed = board.view.collapsedLanes ?? []
                          board.setView({
                            ...board.view,
                            collapsedLanes: isCollapsed
                              ? collapsed.filter((id) => id !== key)
                              : [...collapsed, key],
                          })
                        }}
                      >
                        <IconPlaceholder
                          lucide="ChevronDownIcon"
                          tabler="IconChevronDown"
                          hugeicons="ArrowDown01Icon"
                          phosphor="CaretDownIcon"
                          remixicon="RiArrowDownSLine"
                          data-slot="kanban-lane-chevron"
                        />
                        <span>{lane.name}</span>
                        <span className="cn-kanban-column-count tabular-nums">
                          {board.formatCount(count)}
                        </span>
                      </button>
                    )}
                    {!isCollapsed && (
                      <div className="cn-kanban-track flex min-h-0 w-max min-w-full flex-1 items-stretch">
                        {groups.map(({ column, items }) => (
                          <KanbanColumn
                            key={column.id}
                            board={board}
                            column={column}
                            laneId={lane.id}
                            items={items}
                            drag={drag}
                            tabStopId={tabStopId}
                            composing={
                              composing?.columnId === column.id &&
                              composing.laneId === lane.id
                                ? composing.end
                                : null
                            }
                            onComposingChange={(end) => {
                              if (end)
                                board.startAdding(column.id, lane.id, end)
                              else board.stopAdding()
                            }}
                            onAddCard={onAddCard}
                            getColumnActions={getColumnActions}
                            addLabel={addLabel}
                            hasHeaderAdd={hasHeaderAdd}
                            paging={paging}
                            renderColumnHeader={renderColumnHeader}
                            renderEmptyColumn={renderEmptyColumn}
                            onMenu={(id, point) => setMenu({ id, point })}
                            onOpenCard={onOpenCard}
                            getHref={getHref}
                            getCover={getCover}
                            renderCard={renderCard}
                            renderCardParts={renderCardParts}
                            openId={openId}
                          />
                        ))}
                        {!hasLanes && (
                          <KanbanEnd board={board} hidden={hidden} />
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
              {!visible.length && !hidden.length && (
                <p className="cn-kanban-column-message">{labels.noColumns}</p>
              )}
            </>
          )}
          {menu && opened !== undefined && (
            <ControlMenu
              key={`${menu.id}/${menu.point.x}/${menu.point.y}`}
              open
              onOpenChange={(open) => {
                if (!open) closeMenu()
              }}
              point={menu.point}
              label={labels.cardActions(board.getTitle(opened))}
              groups={getKanbanCardGroups(board, menu.id, {
                onOpen: onOpenCard ? () => onOpenCard(opened) : undefined,
                extra: getCardActions?.(opened),
              })}
            />
          )}
        </div>
      )}
    </KanbanDrag>
  )
}

/** After the columns: a new one, then the hidden ones. */
function KanbanEnd<Item>({
  board,
  hidden,
}: {
  board: KanbanController<Item>
  hidden: KanbanController<Item>["groups"]
}) {
  const canAdd = board.getCommand("add-column") !== undefined
  const showable = hidden.filter(({ column }) =>
    board.canRunCommand("hide-column", { column, value: false })
  )
  if (!canAdd && !showable.length) return null
  return (
    <div
      data-slot="kanban-end"
      className="cn-kanban-end flex shrink-0 flex-col"
    >
      {canAdd && <KanbanColumnCreate board={board} />}
      {showable.length > 0 && (
        <KanbanHiddenColumns board={board} hidden={showable} />
      )}
    </div>
  )
}

/** Columns left out of the view, one click from coming back. */
function KanbanHiddenColumns<Item>({
  board,
  hidden,
}: {
  board: KanbanController<Item>
  hidden: KanbanController<Item>["groups"]
}) {
  const { labels } = board
  return (
    <section
      aria-label={labels.hiddenColumns}
      data-slot="kanban-hidden-columns"
      className="cn-kanban-hidden flex flex-col"
    >
      <p className="cn-kanban-hidden-label">{labels.hidden}</p>
      {hidden.map(({ column, items }) => (
        <Button
          key={column.id}
          variant="ghost"
          className="cn-kanban-hidden-item w-full"
          aria-label={labels.showColumn(column.name)}
          onClick={() =>
            board.runCommand("hide-column", {
              column,
              value: false,
              source: "button",
            })
          }
        >
          <PropertyMark mark={column} />
          <span className="min-w-0 flex-1 truncate text-start">
            {column.name}
          </span>
          <span className="cn-kanban-column-count tabular-nums">
            {board.formatCount(board.totals.get(column.id) ?? items.length)}
          </span>
        </Button>
      ))}
    </section>
  )
}

function KanbanColumnCreate<Item>({
  board,
}: {
  board: KanbanController<Item>
}) {
  const [isOpen, setIsOpen] = React.useState(false)
  const { labels } = board
  const adding = board.getCommand("add-column")
  function commit(text: string) {
    const name = text.trim()
    setIsOpen(false)
    if (name) board.runCommand("add-column", { value: name, source: "key" })
  }
  return (
    <div data-slot="kanban-column-create" className="cn-kanban-column-create">
      {isOpen ? (
        <Input
          autoFocus
          aria-label={labels.newColumnName}
          placeholder={labels.columnName}
          onBlur={(event) => commit(event.target.value)}
          onKeyDown={(event) => {
            if (isImeComposing(event.nativeEvent)) return
            if (event.key === "Enter") event.currentTarget.blur()
            if (event.key === "Escape") {
              event.currentTarget.value = ""
              event.currentTarget.blur()
            }
          }}
        />
      ) : (
        <Button
          variant="ghost"
          size="default"
          className="cn-kanban-column-add w-full"
          disabled={!adding?.canRun}
          onClick={() =>
            board.runCommand("add-column", {
              source: "button",
              startAdding: () => setIsOpen(true),
            })
          }
        >
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
          />
          {adding?.label ?? labels.addColumn}
        </Button>
      )}
    </div>
  )
}

export { Kanban, KanbanBoard, KanbanRoot, useKanban, useKanbanContext }
export {
  KanbanCard,
  KanbanCardBadges,
  KanbanCardDetails,
  KanbanCardFooter,
  KanbanCardTitle,
  useKanbanCard,
  type KanbanCardProps,
  type KanbanCardRenderers,
  type KanbanCardState,
} from "@/registry/bases/__base__/ui/kanban-card"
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
} from "@/registry/bases/__base__/ui/kanban-column"
export {
  KanbanFloats,
  KanbanNotices,
  KanbanSelectionBar,
} from "@/registry/bases/__base__/ui/kanban-messages"
export {
  KanbanFilter,
  KanbanGroup,
  KanbanSearch,
  KanbanSort,
  KanbanToolbar,
  KanbanViewOptions,
} from "@/registry/bases/__base__/ui/kanban-toolbar"
export {
  KANBAN_LABELS,
  type KanbanLabels,
} from "@/registry/bases/__base__/lib/kanban-labels"
export type {
  KanbanBoardProps,
  KanbanController,
  KanbanOptions,
  KanbanProps,
  KanbanRootProps,
}
export type {
  KanbanDraft,
  KanbanNotice,
  KanbanView,
} from "@/registry/bases/__base__/hooks/use-kanban"
export type {
  KanbanCommand,
  KanbanCommandContext,
  KanbanCommandDetails,
  KanbanCommands,
  KanbanCommandSource,
  KanbanCommandSurface,
} from "@/registry/bases/__base__/hooks/use-kanban-commands"
export type {
  KanbanChange,
  KanbanChangeReason,
  KanbanColumn as KanbanColumnDefinition,
  KanbanEdit,
  KanbanLane,
  KanbanLoader,
  KanbanPage,
  KanbanPlacement,
} from "@/registry/bases/__base__/lib/kanban-model"
export type {
  ControlMenuGroup as KanbanMenuGroup,
  ControlMenuItem as KanbanMenuItem,
} from "@/registry/bases/__base__/ui/control-menu"
