// Kanban on a phone and a tablet: the website's controller, commands and words.
// `KanbanRoot` holds them, the parts below draw them, and `Kanban` is those
// parts put together. A menu is a sheet, a hold picks a card up, and a phone
// shows one column with the next at its edge.
import * as React from "react"
import {
  ChevronDownIcon,
  ChevronRightIcon,
  PlusIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native"

import {
  type KanbanController,
  type KanbanOptions,
  KanbanProvider,
  splitKanbanOptions,
  useKanban,
  useKanbanBoardGroups,
  useKanbanContext,
  useKanbanPart,
} from "@/registry/fabricator/shared/hooks/use-kanban"
import {
  getKanbanCardPlace,
  type KanbanCommandDetails,
} from "@/registry/fabricator/shared/hooks/use-kanban-commands"
import { KANBAN_LABELS } from "@/registry/fabricator/shared/lib/kanban-labels"
import {
  LocaleProvider,
  translate,
} from "@/registry/fabricator/shared/lib/locale"
import type { ControlMenuItem as KanbanMenuItem } from "@/registry/native/lib/control-sheet"
import {
  KanbanNativeDragOverlay,
  type KanbanNativeDropTarget,
  useKanbanDrag,
} from "@/registry/native/lib/kanban-drag"
import {
  KanbanFrameContext,
  type KanbanSurface,
  KanbanSurfaceContext,
  useKanbanFrame,
} from "@/registry/native/lib/kanban-frame"
import { Button } from "@/registry/native/ui/button"
import { Input } from "@/registry/native/ui/input"
import {
  KanbanCardOverlay,
  type KanbanCardRenderers,
} from "@/registry/native/ui/kanban-card"
import {
  KanbanColumn,
  type KanbanColumnProps,
} from "@/registry/native/ui/kanban-column"
import {
  KanbanFloats,
  KanbanNotices,
  KanbanSelectionBar,
} from "@/registry/native/ui/kanban-messages"
import { KanbanToolbar } from "@/registry/native/ui/kanban-toolbar"
import { PropertyMark } from "@/registry/native/ui/properties"
import { Text } from "@/registry/native/ui/text"

// A column's edge and the next one's start, so a phone always shows there is more.
const PEEK = 56
const COLUMN_WIDTH = 304
const COLUMN_GAP = 12

type KanbanBoardProps<Item> = React.ComponentProps<typeof View> &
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
    getCardActions?: (item: Item) => readonly KanbanMenuItem[]
    /**
     * What the columns stand on. `wash` tints the page behind them; `solid`
     * covers it, no taller than its cards, for a board over a picture.
     */
    surface?: KanbanSurface
  }

type KanbanFrameProps = {
  className?: string
  /** What the board is called, for a screen reader. */
  label?: string
  /** `fill` takes the height it is given; columns scroll inside it. */
  fit?: "content" | "fill"
  /**
   * Room kept free at the foot, in points, for something of yours that floats
   * there: the last cards and the messages stay clear of it.
   */
  bottomInset?: number
}

type KanbanProps<Item> = KanbanOptions<Item> &
  KanbanFrameProps &
  Omit<
    KanbanBoardProps<Item>,
    "board" | "children" | keyof React.ComponentProps<typeof View>
  > & {
    children?: (board: KanbanController<Item>) => React.ReactNode
    renderToolbar?: (board: KanbanController<Item>) => React.ReactNode
  }

type KanbanRootProps<Item> = KanbanFrameProps &
  Omit<React.ComponentProps<typeof View>, "children"> & {
    children?: React.ReactNode
  } & (
    | (KanbanOptions<Item> & { board?: undefined })
    /** A board made with `useKanban`, for an app that needs it outside. */
    | { board: KanbanController<Item> }
  )

