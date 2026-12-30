// A column: a quiet track under a header that says where work stands. The body
// scrolls on its own, draws only the cards in view, and answers for its own
// loading, error and empty states. The header and the empty state are parts an
// app can redraw.
import * as React from "react"
import {
  EllipsisIcon,
  LockIcon,
  PlusIcon,
} from "@fabricator-ui/icons-react-native"
import { LegendList, type LegendListRef } from "@legendapp/list/react-native"
import { cn } from "cn"
import { TextInput, View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import { runOnJS } from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  type KanbanController,
  useKanbanPart,
} from "@/registry/fabricator/shared/hooks/use-kanban"
import { getKanbanCardPlace } from "@/registry/fabricator/shared/hooks/use-kanban-commands"
import {
  getKanbanLimitState,
  type KanbanColumn as KanbanColumnDefinition,
} from "@/registry/fabricator/shared/lib/kanban-model"
import type { ControlMenuItem } from "@/registry/native/lib/control-sheet"
import type { KanbanNativeDrag } from "@/registry/native/lib/kanban-drag"
import {
  KanbanSurfaceContext,
  useKanbanFrame,
} from "@/registry/native/lib/kanban-frame"
import { usePaletteMark } from "@/registry/native/lib/palette-color"
import { Button } from "@/registry/native/ui/button"
import {
  getKanbanCommandGroups,
  KanbanSheetButton,
} from "@/registry/native/ui/kanban-actions"
import {
  KanbanCard,
  type KanbanCardRenderers,
} from "@/registry/native/ui/kanban-card"
import { KanbanComposer } from "@/registry/native/ui/kanban-composer"
import { PropertyMark } from "@/registry/native/ui/properties"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

const ESTIMATED_HEIGHT = 112

