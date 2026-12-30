"use client"

// What a person can do on a board, as one list of commands. A card's menu, a
// column's menu, the bar over picked cards, the keys, a drag and an app's own
// buttons all run them, so turning one off or replacing it changes every
// route.
import * as React from "react"

import {
  type CommandApi,
  useCommandList,
} from "@/registry/bases/__base__/hooks/use-command-list"
import type { KanbanController } from "@/registry/bases/__base__/hooks/use-kanban"
import {
  type Command,
  type CommandChanges,
  type CommandPatch,
} from "@/registry/bases/__base__/lib/command-set"
import {
  formatKanbanCount,
  type KanbanLabels,
} from "@/registry/bases/__base__/lib/kanban-labels"
import {
  type KanbanChange,
  type KanbanColumn,
  renameKanbanColumn,
} from "@/registry/bases/__base__/lib/kanban-model"
import {
  isChoiceProperty,
  type PropertyDefinition,
} from "@/registry/bases/__base__/lib/property-model"
import { createTemporaryId } from "@/registry/bases/__base__/lib/saved-ids"

/** What asked for it: a press, a drag, a key, a menu, a button or code. */
type KanbanCommandSource =
  "pointer" | "drag" | "key" | "menu" | "button" | "code"

/**
 * Where a command shows, by the names in its `surfaces`. A name of your own
 * works too, read with `getCommands`.
 */
type KanbanCommandSurface = "card-menu" | "selection-bar" | "column-menu"

type KanbanCommandContext<Item = unknown> = {
  /** The board, with everything it can do and its other commands. */
  board: KanbanController<Item>
  /** The card it's about, from its menu, a press, a drag or a key. */
  item?: Item
  /**
   * Every card it would act on: the picked ones when `item` is one of them or
   * there is none, else `item` alone. For a column, the cards in it.
   */
  items: readonly Item[]
  /** The column it's about, or the one cards would move to. */
  column?: KanbanColumn
  /** The lane cards would move to, or a new one starts in. */
  laneId?: string | null
  /** Where: a card's place in its column, or a column's among the others. */
  index?: number
  /** Which end of a column a new card goes to. */
  end?: "start" | "end"
  /** The property `edit` writes. */
  property?: PropertyDefinition
  /**
   * The new value: a title for `add-card`, a property's for `edit`, a name, a
   * color or a limit for a column, whether to pick, collapse or hide, the
   * words to `search`. Undefined asks for it, as a menu's Rename does.
   */
  value?: unknown
  /** A range (Shift-click): the column's cards it runs through, in order. */
  range?: readonly string[]
  /** The change `undo` takes back; the last one when unset. */
  change?: KanbanChange<Item>
  /** What our `open` does: the board's `onOpenCard`. */
  openCard?: () => void
  /** Asks for a new card or column where it will live. */
  startAdding?: () => void
  /** Asks for a column's name or limit in its header. */
  startEditing?: () => void
  /** What our `search` does without words: goes to the field. */
  focusSearch?: () => void
  source: KanbanCommandSource
  surface?: string
}

/** What `runCommand` takes beside an id. */
type KanbanCommandDetails<Item = unknown> = Partial<
  Omit<KanbanCommandContext<Item>, "board">
>

type KanbanCommand<Item = unknown> = Command<KanbanCommandContext<Item>>

type Context<Item> = KanbanCommandContext<Item>
type On<Item, Key extends keyof Context<Item>> =
  | false
  | CommandPatch<
      Context<Item> & { [Name in Key]-?: NonNullable<Context<Item>[Name]> }
    >
type OnBoard<Item> = false | CommandPatch<Context<Item>>
type OnColumn<Item> = On<Item, "column">

/**
 * Off, on and the named commands, as an index signature needs them: it has to
 * take every named id too. Written this way and not as a union of their types,
 * TypeScript still knows what an added command is told without an annotation.
 */
type NamedPatch = {
  label?: string | object
  items?: object
  isShown?: object
  canRun?: object
  isActive?: object
  run?: object
  valueOf(): boolean | object
}

