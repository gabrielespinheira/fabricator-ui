// One card: what it shows, a tap that opens or picks it, the sheet of its
// commands, and the hold that lifts it. `renderCardParts` lays out its parts.
import * as React from "react"
import { EllipsisIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Image, Pressable, View } from "react-native"

import {
  type KanbanController,
  useKanbanPart,
} from "@/registry/fabricator/shared/hooks/use-kanban"
import type { KanbanColumn as KanbanColumnDefinition } from "@/registry/fabricator/shared/lib/kanban-model"
import {
  getPropertyCover,
  hasPropertyValue,
  readPropertyFiles,
} from "@/registry/fabricator/shared/lib/property-model"
import {
  getPropertyType,
  type PropertyDefinition,
} from "@/registry/fabricator/shared/lib/property-types"
import {
  type ControlMenuItem,
  ControlSheet,
} from "@/registry/native/lib/control-sheet"
import {
  KanbanDragArea,
  type KanbanNativeDrag,
} from "@/registry/native/lib/kanban-drag"
import { Button } from "@/registry/native/ui/button"
import { getKanbanCardGroups } from "@/registry/native/ui/kanban-actions"
import { PropertyValue } from "@/registry/native/ui/properties"
import { Text } from "@/registry/native/ui/text"

type KanbanCardRenderers<Item> = {
  onOpenCard?: (item: Item) => void
  /** A picture above the card. */
  getCover?: (item: Item) => string | undefined
  /** Replaces what the card holds. */
  renderCard?: (item: Item) => React.ReactNode
  /**
   * Lays out the card's parts: `KanbanCardBadges`, `KanbanCardTitle`,
   * `KanbanCardDetails`, `KanbanCardFooter` and any of yours.
   */
  renderCardParts?: (item: Item) => React.ReactNode
  /** The card shown in the record view. */
  openId?: string | null
}

type KanbanCardProps<Item> = Omit<
  React.ComponentProps<typeof View>,
  "children"
> &
  KanbanCardRenderers<Item> & {
    /** The board around it, by default. */
    board?: KanbanController<Item>
    item: Item
    index: number
    siblings: number
    column: KanbanColumnDefinition
    laneId: string | null
    isDropTarget?: boolean
    drag?: KanbanNativeDrag
    getCardActions?: (item: Item) => readonly ControlMenuItem[]
  }

/** The values a card shows, by where they sit on it. Empty ones are left out. */
function getCardFields<Item>(board: KanbanController<Item>, item: Item) {
  const getPlacement = ({ type }: PropertyDefinition) =>
    getPropertyType(type, board.types).placement ?? "tags"
  const shown = board.properties.filter((field) => {
    const value = board.getValue(item, field.id)
    // A lone picture already covers the card; counting it says nothing more.
    const isCoverOnly =
      field.id === board.cover?.id && readPropertyFiles(value).length === 1
    return (
      board.isOnCard(field) &&
      !isCoverOnly &&
      hasPropertyValue(field, value, board.types)
    )
  })
  return {
    keys: shown.filter(({ type }) => type === "key"),
    people: shown.filter(
      (field) => getPlacement(field) === "head" && field.type !== "key"
    ),
    tags: shown.filter((field) => getPlacement(field) === "tags"),
    meta: shown.filter((field) => getPlacement(field) === "meta"),
  }
}

/** A card's picture. One that doesn't load leaves the card as it would be without. */
function KanbanCardCover({ src, fit }: { src: string; fit: "fill" | "fit" }) {
  const [failed, setFailed] = React.useState<string | null>(null)
  if (failed === src) return null
  return (
    <Image
      accessible={false}
      data-slot="kanban-card-cover"
      source={{ uri: src }}
      resizeMode={fit === "fit" ? "contain" : "cover"}
      className="cn-kanban-card-cover w-full"
      onError={() => setFailed(src)}
    />
  )
}

// MARK: The card around a part

type KanbanCardState<Item> = {
  board: KanbanController<Item>
  item: Item
  /** Its values, by where they sit on the card. Empty ones are left out. */
  fields: ReturnType<typeof getCardFields<Item>>
  /** Whether it's the copy under the finger, which nothing can be tapped on. */
  isOverlay: boolean
  /** The button that opens its menu. */
  actions?: React.ReactNode
}

// A context can't know the cards of the board in it: each reader names its own.
const KanbanCardContext = React.createContext<unknown>(null)

/** The card around a part of it, or around a component of yours. */
function useKanbanCard<Item = unknown>(): KanbanCardState<Item> {
  const card = React.use(KanbanCardContext)
  if (!card)
    throw new Error("A card's part must be drawn by its `renderCardParts`.")
  // Only `KanbanCardFace` writes it, with a card.
  return card as KanbanCardState<Item>
}