type KanbanColumnProps<Item> = React.ComponentProps<typeof View> &
  KanbanCardRenderers<Item> & {
    /** The board around it, by default. */
    board?: KanbanController<Item>
    column: KanbanColumnDefinition
    items: readonly Item[]
    laneId?: string | null
    drag?: KanbanNativeDrag
    isComposing?: boolean
    onComposingChange?: (isComposing: boolean) => void
    /** Opens the app's own way to add a card, instead of the composer. */
    onAddCard?: (columnId: string, laneId: string | null) => void
    /** The app's items in a card's menu. */
    getCardActions?: (item: Item) => readonly ControlMenuItem[]
    /** The app's items in the column's menu. */
    getColumnActions?: (
      column: KanbanColumnDefinition
    ) => readonly ControlMenuItem[]
    /** "New card", under the cards and on the header's add button. */
    addLabel?: string
    /** An add button in the header too. */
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
  isComposing = false,
  onComposingChange,
  onAddCard,
  getColumnActions,
  getCardActions,
  addLabel: ownAddLabel,
  hasHeaderAdd = false,
  paging = "scroll",
  renderColumnHeader,
  renderEmptyColumn,
  onOpenCard,
  getCover,
  renderCard,
  renderCardParts,
  openId,
  children,
  className,
  ...props
}: KanbanColumnProps<Item>) {
  const board = useKanbanPart("KanbanColumn", ownBoard)
  const { getId, getCardKey, isFiltered, labels } = board
  const { fit, bottomInset } = useKanbanFrame()
  const surface = React.use(KanbanSurfaceContext)
  const toMark = usePaletteMark()
  const [editing, setEditing] =
    React.useState<KanbanColumnState<Item>["editing"]>(null)
  const addLabel = ownAddLabel ?? labels.newCard
  const isCollapsed = board.view.collapsedColumns?.includes(column.id) ?? false
  const page = board.pages?.get(column.id)
  const isLoading =
    page?.isLoading ||
    (board.isPaged && !page && board.columns.some(({ id }) => id === column.id))
  const count =
    laneId === null && !board.lanes?.length
      ? (board.totals.get(column.id) ?? items.length)
      : items.length
  // Until the first page lands, the column can't know how many it holds.
  const isCounting =
    !!isLoading && items.length === 0 && page?.total === undefined
  const activeId = drag?.activeId ?? null
  const target =
    drag?.target?.columnId === column.id && drag.target.laneId === laneId
      ? drag.target
      : null
  const blocked = target ? (drag?.blocked ?? null) : null
  const dragged = activeId === null ? undefined : board.byId.get(activeId)
  // A sorted board opens no slot, unless the app lets its cards be reordered.
  const isSorted =
    !!board.view.sort?.length &&
    !(
      target &&
      dragged !== undefined &&
      board.canRunCommand("move", {
        item: dragged,
        ...getKanbanCardPlace(board, dragged),
        source: "drag",
      })
    )
  const slot = isSorted || blocked !== null ? null : (target?.index ?? null)
  const listState = React.useMemo(
    () => [board, activeId, slot, openId],
    [board, activeId, slot, openId]
  )
  const hasMore =
    !isLoading &&
    page !== undefined &&
    page.error === undefined &&
    page.nextCursor !== null
  const isLoadingMore = !!isLoading && items.length > 0
  const adding = {
    column,
    laneId,
    end: "end" as const,
    startAdding: onAddCard
      ? () => onAddCard(column.id, laneId)
      : board.canCreate && onComposingChange
        ? () => onComposingChange(true)
        : undefined,
  }
  const isAddable = board.canRunCommand("add-card", adding)
  const canAdd = isAddable && !isLoading
  const add = () => {
    board.runCommand("add-card", { ...adding, source: "button" })
  }
  const isTinted =
    board.view.colorColumns && column.color && column.color !== "gray"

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
      blocked ??
      (target && isSorted
        ? labels.sortedBy(
            board.properties.find(
              ({ id }) => id === board.view.sort?.[0]?.propertyId
            )?.name
          )
        : null),
    isBlocked: blocked !== null,
    editing,
    setEditing,
    addLabel,
    add: isAddable ? add : undefined,
    hasHeaderAdd,
    isLoading: !!isLoading,
    actions: getColumnActions?.(column) ?? [],
  }

  // Over a picture a column ends where its cards do. The list keeps the full
  // height, to scroll and to drop on, and only what's drawn under it is short.
  const [headerHeight, setHeaderHeight] = React.useState(0)
  const [contentHeight, setContentHeight] = React.useState(0)
  const listRef = React.useRef<LegendListRef>(null)
  const tint = isTinted && column.color && (
    <View
      pointerEvents="none"
      className="absolute inset-0"
      style={{ backgroundColor: toMark(column.color), opacity: 0.13 }}
    />
  )
  return (
    <View
      {...props}
      ref={(node) =>
        drag?.register(JSON.stringify([column.id, laneId]), node, {
          columnId: column.id,
          laneId,
        })
      }
      collapsable={false}
      data-slot="kanban-column"
      data-drop-target={!!target && blocked === null}
      data-blocked={blocked !== null}
      data-fit={fit}
      data-surface={surface}
      className={cn("cn-kanban-column flex-col overflow-hidden", className)}
    >
      {surface === "solid" ? (
        <View
          pointerEvents="none"
          data-drop-target={!!target && blocked === null}
          className="cn-kanban-column-ground absolute inset-x-0 top-0 max-h-full overflow-hidden"
          style={{
            height: isCollapsed ? headerHeight : headerHeight + contentHeight,
          }}
        >
          {tint}
        </View>
      ) : (
        tint
      )}
      <KanbanColumnContext value={state}>
        <View
          onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
        >
          {renderColumnHeader ? (
            renderColumnHeader(state)
          ) : (
            <KanbanColumnHeader />
          )}
        </View>
        {!isCollapsed && (
          <View
            data-slot="kanban-column-body"
            data-fit={fit}
            className="cn-kanban-column-body"
            accessibilityState={{ busy: !!isLoading }}
          >
            {children ?? (
              <LegendList
                data={items}
                extraData={listState}
                recycleItems={false}
                accessibilityLabel={labels.cardsIn(column.name)}
                keyExtractor={(item) => getCardKey(getId(item))}
                estimatedItemSize={ESTIMATED_HEIGHT}
                ref={listRef}
                scrollEnabled={activeId === null}
                // iOS makes room for the keyboard and brings the composer over
                // it; each card written then pushes the composer down again.
                automaticallyAdjustKeyboardInsets
                onContentSizeChange={(_width, height) => {
                  setContentHeight(height)
                  if (isComposing && height > contentHeight) {
                    listRef.current?.getNativeScrollRef()?.scrollToEnd()
                  }
                }}
                contentContainerStyle={{ paddingBottom: bottomInset }}
                onEndReachedThreshold={0.6}
                onEndReached={
                  hasMore && paging === "scroll"
                    ? () => board.loadMore(column.id)
                    : undefined
                }
                renderItem={({ item, index }) => (
                  <KanbanCard
                    board={board}
                    item={item}
                    index={index}
                    siblings={page?.total ?? items.length}
                    column={column}
                    laneId={laneId}
                    drag={drag}
                    isDropTarget={slot === index}
                    getCardActions={getCardActions}
                    onOpenCard={onOpenCard}
                    getCover={getCover}
                    renderCard={renderCard}
                    renderCardParts={renderCardParts}
                    openId={openId}
                  />
                )}
                ListEmptyComponent={
                  isLoading ? (
                    <View
                      data-slot="kanban-column-loading"
                      accessibilityLabel={labels.loading}
                    >
                      <KanbanCardSkeleton />
                      <KanbanCardSkeleton isShort />
                      <KanbanCardSkeleton />
                    </View>
                  ) : (
                    // Without something here the list keeps its last card's
                    // height.
                    <View>
                      {page?.error === undefined &&
                        !target &&
                        (renderEmptyColumn ? (
                          renderEmptyColumn(state)
                        ) : (
                          <KanbanColumnEmpty />
                        ))}
                    </View>
                  )
                }
                ListFooterComponent={
                  <View>
                    {slot === items.length && (
                      <View
                        data-slot="kanban-drop-slot"
                        className="cn-kanban-drop-slot"
                      />
                    )}
                    {isLoadingMore && paging !== "button" && (
                      <KanbanCardSkeleton />
                    )}
                    {page?.error !== undefined && (
                      <View
                        data-slot="kanban-column-error"
                        className="cn-kanban-column-error items-center"
                      >
                        <Text
                          accessibilityRole="alert"
                          className="cn-kanban-column-message"
                        >
                          {items.length
                            ? labels.loadMoreFailed
                            : labels.loadFailed}
                        </Text>
                        <Button
                          size="sm"
                          variant="outline"
                          onPress={() => board.retry(column.id)}
                        >
                          {labels.tryAgain}
                        </Button>
                      </View>
                    )}
                    {(hasMore || isLoadingMore) && paging === "button" && (
                      <Button
                        variant="ghost"
                        loading={isLoadingMore}
                        className="cn-kanban-add justify-start"
                        onPress={() => board.loadMore(column.id)}
                      >
                        {labels.loadMore}
                      </Button>
                    )}
                    {isComposing ? (
                      <KanbanComposer
                        label={labels.addIn(addLabel, column.name)}
                        placeholder={labels.cardTitle}
                        onCreate={(title) => {
                          board.runCommand("add-card", {
                            ...adding,
                            value: title,
                            source: "key",
                          })
                        }}
                        onClose={() => onComposingChange?.(false)}
                      />
                    ) : (
                      canAdd &&
                      !hasMore && (
                        <Button
                          variant="ghost"
                          className="cn-kanban-add justify-start"
                          onPress={add}
                        >
                          <PlusIcon />
                          {addLabel}
                        </Button>
                      )
                    )}
                  </View>
                }
              />
            )}
          </View>
        )}
      </KanbanColumnContext>
    </View>
  )
}