type KanbanCommandPatches<Item> = {
  readonly open?: On<Item, "item">
  readonly move?: OnBoard<Item>
  readonly edit?: OnBoard<Item>
  readonly "move-to-top"?: OnBoard<Item>
  readonly "move-to-bottom"?: OnBoard<Item>
  readonly "move-up"?: On<Item, "item">
  readonly "move-down"?: On<Item, "item">
  readonly "move-left"?: On<Item, "item">
  readonly "move-right"?: On<Item, "item">
  readonly duplicate?: OnBoard<Item>
  readonly select?: OnBoard<Item>
  readonly "select-all"?: OnBoard<Item>
  readonly "clear-selection"?: OnBoard<Item>
  /** Off until it's here: `true`, or an object that changes it too. */
  readonly archive?: true | OnBoard<Item>
  readonly delete?: OnBoard<Item>
  readonly undo?: OnBoard<Item>
  readonly search?: OnBoard<Item>
  readonly "add-card"?: OnBoard<Item>
  readonly "add-column"?: OnBoard<Item>
  readonly "rename-column"?: OnColumn<Item>
  readonly "color-column"?: OnColumn<Item>
  readonly "limit-column"?: OnColumn<Item>
  readonly "reorder-column"?: OnColumn<Item>
  readonly "move-column-left"?: OnColumn<Item>
  readonly "move-column-right"?: OnColumn<Item>
  readonly "collapse-column"?: OnColumn<Item>
  readonly "hide-column"?: OnColumn<Item>
  readonly "delete-column"?: OnColumn<Item>
} & {
  /** A command of the app's own. */
  readonly [id: string]: CommandPatch<Context<Item>> | NamedPatch
}

/**
 * Changes what people can do. By id: `false` turns a command off, an object
 * changes part of it, and an id we don't have adds one. A function gets the
 * whole list, to reorder it.
 */
type KanbanCommands<Item = unknown> =
  | ((defaults: KanbanCommand<Item>[]) => readonly KanbanCommand<Item>[])
  | KanbanCommandPatches<Item>

type KanbanCommandApi<Item = unknown> = CommandApi<
  KanbanCommandContext<Item>,
  KanbanCommandDetails<Item>
>

// MARK: What they do

/** The properties a card's menu and the selection bar set: the choices. */
function getKanbanEditableProperties<Item>(
  board: Pick<KanbanController<Item>, "properties" | "types" | "groupBy">
) {
  return board.properties.filter(
    (property) =>
      isChoiceProperty(property, board.types) &&
      !property.isReadOnly &&
      property.id !== board.groupBy
  )
}

/** Where a card is: its column, its lane and its place among the cards there. */
function getKanbanCardPlace<Item>(board: KanbanController<Item>, item: Item) {
  const id = board.getId(item)
  const group = board.groups.find(({ items }) =>
    items.some((entry) => board.getId(entry) === id)
  )
  if (!group) return undefined
  const laneId = board.getLaneId?.(item) ?? null
  const items = group.items.filter(
    (entry) => (board.getLaneId?.(entry) ?? null) === laneId
  )
  return {
    column: group.column,
    laneId,
    index: items.findIndex((entry) => board.getId(entry) === id),
    count: items.length,
  }
}

function isSorted<Item>({ board }: Context<Item>) {
  return !!board.view.sort?.length
}