/**
 * The board without a look: its cards, its commands and its words, for the
 * parts inside it. It draws none of them by itself.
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
  bottomInset = 0,
  className,
  children,
  ...props
}: Extract<KanbanRootProps<Item>, { board: KanbanController<Item> }>) {
  const { announcement, labels } = board
  const frame = React.useMemo(() => ({ fit, bottomInset }), [fit, bottomInset])
  // The words of this board reach every part in it, an app's own included.
  const words = React.useMemo(
    () => [translate(KANBAN_LABELS, labels)],
    [labels]
  )
  React.useEffect(() => {
    if (announcement) AccessibilityInfo.announceForAccessibility(announcement)
  }, [announcement])
  return (
    <LocaleProvider locale={board.locale} labels={words}>
      <KanbanProvider board={board}>
        <KanbanFrameContext value={frame}>
          <View
            accessibilityLabel={label ?? labels.board}
            data-slot="kanban"
            data-fit={fit}
            className={cn("cn-kanban flex-col", className)}
            {...props}
          >
            {children}
          </View>
        </KanbanFrameContext>
      </KanbanProvider>
    </LocaleProvider>
  )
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
  children,
  className,
  onLayout,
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
  getCover,
  renderCard,
  renderCardParts,
  openId,
  ...props
}: KanbanBoardProps<Item>) {
  const board = useKanbanPart("KanbanBoard", ownBoard)
  const { composing, labels } = board
  const { fit } = useKanbanFrame()
  const window = useWindowDimensions()
  // The room the board is given, which a panel or a card makes less than the
  // window's.
  const [room, setRoom] = React.useState<number | null>(null)
  const width = room ?? window.width
  const isPhone = width < 640
  const columnWidth = isPhone
    ? Math.min(COLUMN_WIDTH, width - PEEK)
    : COLUMN_WIDTH
  const { hidden, visible, laneGroups, hasLanes } = useKanbanBoardGroups(board)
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
    target: KanbanNativeDropTarget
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
  const drag = useKanbanDrag(
    (id, target) => {
      board.runCommand("move", getDrop(id, target))
    },
    (id, target) =>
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
  )
  const dragged = drag.activeId ? board.byId.get(drag.activeId) : undefined
  return (
    <KanbanSurfaceContext value={surface}>
      <View
        {...props}
        onLayout={(event) => {
          setRoom(event.nativeEvent.layout.width)
          onLayout?.(event)
        }}
        data-slot="kanban-board"
        data-fit={fit}
        className="cn-kanban-board relative"
      >
        <ScrollView
          ref={drag.scroller}
          horizontal
          scrollEnabled={!drag.activeId}
          snapToInterval={isPhone ? columnWidth + COLUMN_GAP : undefined}
          // One column a swipe, however fast.
          disableIntervalMomentum={isPhone}
          decelerationRate={isPhone ? "fast" : "normal"}
          showsHorizontalScrollIndicator={false}
          onScroll={(event) => {
            drag.scrollOffset.current = event.nativeEvent.contentOffset.x
          }}
          scrollEventThrottle={16}
          // The board fills its parent only when asked: in a page that scrolls,
          // growing makes it screens taller than its cards.
          className={fit === "fill" ? undefined : "grow-0"}
          // Padding scrolls with the columns, as it does on the website, so they
          // reach the screen's edge.
          contentContainerClassName={cn(
            fit === "fill" && "min-h-full",
            className
          )}
        >
          {children ?? (
            <View data-fit={fit} className="cn-kanban-lanes flex-col">
              {!visible.length && !hidden.length && (
                <Text className="cn-kanban-column-message">
                  {labels.noColumns}
                </Text>
              )}
              {laneGroups.map((lane) => {
                const { groups, count } = lane
                if (hasLanes && lane.id === null && count === 0) return null
                const key = lane.id ?? ""
                const isCollapsed =
                  hasLanes && !!board.view.collapsedLanes?.includes(key)
                return (
                  <View
                    key={key}
                    data-slot="kanban-lane"
                    data-fit={fit}
                    className="cn-kanban-lane flex-col data-[fit=fill]:flex-1"
                  >
                    {hasLanes && (
                      <Pressable
                        accessibilityRole="button"
                        aria-expanded={!isCollapsed}
                        className="cn-kanban-lane-title flex-row items-center self-start"
                        onPress={() => {
                          const collapsed = board.view.collapsedLanes ?? []
                          board.setView({
                            ...board.view,
                            collapsedLanes: isCollapsed
                              ? collapsed.filter((id) => id !== key)
                              : [...collapsed, key],
                          })
                        }}
                      >
                        <View data-slot="kanban-lane-chevron">
                          {isCollapsed ? (
                            <ChevronRightIcon size={16} />
                          ) : (
                            <ChevronDownIcon size={16} />
                          )}
                        </View>
                        <Text className="cn-kanban-lane-text">{lane.name}</Text>
                        <Text className="cn-kanban-column-count">
                          {board.formatCount(count)}
                        </Text>
                      </Pressable>
                    )}
                    <View
                      data-fit={fit}
                      className="cn-kanban-track flex-row items-stretch data-[fit=fill]:flex-1"
                      style={[
                        { gap: COLUMN_GAP },
                        isCollapsed ? { display: "none" } : undefined,
                      ]}
                    >
                      {groups.map(({ column, items }) => (
                        <KanbanColumn
                          key={column.id}
                          board={board}
                          column={column}
                          laneId={lane.id}
                          items={items}
                          style={{ width: columnWidth }}
                          drag={drag}
                          isComposing={
                            composing?.columnId === column.id &&
                            composing.laneId === lane.id
                          }
                          onComposingChange={(isComposing) => {
                            if (isComposing)
                              board.startAdding(column.id, lane.id, "end")
                            else board.stopAdding()
                          }}
                          onAddCard={onAddCard}
                          getColumnActions={getColumnActions}
                          getCardActions={getCardActions}
                          addLabel={addLabel}
                          hasHeaderAdd={hasHeaderAdd}
                          paging={paging}
                          renderColumnHeader={renderColumnHeader}
                          renderEmptyColumn={renderEmptyColumn}
                          onOpenCard={onOpenCard}
                          getCover={getCover}
                          renderCard={renderCard}
                          renderCardParts={renderCardParts}
                          openId={openId}
                        />
                      ))}
                      {!hasLanes && <KanbanEnd board={board} hidden={hidden} />}
                    </View>
                  </View>
                )
              })}
            </View>
          )}
        </ScrollView>
        <KanbanNativeDragOverlay drag={drag} width={columnWidth - 16}>
          {dragged !== undefined && (
            <KanbanCardOverlay
              board={board}
              item={dragged}
              count={getItems(board.getId(dragged)).length}
              getCover={getCover}
              renderCard={renderCard}
              renderCardParts={renderCardParts}
            />
          )}
        </KanbanNativeDragOverlay>
      </View>
    </KanbanSurfaceContext>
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
  const surface = React.use(KanbanSurfaceContext)
  const canAdd = board.getCommand("add-column") !== undefined
  const showable = hidden.filter(({ column }) =>
    board.canRunCommand("hide-column", { column, value: false })
  )
  if (!canAdd && !showable.length) return null
  return (
    <View
      data-slot="kanban-end"
      data-surface={surface}
      className="cn-kanban-end flex-col"
    >
      {canAdd && <KanbanColumnCreate board={board} />}
      {showable.length > 0 && (
        <KanbanHiddenColumns board={board} hidden={showable} />
      )}
    </View>
  )
}

/** Columns left out of the view, one tap from coming back. */
function KanbanHiddenColumns<Item>({
  board,
  hidden,
}: {
  board: KanbanController<Item>
  hidden: KanbanController<Item>["groups"]
}) {
  const { labels } = board
  return (
    <View
      data-slot="kanban-hidden-columns"
      accessibilityLabel={labels.hiddenColumns}
      className="cn-kanban-hidden"
    >
      <Text className="cn-kanban-hidden-label">{labels.hidden}</Text>
      {hidden.map(({ column, items }) => (
        <Button
          key={column.id}
          variant="ghost"
          accessibilityLabel={labels.showColumn(column.name)}
          className="cn-kanban-hidden-item justify-start"
          onPress={() =>
            board.runCommand("hide-column", {
              column,
              value: false,
              source: "button",
            })
          }
        >
          <PropertyMark mark={column} />
          <Text numberOfLines={1} className="cn-kanban-view-text flex-1">
            {column.name}
          </Text>
          <Text className="cn-kanban-column-count">
            {board.formatCount(board.totals.get(column.id) ?? items.length)}
          </Text>
        </Button>
      ))}
    </View>
  )
}