/** A column's first line: what it is, how much is in it, and what to do. */
function KanbanColumnHeader({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { column } = useKanbanColumn()
  return (
    <View
      data-slot="kanban-column-header"
      className={cn("cn-kanban-column-header flex-row items-center", className)}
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
    </View>
  )
}

/**
 * The column's name, and the field two taps on it or its menu open. `children`
 * change the text.
 */
function KanbanColumnTitle({
  className,
  children,
}: {
  className?: string
  children?: React.ReactNode
}) {
  const { board, column, editing, setEditing } = useKanbanColumn()
  const rename = {
    column,
    source: "pointer" as const,
    startEditing: () => setEditing({ field: "name", isFromMenu: false }),
  }
  const taps = Gesture.Tap()
    .numberOfTaps(2)
    .enabled(board.canRunCommand("rename-column", rename))
    .onEnd((_, success) => {
      if (success) runOnJS(startRenaming)()
    })
  function startRenaming() {
    board.runCommand("rename-column", rename)
  }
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
  return (
    <GestureDetector gesture={taps}>
      <View collapsable={false} className="shrink">
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          className={cn("cn-kanban-column-title", className)}
        >
          {children ?? column.name}
        </Text>
      </View>
    </GestureDetector>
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
  const [muted] = useCSSVariable(["--muted-foreground"])
  const limit = getKanbanLimitState(column, count)
  const limitText =
    column.limit === undefined ? undefined : formatCount(column.limit)
  const text =
    isFiltered && !board.isManual
      ? labels.shownOf(formatCount(items.length), formatCount(count))
      : labels.cardCount(
          `${formatCount(count)}${isPartial ? "+" : ""}`,
          limitText
        )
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
          onCommit={(value) => {
            const next = value === "" ? null : Number(value)
            if (next === null || (Number.isInteger(next) && next >= 0))
              board.runCommand("limit-column", {
                column,
                value: next,
                source: "key",
              })
          }}
        />
      ) : isCounting ? (
        <Skeleton className="cn-kanban-count-skeleton" />
      ) : (
        <Text
          data-slot="kanban-column-count"
          data-limit={limit ?? "under"}
          accessibilityLabel={`${text} ${labels.countHint(limitText, limit === "over")}`}
          numberOfLines={1}
          className="cn-kanban-column-count shrink-0"
        >
          {text}
        </Text>
      )}
      {column.isLocked && (
        <View
          accessible
          accessibilityLabel={labels.locked}
          className="shrink-0"
        >
          <LockIcon size={14} color={String(muted)} />
        </View>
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
    <Text
      data-slot="kanban-column-hint"
      data-blocked={isBlocked}
      numberOfLines={1}
      className="cn-kanban-column-hint flex-1 text-right"
    >
      {hint}
    </Text>
  )
}

/** The column's menu, its add button, and what you put before them. */
function KanbanColumnActions({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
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
    <View
      className={cn(
        "cn-kanban-column-actions shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      {children}
      {menu.some(({ items }) => items.length > 0) && (
        <KanbanSheetButton
          label={labels.columnOptions(column.name)}
          size="icon-xs"
          groups={menu}
        >
          <EllipsisIcon />
        </KanbanSheetButton>
      )}
      {/* While a page loads the button stays, so the menu beside it doesn't move. */}
      {hasHeaderAdd && add && (
        <Button
          size="icon-xs"
          variant="ghost"
          accessibilityLabel={labels.addIn(addLabel, column.name)}
          disabled={isLoading}
          onPress={() => add("end")}
        >
          <PlusIcon />
        </Button>
      )}
    </View>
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
  const field = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  React.useEffect(() => {
    // The keyboard can't rise while the sheet that asked for it is leaving.
    const timer = setTimeout(() => field.current?.focus(), isFromMenu ? 400 : 0)
    return () => clearTimeout(timer)
  }, [isFromMenu])
  return (
    <TextInput
      ref={field}
      data-slot="kanban-column-name"
      accessibilityLabel={label}
      defaultValue={initial}
      placeholder={placeholder}
      keyboardType={isNumeric ? "number-pad" : "default"}
      selectTextOnFocus
      submitBehavior="blurAndSubmit"
      selectionColorClassName="accent-primary"
      placeholderTextColorClassName="accent-muted-foreground"
      className={cn(
        "cn-kanban-header-field",
        isNumeric ? "w-20 shrink-0" : "flex-1"
      )}
      onEndEditing={(event) => {
        onCommit(event.nativeEvent.text.trim())
        onClose()
      }}
    />
  )
}

function KanbanCardSkeleton({ isShort = false }: { isShort?: boolean }) {
  return (
    <View data-slot="kanban-card-skeleton" className="cn-kanban-card-skeleton">
      <View className="cn-kanban-card-content">
        <View className="cn-kanban-card-head flex-row items-center">
          <Skeleton className="cn-kanban-skeleton-line w-1/4" />
        </View>
        <View className="flex-row items-center">
          <Skeleton
            className={cn(
              "cn-kanban-skeleton-line",
              isShort ? "w-3/5" : "flex-1"
            )}
          />
          <Text aria-hidden className="cn-kanban-skeleton-title w-0">
            {" "}
          </Text>
        </View>
        <View className="cn-kanban-card-properties flex-row items-center">
          <Skeleton className="cn-kanban-skeleton-chip w-14" />
          <Skeleton className="cn-kanban-skeleton-chip w-20" />
        </View>
      </View>
    </View>
  )
}

/**
 * What a column without cards says: nothing over its add button, unless a
 * filter leaves its cards out. `children` say something else, always.
 */
function KanbanColumnEmpty({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { board, isFiltered, add } = useKanbanColumn()
  const { labels } = board
  if (children === undefined && !isFiltered && add) return null
  return (
    <Text
      data-slot="kanban-column-empty"
      className={cn("cn-kanban-column-message", className)}
      {...props}
    >
      {children ?? (isFiltered ? labels.noMatches : labels.empty)}
    </Text>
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
