"use client"

// A card: what it is called, who has it, and the few values people decide by.
// It's drawn in pieces, so an app can change one and keep the rest.
// The whole card drags and its title opens it, so nothing on it needs a handle.
// Plain markup throughout, because a board draws hundreds.
import * as React from "react"
import { cn } from "cn"

import {
  type KanbanController,
  useKanbanPart,
} from "@/registry/bases/__base__/hooks/use-kanban"
import {
  getPropertyCover,
  hasPropertyValue,
  readPropertyFiles,
} from "@/registry/bases/__base__/lib/property-model"
import {
  getPropertyType,
  type PropertyDefinition,
} from "@/registry/bases/__base__/lib/property-types"
import { useBoardDragItem } from "@/registry/bases/__base__/lib/sortable"
import { PropertyValue } from "@/registry/bases/__base__/ui/property-value"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type KanbanCardRenderers<Item> = {
  onOpenCard?: (item: Item) => void
  /** A card's address, so its title is a link that opens in a new tab. */
  getHref?: (item: Item) => string | undefined
  /** A picture above the card, instead of the view's cover property. */
  getCover?: (item: Item) => string | undefined
  /** Replaces what the card holds. */
  renderCard?: (item: Item) => React.ReactNode
  /**
   * The card's pieces in an order of yours: `KanbanCardBadges`,
   * `KanbanCardTitle`, `KanbanCardDetails`, `KanbanCardFooter` and anything
   * else. Its link, menu, selection and dragging stay.
   */
  renderCardParts?: (item: Item) => React.ReactNode
  /** The card shown in the record view. */
  openId?: string | null
}

type KanbanCardProps<Item> = Omit<
  React.ComponentProps<"li">,
  "children" | "color"
> &
  KanbanCardRenderers<Item> & {
    /** The board around it, by default. */
    board?: KanbanController<Item>
    item: Item
    index: number
    siblings: number
    /** The one card Tab reaches; arrows move between the rest. */
    isTabStop?: boolean
    /** How far the card slides to make room for the one being dragged. */
    shift?: number
    isDragging?: boolean
    onMenu?: (id: string, point: { x: number; y: number }) => void
    onSelectRange?: (id: string) => void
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
    <img
      data-slot="kanban-card-cover"
      data-fit={fit}
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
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
  /** Whether it's the copy under the pointer, which nothing can be pressed on. */
  isOverlay: boolean
  /** Its address, when its title is a link. */
  href?: string
  /** What makes the title the card's own button; none on the overlay. */
  titleProps?: {
    "data-kanban-focus": ""
    tabIndex: number
    draggable: boolean
    onClick: (event: React.MouseEvent) => void
  }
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
}: React.ComponentProps<"div">) {
  const { fields, actions } = useKanbanCard()
  const isFirstLine = hasBadges(fields)
  if (!isFirstLine && !children) return null
  return (
    <div
      data-slot="kanban-card-head"
      className={cn("cn-kanban-card-head flex min-w-0 items-center", className)}
      {...props}
    >
      <span className="cn-kanban-card-key flex min-w-0 flex-1 items-center">
        {fields.keys.map((field) => (
          <KanbanCardField key={field.id} field={field} />
        ))}
      </span>
      {isFirstLine && actions}
      {children}
      {isFirstLine &&
        fields.people.map((field) => (
          <KanbanCardField key={field.id} field={field} />
        ))}
    </div>
  )
}

/**
 * What the card is called, and what opens it: its button or its link covers
 * the whole card. `children` change the text, not that.
 */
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
  const { board, item, fields, isOverlay, href, titleProps, actions } =
    useKanbanCard()
  const text = children ?? board.getTitle(item)
  const shared = {
    "data-slot": "kanban-card-title",
    className: cn("cn-kanban-card-title min-w-0 flex-1 text-start", className),
  }
  return (
    <div className="cn-kanban-card-line flex min-w-0 items-start">
      {isOverlay ? (
        <span {...shared}>{text}</span>
      ) : href ? (
        <a href={href} {...titleProps} {...shared}>
          {text}
        </a>
      ) : (
        <button type="button" {...titleProps} {...shared}>
          {text}
        </button>
      )}
      {(hasActions ?? !hasBadges(fields)) && actions}
      {(hasPeople ?? !hasBadges(fields)) &&
        fields.people.map((field) => (
          <KanbanCardField key={field.id} field={field} />
        ))}
    </div>
  )
}