/** Faces alone don't earn a line of their own: they end the title's. */
function hasBadges({ keys }: KanbanCardState<unknown>["fields"]) {
  return keys.length > 0
}

function KanbanCardField({ field }: { field: PropertyDefinition }) {
  const { board, item } = useKanbanCard()
  return (
    <PropertyValue
      variant="card"
      property={field}
      value={board.getValue(item, field.id)}
    />
  )
}

/**
 * The card's first line: its key, its menu, and whose it is. A card without a
 * key has no such line, and its title ends with the menu and the faces.
 */
function KanbanCardBadges({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { fields, actions } = useKanbanCard()
  const isFirstLine = hasBadges(fields)
  if (!isFirstLine && !children) return null
  return (
    <View
      data-slot="kanban-card-head"
      className={cn("cn-kanban-card-head flex-row items-center", className)}
      {...props}
    >
      <View className="cn-kanban-card-key flex-1 flex-row">
        {fields.keys.map((field) => (
          <KanbanCardField key={field.id} field={field} />
        ))}
      </View>
      {isFirstLine && actions}
      {children}
      {isFirstLine &&
        fields.people.map((field) => (
          <KanbanCardField key={field.id} field={field} />
        ))}
    </View>
  )
}

/** What the card is called. A tap anywhere on the card opens it. */
function KanbanCardTitle({
  hasActions,
  hasPeople,
  className,
  children,
}: {
  /** The menu's button beside it: by default when the card has no key. */
  hasActions?: boolean
  /** Whose it is, beside it: by default when the card has no key. */
  hasPeople?: boolean
  className?: string
  children?: React.ReactNode
}) {
  const { board, item, fields, actions } = useKanbanCard()
  const hasButton = hasActions ?? !hasBadges(fields)
  const people = (hasPeople ?? !hasBadges(fields)) ? fields.people : []
  const title = (
    <Text
      data-slot="kanban-card-title"
      numberOfLines={3}
      className={cn("cn-kanban-card-title shrink grow", className)}
    >
      {children ?? board.getTitle(item)}
    </Text>
  )
  if (!hasButton && !people.length) return title
  return (
    <View className="cn-kanban-card-line flex-row items-start">
      {title}
      {hasButton && actions}
      {people.length > 0 && (
        <View className="shrink-0 flex-row items-center">
          {people.map((field) => (
            <KanbanCardField key={field.id} field={field} />
          ))}
        </View>
      )}
    </View>
  )
}

/** The values people decide by, under the title. */
function KanbanCardDetails({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { fields } = useKanbanCard()
  if (!fields.tags.length && !fields.meta.length && !children) return null
  return (
    <View
      data-slot="kanban-card-properties"
      className={cn(
        "cn-kanban-card-properties flex-row flex-wrap items-center",
        className
      )}
      {...props}
    >
      {fields.tags.map((field) => (
        <KanbanCardField key={field.id} field={field} />
      ))}
      {children}
      {fields.meta.length > 0 && (
        <View className="cn-kanban-card-meta grow flex-row flex-wrap items-center justify-end">
          {fields.meta.map((field) => (
            <KanbanCardField key={field.id} field={field} />
          ))}
        </View>
      )}
    </View>
  )
}

/**
 * A line of yours at the card's foot. A tap on it opens the card; buttons in it
 * answer for themselves.
 */
function KanbanCardFooter({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="kanban-card-footer"
      className={cn("cn-kanban-card-footer flex-row items-center", className)}
      {...props}
    />
  )
}

function KanbanCardFace<Item>({
  card,
  renderCard,
  renderCardParts,
  getCover,
}: Pick<
  KanbanCardRenderers<Item>,
  "renderCard" | "renderCardParts" | "getCover"
> & {
  card: KanbanCardState<Item>
}) {
  const { board, item } = card
  const picture =
    board.cover &&
    getPropertyCover(board.cover, board.getValue(item, board.cover.id))
  const cover = getCover?.(item) ?? picture?.thumbnail ?? picture?.url
  return (
    <KanbanCardContext value={card}>
      {cover && (
        <KanbanCardCover src={cover} fit={board.view.coverFit ?? "fill"} />
      )}
      <View className="cn-kanban-card-content">
        {renderCard ? (
          renderCard(item)
        ) : renderCardParts ? (
          renderCardParts(item)
        ) : (
          <>
            <KanbanCardBadges />
            <KanbanCardTitle />
            <KanbanCardDetails />
          </>
        )}
      </View>
    </KanbanCardContext>
  )
}

function KanbanCard<Item>({
  board: ownBoard,
  item,
  column,
  index,
  siblings,
  laneId,
  onOpenCard,
  getCover,
  renderCard,
  renderCardParts,
  openId,
  getCardActions,
  className,
  isDropTarget = false,
  drag,
  ...props
}: KanbanCardProps<Item>) {
  const board = useKanbanPart("KanbanCard", ownBoard)
  const { labels, formatCount } = board
  const [isMenuOpen, setIsMenuOpen] = React.useState(false)
  const id = board.getId(item)
  const title = board.getTitle(item)
  const pressed = {
    item,
    items: [item],
    source: "pointer" as const,
    openCard: onOpenCard && (() => onOpenCard(item)),
  }
  const canOpen = board.canRunCommand("open", pressed)
  // With some picked, a tap picks one more or lets go of it.
  const isSelecting =
    board.selectedIds.size > 0 && board.canRunCommand("select", pressed)
  const hasMenu =
    board.getCommands("card-menu", pressed).length > 0 || !!getCardActions
  const card: KanbanCardState<Item> = {
    board,
    item,
    fields: getCardFields(board, item),
    isOverlay: false,
    actions: hasMenu && (
      <Button
        size="icon-xs"
        variant="ghost"
        accessibilityLabel={labels.cardActions(title)}
        className="cn-kanban-card-more"
        onPress={() => setIsMenuOpen(true)}
      >
        <EllipsisIcon />
      </Button>
    ),
  }
  const face = (
    <View
      {...props}
      ref={(node) =>
        drag?.register(
          JSON.stringify([id, column.id, laneId]),
          node,
          { columnId: column.id, laneId },
          index
        )
      }
      collapsable={false}
      data-slot="kanban-card"
      data-selected={board.selectedIds.has(id)}
      data-open={id === openId}
      data-pending={board.pendingIds.has(id)}
      data-dragging={drag?.activeId === id}
      className={cn("cn-kanban-card overflow-hidden", className)}
    >
      <Pressable
        accessibilityRole={canOpen ? "button" : undefined}
        accessibilityLabel={title}
        accessibilityHint={labels.cardPosition(
          formatCount(index + 1),
          formatCount(siblings)
        )}
        accessibilityActions={
          hasMenu ? [{ name: "longpress", label: labels.actions }] : []
        }
        onAccessibilityAction={() => setIsMenuOpen(true)}
        disabled={!canOpen && !isSelecting}
        className="cn-kanban-card-press"
        onPress={() => {
          board.runCommand(isSelecting ? "select" : "open", pressed)
        }}
      >
        <KanbanCardFace
          card={card}
          getCover={getCover}
          renderCard={renderCard}
          renderCardParts={renderCardParts}
        />
      </Pressable>
    </View>
  )
  return (
    <View className="cn-kanban-card-slot">
      {isDropTarget && (
        <View data-slot="kanban-drop-slot" className="cn-kanban-drop-slot" />
      )}
      {drag ? (
        <KanbanDragArea
          drag={drag}
          id={id}
          disabled={!board.canRunCommand("move", { item })}
        >
          {face}
        </KanbanDragArea>
      ) : (
        face
      )}
      <ControlSheet
        open={isMenuOpen}
        onOpenChange={setIsMenuOpen}
        label={title}
        groups={
          isMenuOpen
            ? getKanbanCardGroups(board, id, {
                onOpen: pressed.openCard,
                extra: getCardActions?.(item),
              })
            : []
        }
      />
    </View>
  )
}

/** What follows the finger: the card itself, with a count when several travel. */
function KanbanCardOverlay<Item>({
  board,
  item,
  count,
  renderCard,
  renderCardParts,
  getCover,
}: Pick<
  KanbanCardProps<Item>,
  "item" | "renderCard" | "renderCardParts" | "getCover"
> & {
  board: KanbanController<Item>
  count: number
}) {
  const card: KanbanCardState<Item> = {
    board,
    item,
    fields: getCardFields(board, item),
    isOverlay: true,
  }
  return (
    <View className="cn-kanban-card-lifted">
      <KanbanCardFace
        card={card}
        renderCard={renderCard}
        renderCardParts={renderCardParts}
        getCover={getCover}
      />
      {count > 1 && (
        <View className="cn-kanban-drag-count absolute items-center justify-center">
          <Text className="cn-kanban-drag-count-text">
            {board.formatCount(count)}
          </Text>
        </View>
      )}
    </View>
  )
}

export {
  KanbanCard,
  KanbanCardBadges,
  KanbanCardDetails,
  KanbanCardFooter,
  KanbanCardOverlay,
  KanbanCardTitle,
  useKanbanCard,
  type KanbanCardProps,
  type KanbanCardRenderers,
  type KanbanCardState,
}