/** What a board does by itself, in the order its menus show it. */
function createKanbanCommands<Item>(
  labels: KanbanLabels,
  { isArchiveOn }: { isArchiveOn: boolean }
): KanbanCommand<Item>[] {
  type Own = Context<Item>
  const hasCards = ({ board, items }: Own) =>
    board.isMutable && items.length > 0
  const getIds = ({ board, items }: Own) => items.map(board.getId)
  const canMove = ({ board, item, items }: Own) =>
    board.canRunCommand("move", { item, items })

  // --- A card's place ---
  const moveToEnd = (end: "start" | "end") => ({
    surfaces: ["card-menu"],
    group: "order",
    isShown: (context: Own) =>
      context.item !== undefined && !isSorted(context) && canMove(context),
    run: ({ board, item, items, source }: Own) => {
      const place =
        item === undefined ? undefined : getKanbanCardPlace(board, item)
      if (place)
        board.runCommand("move", {
          item,
          items,
          column: place.column,
          laneId: place.laneId,
          index: end === "start" ? 0 : place.count,
          source,
        })
    },
  })
  /** Where one step takes a card: up, down, or into the column beside it. */
  const getStep = (
    { board, item }: Own,
    step: "up" | "down" | "left" | "right"
  ) => {
    const place =
      item === undefined ? undefined : getKanbanCardPlace(board, item)
    if (!place) return undefined
    const { laneId, index, count } = place
    if (step === "up")
      return index > 0
        ? { column: place.column, laneId, index: index - 1 }
        : undefined
    if (step === "down")
      return index < count - 1
        ? { column: place.column, laneId, index: index + 2 }
        : undefined
    const columns = board.groups
      .map(({ column }) => column)
      .filter(({ id }) => !board.view.hiddenColumns?.includes(id))
    const at = columns.findIndex(({ id }) => id === place.column.id)
    const column = columns[at + (step === "right" ? 1 : -1)]
    return column && { column, laneId, index: 0 }
  }
  const moveBy = (step: Parameters<typeof getStep>[1]) => ({
    shortcut: `alt+shift+${step}`,
    // The one card that has focus moves, picked with others or not.
    isShown: ({ board, item }: Own) =>
      item !== undefined &&
      board.canRunCommand("move", { item, items: [item] }),
    canRun: (context: Own) => {
      const { board, item } = context
      const target = getStep(context, step)
      return (
        item !== undefined &&
        target !== undefined &&
        board.canRunCommand("move", { item, items: [item], ...target })
      )
    },
    run: (context: Own) => {
      const { board, item, source } = context
      const target = getStep(context, step)
      if (item !== undefined && target)
        board.runCommand("move", { item, items: [item], ...target, source })
    },
  })

  // --- A column ---
  const canManage = ({ board, column }: Own) =>
    !!board.onColumnsChange &&
    column !== undefined &&
    board.columns.some(({ id }) => id === column.id)
  const manage = {
    surfaces: ["column-menu"],
    group: "manage",
    isShown: canManage,
  }
  const change = ({ board, column }: Own, patch: Partial<KanbanColumn>) =>
    board.onColumnsChange?.(
      board.columns.map((entry) =>
        entry.id === column?.id ? { ...entry, ...patch } : entry
      )
    )
  const moveColumnBy = (step: -1 | 1) => ({
    ...manage,
    isShown: (context: Own) =>
      canManage(context) &&
      context.board.getCommand("reorder-column", {
        column: context.column,
      }) !== undefined,
    canRun: ({ board, column }: Own) => {
      const index =
        board.columns.findIndex(({ id }) => id === column?.id) + step
      return (
        index >= 0 &&
        index < board.columns.length &&
        board.canRunCommand("reorder-column", { column, index })
      )
    },
    run: ({ board, column, source }: Own) => {
      const index =
        board.columns.findIndex(({ id }) => id === column?.id) + step
      board.runCommand("reorder-column", { column, index, source })
    },
  })
  /** An id in one of the view's lists, or out of it. */
  const setListed = (
    { board, column }: Own,
    list: "hiddenColumns" | "collapsedColumns",
    isListed: boolean
  ) => {
    if (!column) return
    const others = (board.view[list] ?? []).filter((id) => id !== column.id)
    board.setView({
      ...board.view,
      [list]: isListed ? [...others, column.id] : others,
    })
  }
  const isCollapsed = ({ board, column }: Own) =>
    column !== undefined && !!board.view.collapsedColumns?.includes(column.id)

  return [
    {
      id: "open",
      label: labels.open,
      shortcut: "enter",
      surfaces: ["card-menu"],
      group: "open",
      isShown: ({ items, openCard }) => !!openCard && items.length === 1,
      run: ({ openCard }) => openCard?.(),
    },
    {
      id: "move",
      label: labels.moveTo,
      surfaces: ["card-menu", "selection-bar"],
      group: "edit",
      isShown: hasCards,
      // A sorted board has no order of its own to put a card in.
      canRun: (context) => {
        const { board, items, column, laneId = null } = context
        if (!column || !isSorted(context)) return true
        return !items.every((item) => {
          const place = getKanbanCardPlace(board, item)
          return place?.column.id === column.id && place.laneId === laneId
        })
      },
      run: (context) => {
        const { board, items, column, laneId, index } = context
        if (!column || items.length === 0) return false
        const lane =
          laneId === undefined && items[0] !== undefined
            ? (board.getLaneId?.(items[0]) ?? null)
            : (laneId ?? null)
        const end = board.groups.find((group) => group.column.id === column.id)
          ?.items.length
        return board.move(getIds(context), column.id, index ?? end ?? 0, lane, {
          isAnyOrder: true,
        })
      },
    },
    {
      id: "edit",
      label: labels.edit,
      surfaces: ["card-menu", "selection-bar"],
      group: "edit",
      isShown: (context) =>
        hasCards(context) &&
        (context.property
          ? !context.property.isReadOnly
          : getKanbanEditableProperties(context.board).length > 0),
      run: (context) => {
        const { board, property, value } = context
        if (property) board.setValue(getIds(context), property.id, value)
      },
    },
    { id: "move-to-top", label: labels.moveToTop, ...moveToEnd("start") },
    { id: "move-to-bottom", label: labels.moveToBottom, ...moveToEnd("end") },
    { id: "move-up", label: labels.moveUp, ...moveBy("up") },
    { id: "move-down", label: labels.moveDown, ...moveBy("down") },
    { id: "move-left", label: labels.moveLeft, ...moveBy("left") },
    { id: "move-right", label: labels.moveRight, ...moveBy("right") },
    {
      id: "duplicate",
      label: labels.duplicate,
      shortcut: "mod+d",
      surfaces: ["card-menu"],
      group: "order",
      isShown: (context) => hasCards(context) && context.board.canDuplicate,
      run: (context) => {
        context.board.duplicate(getIds(context))
      },
    },
    {
      id: "select",
      label: ({ board, item }) =>
        item !== undefined && board.selectedIds.has(board.getId(item))
          ? labels.deselect
          : labels.select,
      shortcut: "x",
      surfaces: ["card-menu"],
      group: "order",
      isShown: hasCards,
      run: ({ board, item, items, range, value }) => {
        if (range && item !== undefined)
          board.extendSelection(board.getId(item), range)
        else if (value === undefined && item !== undefined)
          board.toggleSelection(board.getId(item))
        else board.setSelected(items.map(board.getId), value !== false)
      },
    },
    {
      id: "select-all",
      label: labels.selectAll,
      shortcut: "mod+a",
      isShown: ({ board, item }) =>
        item !== undefined && board.canRunCommand("select", { item }),
      run: ({ board, item }) => {
        const place =
          item === undefined ? undefined : getKanbanCardPlace(board, item)
        const group = board.groups.find(
          ({ column }) => column.id === place?.column.id
        )
        if (group) board.select(group.items.map(board.getId))
      },
    },
    {
      id: "archive",
      label: ({ board, items, surface }) =>
        surface !== "selection-bar" && items.length > 1
          ? labels.archiveCards(formatKanbanCount(items.length, board.locale))
          : labels.archive,
      surfaces: ["card-menu", "selection-bar"],
      group: "danger",
      isShown: (context) => isArchiveOn && hasCards(context),
      run: (context) => {
        context.board.archive(getIds(context))
      },
    },
    {
      id: "delete",
      label: ({ board, items, surface }) =>
        surface !== "selection-bar" && items.length > 1
          ? labels.deleteCards(formatKanbanCount(items.length, board.locale))
          : labels.delete,
      shortcut: ["backspace", "delete"],
      surfaces: ["card-menu", "selection-bar"],
      group: "danger",
      variant: "destructive",
      isShown: (context) =>
        hasCards(context) && getIds(context).every(context.board.canDelete),
      run: (context) => context.board.remove(getIds(context)),
    },
    {
      id: "clear-selection",
      label: labels.clearSelection,
      shortcut: "escape",
      canRun: ({ board }) => board.selectedIds.size > 0,
      run: ({ board }) => board.clearSelection(),
    },
    {
      id: "undo",
      label: labels.undo,
      shortcut: "mod+z",
      canRun: ({ board }) => board.undo !== undefined,
      run: ({ board, change }) => board.undo?.(change?.id),
    },
    {
      id: "search",
      label: labels.search,
      shortcut: "/",
      canRun: ({ value, focusSearch }) =>
        value !== undefined || focusSearch !== undefined,
      run: ({ board, value, focusSearch }) => {
        if (typeof value === "string")
          board.setView({ ...board.view, search: value })
        else focusSearch?.()
      },
    },

    {
      id: "add-card",
      label: labels.newCard,
      shortcut: "c",
      isShown: ({ board, column, startAdding }) =>
        !column?.isLocked && (board.canCreate || startAdding !== undefined),
      canRun: ({ column, startAdding }) =>
        column !== undefined || startAdding !== undefined,
      run: ({ board, column, laneId = null, end = "end", ...context }) => {
        const { value, startAdding } = context
        if (typeof value === "string") {
          if (column) board.create(value, column.id, laneId, end)
        } else if (startAdding) startAdding()
        else if (column) board.startAdding(column.id, laneId, end)
      },
    },
    {
      id: "rename-column",
      label: labels.rename,
      ...manage,
      run: ({ board, column, value, startEditing }) => {
        if (typeof value !== "string") return startEditing?.()
        const next =
          column && renameKanbanColumn(board.columns, column.id, value)
        if (next) board.onColumnsChange?.(next)
      },
    },
    {
      id: "color-column",
      label: labels.color,
      ...manage,
      run: (context) => {
        const { value } = context
        if (typeof value === "string") change(context, { color: value })
      },
    },
    {
      id: "limit-column",
      label: ({ column }) =>
        column?.limit === undefined ? labels.setLimit : labels.changeLimit,
      ...manage,
      run: (context) => {
        const { value, startEditing } = context
        if (typeof value === "number") change(context, { limit: value })
        else if (value === null) change(context, { limit: undefined })
        else startEditing?.()
      },
    },
    {
      id: "reorder-column",
      label: labels.moveColumn,
      isShown: canManage,
      run: ({ board, column, index }) => {
        const columns = [...board.columns]
        const from = columns.findIndex(({ id }) => id === column?.id)
        const [entry] = from < 0 ? [] : columns.splice(from, 1)
        if (!entry || index === undefined) return
        columns.splice(index, 0, entry)
        board.onColumnsChange?.(columns)
      },
    },
    {
      id: "move-column-left",
      label: labels.moveColumnLeft,
      ...moveColumnBy(-1),
    },
    {
      id: "move-column-right",
      label: labels.moveColumnRight,
      ...moveColumnBy(1),
    },
    {
      id: "collapse-column",
      label: (context) =>
        isCollapsed(context) ? labels.expand : labels.collapse,
      surfaces: ["column-menu"],
      group: "view",
      isShown: ({ column }) => column !== undefined,
      run: (context) =>
        setListed(
          context,
          "collapsedColumns",
          typeof context.value === "boolean"
            ? context.value
            : !isCollapsed(context)
        ),
    },
    {
      id: "hide-column",
      label: labels.hideColumn,
      surfaces: ["column-menu"],
      group: "view",
      isShown: ({ column }) => column !== undefined,
      run: (context) =>
        setListed(context, "hiddenColumns", context.value !== false),
    },
    {
      id: "add-column",
      label: labels.addColumn,
      isShown: ({ board }) => !!board.onColumnsChange,
      run: ({ board, value, startAdding }) => {
        if (typeof value !== "string") return startAdding?.()
        const name = value.trim()
        if (name)
          board.onColumnsChange?.([
            ...board.columns,
            { id: createTemporaryId("column"), name, color: "gray" },
          ])
      },
    },
    {
      id: "delete-column",
      // An app that says where the cards go lets it run on any column.
      label: ({ board, column }) =>
        board.canRunCommand("delete-column", { column })
          ? labels.deleteColumn
          : labels.deleteWhenEmpty,
      surfaces: ["column-menu"],
      group: "danger",
      variant: "destructive",
      isShown: canManage,
      canRun: ({ board, column }) =>
        column !== undefined && board.isColumnEmpty(column.id),
      run: ({ board, column }) =>
        board.onColumnsChange?.(
          board.columns.filter(({ id }) => id !== column?.id)
        ),
    },
  ]
}