function KanbanColumnCreate<Item>({
  board,
}: {
  board: KanbanController<Item>
}) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [name, setName] = React.useState("")
  const { labels } = board
  const adding = board.getCommand("add-column")
  function commit() {
    const text = name.trim()
    setIsOpen(false)
    setName("")
    if (text) board.runCommand("add-column", { value: text, source: "key" })
  }
  return (
    <View data-slot="kanban-column-create" className="cn-kanban-column-create">
      {isOpen ? (
        <Input
          autoFocus
          accessibilityLabel={labels.newColumnName}
          placeholder={labels.columnName}
          value={name}
          onChangeText={setName}
          onBlur={commit}
        />
      ) : (
        <Button
          variant="ghost"
          className="cn-kanban-column-add justify-start"
          disabled={!adding?.canRun}
          onPress={() =>
            board.runCommand("add-column", {
              source: "button",
              startAdding: () => setIsOpen(true),
            })
          }
        >
          <PlusIcon size={16} />
          {adding?.label ?? labels.addColumn}
        </Button>
      )}
    </View>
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
} from "@/registry/native/ui/kanban-card"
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
} from "@/registry/native/ui/kanban-column"
export {
  KanbanFloats,
  KanbanNotices,
  KanbanSelectionBar,
} from "@/registry/native/ui/kanban-messages"
export {
  KanbanFilter,
  KanbanGroup,
  KanbanSearch,
  KanbanSort,
  KanbanToolbar,
  KanbanViewOptions,
} from "@/registry/native/ui/kanban-toolbar"
export {
  KANBAN_LABELS,
  type KanbanLabels,
} from "@/registry/fabricator/shared/lib/kanban-labels"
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
} from "@/registry/fabricator/shared/hooks/use-kanban"
export type {
  KanbanCommand,
  KanbanCommandContext,
  KanbanCommandDetails,
  KanbanCommands,
  KanbanCommandSource,
  KanbanCommandSurface,
} from "@/registry/fabricator/shared/hooks/use-kanban-commands"
export type {
  KanbanChange,
  KanbanChangeReason,
  KanbanColumn as KanbanColumnDefinition,
  KanbanEdit,
  KanbanLane,
  KanbanLoader,
  KanbanPage,
  KanbanPlacement,
} from "@/registry/fabricator/shared/lib/kanban-model"
export type {
  ControlMenuGroup as KanbanMenuGroup,
  ControlMenuItem as KanbanMenuItem,
} from "@/registry/native/lib/control-sheet"