/** The values people decide by, under the title. */
function KanbanCardDetails({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const { fields } = useKanbanCard()
  if (!fields.tags.length && !fields.meta.length && !children) return null
  return (
    <div
      data-slot="kanban-card-properties"
      className={cn(
        "cn-kanban-card-properties flex flex-wrap items-center",
        className
      )}
      {...props}
    >
      {fields.tags.map((field) => (
        <KanbanCardField key={field.id} field={field} />
      ))}
      {children}
      {fields.meta.length > 0 && (
        <span className="cn-kanban-card-meta ms-auto flex flex-wrap items-center">
          {fields.meta.map((field) => (
            <KanbanCardField key={field.id} field={field} />
          ))}
        </span>
      )}
    </div>
  )
}

/**
 * A line of yours at the card's foot. A press on it opens the card; buttons
 * and links in it answer for themselves.
 */
function KanbanCardFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="kanban-card-footer"
      className={cn(
        "cn-kanban-card-footer pointer-events-none relative flex min-w-0 items-center [&_:is(a,button,input)]:pointer-events-auto",
        className
      )}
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
  const { board, item, titleProps, isOverlay, actions } = card
  const picture =
    board.cover &&
    getPropertyCover(board.cover, board.getValue(item, board.cover.id))
  const cover = getCover?.(item) ?? picture?.thumbnail ?? picture?.url
  return (
    <KanbanCardContext value={card}>
      {cover && (
        <KanbanCardCover src={cover} fit={board.view.coverFit ?? "fill"} />
      )}
      {renderCard ? (
        <div className="cn-kanban-card-content relative flex min-w-0 flex-col">
          {!isOverlay && (
            <button
              type="button"
              data-slot="kanban-card-title"
              {...titleProps}
              aria-label={board.getTitle(item)}
              className="cn-kanban-card-hit absolute inset-0"
            />
          )}
          {renderCard(item)}
          <div data-over="" className="cn-kanban-card-actions absolute">
            {actions}
          </div>
        </div>
      ) : (
        <div className="cn-kanban-card-content flex min-w-0 flex-col">
          {renderCardParts ? (
            renderCardParts(item)
          ) : (
            <>
              <KanbanCardBadges />
              <KanbanCardTitle />
              <KanbanCardDetails />
            </>
          )}
        </div>
      )}
    </KanbanCardContext>
  )
}

function KanbanCard<Item>({
  board: ownBoard,
  item,
  index,
  siblings,
  onOpenCard,
  getHref,
  getCover,
  renderCard,
  renderCardParts,
  openId,
  isTabStop = true,
  shift = 0,
  isDragging,
  onMenu,
  onSelectRange,
  className,
  style,
  ref: measureRef,
  ...props
}: KanbanCardProps<Item>) {
  const board = useKanbanPart("KanbanCard", ownBoard)
  const id = board.getId(item)
  const title = board.getTitle(item)
  // What a drag would take: the cards picked with this one, or it alone.
  const isMovable = board.canRunCommand("move", { item })
  const { ref } = useBoardDragItem(id, !isMovable)
  const setRef = React.useCallback(
    (element: HTMLLIElement | null) => {
      ref(element)
      if (typeof measureRef === "function") measureRef(element)
      else if (measureRef) measureRef.current = element
    },
    [ref, measureRef]
  )
  const isSelected = board.selectedIds.has(id)
  const href = getHref?.(item)

  function handleClick(event: React.MouseEvent) {
    const pressed = { item, items: [item], source: "pointer" as const }
    const canSelect = () => board.canRunCommand("select", pressed)
    if (event.shiftKey && canSelect()) {
      event.preventDefault()
      onSelectRange?.(id)
      return
    }
    const isCommand = event.metaKey || event.ctrlKey
    if (isCommand && href) return
    if (isCommand && canSelect()) {
      event.preventDefault()
      board.runCommand("select", pressed)
      return
    }
    const hasOpened = board.runCommand("open", {
      ...pressed,
      openCard: onOpenCard && (() => onOpenCard(item)),
    })
    // Without a way to open it here, a link goes to its address.
    if (hasOpened || onOpenCard) event.preventDefault()
  }
  const card: KanbanCardState<Item> = {
    board,
    item,
    fields: getCardFields(board, item),
    isOverlay: false,
    href,
    titleProps: {
      "data-kanban-focus": "",
      tabIndex: isTabStop ? 0 : -1,
      draggable: false,
      onClick: handleClick,
    },
    actions: onMenu && (
      <button
        type="button"
        tabIndex={isTabStop ? 0 : -1}
        aria-label={board.labels.cardActions(title)}
        aria-haspopup="menu"
        className="cn-kanban-card-more relative inline-flex shrink-0 items-center justify-center"
        data-sortable-ignore=""
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          onMenu(id, { x: box.left, y: box.bottom })
        }}
      >
        <IconPlaceholder
          lucide="EllipsisIcon"
          tabler="IconDots"
          hugeicons="MoreHorizontalCircle01Icon"
          phosphor="DotsThreeIcon"
          remixicon="RiMoreLine"
        />
      </button>
    ),
  }

  return (
    <li
      {...props}
      ref={setRef}
      data-slot="kanban-card"
      data-kanban-index={index}
      data-kanban-id={id}
      data-selected={isSelected || undefined}
      data-open={id === openId || undefined}
      data-pending={board.pendingIds.has(id) || undefined}
      data-dragging={isDragging || undefined}
      data-movable={isMovable || undefined}
      aria-setsize={siblings}
      aria-posinset={index + 1}
      className={cn(
        "cn-kanban-card group/kanban-card relative min-w-0",
        className
      )}
      style={shift ? { ...style, transform: `translateY(${shift}px)` } : style}
    >
      <KanbanCardFace
        card={card}
        renderCard={renderCard}
        renderCardParts={renderCardParts}
        getCover={getCover}
      />
    </li>
  )
}

/** What follows the pointer: the card itself, with a count when several travel. */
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
    <div
      data-slot="kanban-drag-overlay"
      data-stacked={count > 1 || undefined}
      className="cn-kanban-drag-overlay pointer-events-none relative"
    >
      <div className="cn-kanban-card cn-kanban-card-lifted">
        <KanbanCardFace
          card={card}
          renderCard={renderCard}
          renderCardParts={renderCardParts}
          getCover={getCover}
        />
      </div>
      {count > 1 && (
        <span className="cn-kanban-drag-count absolute tabular-nums">
          {board.formatCount(count)}
        </span>
      )}
    </div>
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