/** The commands of a board, with an app's changes in them. */
function useKanbanCommands<Item>({
  labels,
  commands,
  toContext,
}: {
  labels: KanbanLabels
  commands?: KanbanCommands<Item>
  toContext: (
    details?: KanbanCommandDetails<Item>
  ) => KanbanCommandContext<Item>
}): KanbanCommandApi<Item> {
  // Naming it turns it on, so no board gains an action by updating.
  const isArchiveOn = typeof commands === "object" && !!commands.archive
  const defaults = React.useMemo(
    () => createKanbanCommands<Item>(labels, { isArchiveOn }),
    [isArchiveOn, labels]
  )
  const changes = React.useMemo(
    () =>
      typeof commands === "object" && commands.archive === true
        ? { ...commands, archive: {} }
        : commands,
    [commands]
  )
  return useCommandList<KanbanCommandContext<Item>, KanbanCommandDetails<Item>>(
    defaults,
    // Known ids have stricter contexts than the list, which asks for less.
    changes as CommandChanges<KanbanCommandContext<Item>> | undefined,
    toContext
  )
}

export {
  getKanbanCardPlace,
  getKanbanEditableProperties,
  useKanbanCommands,
  type KanbanCommand,
  type KanbanCommandApi,
  type KanbanCommandContext,
  type KanbanCommandDetails,
  type KanbanCommands,
  type KanbanCommandSource,
  type KanbanCommandSurface,
}
