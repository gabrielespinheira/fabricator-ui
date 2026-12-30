// What people do to cards, kept as steps. A step makes its change with the ids
// cards have when it's drawn or sent, so one made while a new card waits for
// the server's id is about the right card once that arrives.

import {
  applyKanbanMove,
  insertKanbanItems,
  type KanbanChange,
  type KanbanChangeReason,
  type KanbanEdit,
  type KanbanPlacement,
} from "./kanban-model"

/** The server's id of each card first shown under one made here. */
type KanbanIds = ReadonlyMap<string, string>

const NO_KANBAN_IDS: KanbanIds = new Map()

/** Cards by the ids they have now. */
type KanbanNames<Item> = {
  resolve: (id: string) => string
  getId: (item: Item) => string
  /** A card under its own id; itself when it has it. */
  rename: (item: Item) => Item
}

/** Makes a change as it is now. */
type KanbanStep<Item> = (names: KanbanNames<Item>) => KanbanChange<Item>

type KanbanUndone = NonNullable<KanbanChange<never>["undoes"]>

function writeId<Item>(item: Item, id: string): Item {
  return { ...item, id }
}

/**
 * Reads cards by the ids they have now. A card keeps its first id in the app's
 * list until the app writes the server's, so it answers to both; `setId`
 * writes it on the card, and `item.id` is written without it.
 */
function createKanbanNames<Item>(
  ids: KanbanIds,
  getId: (item: Item) => string,
  setId: (item: Item, id: string) => Item = writeId
): KanbanNames<Item> {
  const resolve = (id: string) => ids.get(id) ?? id
  if (ids.size === 0) return { resolve, getId, rename: (item) => item }
  return {
    resolve,
    getId: (item) => resolve(getId(item)),
    rename: (item) => {
      const id = ids.get(getId(item))
      if (id === undefined) return item
      const renamed = setId(item, id)
      // A card that keeps its id somewhere we don't know of stays as it is.
      return getId(renamed) === id ? renamed : item
    },
  }
}

/** The same list when every card in it has its own id. */
function renameKanbanItems<Item>(
  items: readonly Item[],
  { rename }: KanbanNames<Item>
): readonly Item[] {
  const renamed = items.map(rename)
  return renamed.some((item, index) => item !== items[index]) ? renamed : items
}

function renamePlacement<Item>(
  placement: KanbanPlacement,
  { resolve }: KanbanNames<Item>
): KanbanPlacement {
  const { afterId, beforeId } = placement
  return {
    ...placement,
    afterId: afterId === null ? null : resolve(afterId),
    beforeId: beforeId === null ? null : resolve(beforeId),
  }
}

type StepBase<Item> = {
  id: string
  /** The cards as the change leaves them. */
  items: readonly Item[]
}

type MoveTo<Item> = (item: Item, placement: KanbanPlacement) => Item

function createMoveStep<Item>({
  id,
  cardIds,
  items,
  placement,
  moveTo,
}: StepBase<Item> & {
  cardIds: readonly string[]
  placement: KanbanPlacement
  moveTo: MoveTo<Item>
}): KanbanStep<Item> {
  return (names) => {
    const ids = cardIds.map(names.resolve)
    const place = renamePlacement(placement, names)
    return {
      id,
      reason: "move",
      cardIds: ids,
      placement: place,
      items: items.map(names.rename),
      apply: (rows) =>
        applyKanbanMove(
          renameKanbanItems(rows, names),
          ids,
          place,
          names.getId,
          moveTo
        ),
    }
  }
}

/** Puts cards back where each one was. */
function createReturnStep<Item>({
  id,
  items,
  places,
  moveTo,
  undoes,
}: StepBase<Item> & {
  places: readonly { id: string; placement: KanbanPlacement }[]
  moveTo: MoveTo<Item>
  undoes: KanbanUndone
}): KanbanStep<Item> {
  return (names) => {
    const placements = places.map((entry) => ({
      id: names.resolve(entry.id),
      placement: renamePlacement(entry.placement, names),
    }))
    return {
      id,
      reason: "undo",
      cardIds: placements.map((entry) => entry.id),
      placements,
      items: items.map(names.rename),
      undoes,
      apply: (rows) =>
        placements.reduce(
          (result, entry) =>
            applyKanbanMove(
              result,
              [entry.id],
              entry.placement,
              names.getId,
              moveTo
            ),
          [...renameKanbanItems(rows, names)]
        ),
    }
  }
}

function createEditStep<Item>({
  id,
  items,
  edits,
  setValue,
  undoes,
}: StepBase<Item> & {
  edits: readonly KanbanEdit[]
  setValue: (item: Item, propertyId: string, value: unknown) => Item
  undoes?: KanbanUndone
}): KanbanStep<Item> {
  return (names) => {
    const own = edits.map((edit) => ({
      ...edit,
      cardId: names.resolve(edit.cardId),
    }))
    const byCard = groupEdits(own)
    return {
      id,
      reason: undoes ? "undo" : "edit",
      cardIds: [...byCard.keys()],
      items: items.map(names.rename),
      edits: own,
      ...(undoes ? { undoes } : {}),
      apply: (rows) =>
        renameKanbanItems(rows, names).map((item) =>
          (byCard.get(names.getId(item)) ?? []).reduce(
            (result, { propertyId, value }) =>
              setValue(result, propertyId, value),
            item
          )
        ),
    }
  }
}

function groupEdits(edits: readonly KanbanEdit[]) {
  const groups = new Map<string, KanbanEdit[]>()
  for (const edit of edits) {
    const group = groups.get(edit.cardId)
    if (group) group.push(edit)
    else groups.set(edit.cardId, [edit])
  }
  return groups
}

/** The same edits, back to what each value was. */
function reverseKanbanEdits(edits: readonly KanbanEdit[]): KanbanEdit[] {
  return edits.map(({ previous, value, ...edit }) => ({
    ...edit,
    previous: value,
    value: previous,
  }))
}

/** Adds cards, each at a place of its own. */
function createInsertStep<Item>({
  id,
  reason,
  cards,
}: {
  id: string
  reason: Extract<KanbanChangeReason, "create" | "duplicate">
  cards: readonly { id: string; item: Item; placement: KanbanPlacement }[]
}): KanbanStep<Item> {
  return (names) => {
    const own = cards.map((card) => ({
      id: names.resolve(card.id),
      item: names.rename(card.item),
      placement: renamePlacement(card.placement, names),
    }))
    const [first] = own
    return {
      id,
      reason,
      cardIds: own.map((card) => card.id),
      ...(first && own.length === 1
        ? { placement: first.placement }
        : {
            placements: own.map((card) => ({
              id: card.id,
              placement: card.placement,
            })),
          }),
      items: own.map((card) => card.item),
      apply: (rows) =>
        own.reduce(
          (result, { item, placement }) =>
            insertKanbanItems(result, [item], placement, names.getId),
          [...renameKanbanItems(rows, names)]
        ),
    }
  }
}

/** Takes cards off the board: deleted, archived, or added and then undone. */
function createRemoveStep<Item>({
  id,
  reason,
  cardIds,
  items,
  undoes,
}: StepBase<Item> & {
  reason: Extract<KanbanChangeReason, "archive" | "delete" | "undo">
  cardIds: readonly string[]
  undoes?: KanbanUndone
}): KanbanStep<Item> {
  return (names) => {
    const ids = cardIds.map(names.resolve)
    const gone = new Set(ids)
    return {
      id,
      reason,
      cardIds: ids,
      items: items.map(names.rename),
      ...(undoes ? { undoes } : {}),
      apply: (rows) =>
        renameKanbanItems(rows, names).filter(
          (item) => !gone.has(names.getId(item))
        ),
    }
  }
}

type RestoredCard<Item> = {
  id: string
  item: Item
  /** Its place in the whole list. */
  index: number
  placement: KanbanPlacement
  /** Its column's cards when it left, itself included, in order. */
  peers: readonly string[]
}

/**
 * Brings cards back beside the ones that were around them, wherever those went
 * in the list since. One whose column emptied goes by its place in the list.
 */
function createRestoreStep<Item>({
  id,
  cards,
  isPeer,
  undoes,
}: {
  id: string
  cards: readonly RestoredCard<Item>[]
  /** Whether two cards are in the same column and lane. */
  isPeer: (item: Item, other: Item) => boolean
  undoes: KanbanUndone
}): KanbanStep<Item> {
  const inOrder = [...cards].sort((left, right) => left.index - right.index)
  return (names) => {
    const getPlace = (rows: readonly Item[], card: RestoredCard<Item>) => {
      const places = new Map(
        rows.flatMap((row, index) =>
          isPeer(row, card.item) ? [[names.getId(row), index]] : []
        )
      )
      const peers = card.peers.map(names.resolve)
      const at = peers.indexOf(names.resolve(card.id))
      const above = peers.slice(0, at).findLast((peer) => places.has(peer))
      if (above !== undefined) return (places.get(above) ?? 0) + 1
      const below = peers.slice(at + 1).find((peer) => places.has(peer))
      return below === undefined
        ? card.index
        : (places.get(below) ?? card.index)
    }
    return {
      id,
      reason: "undo",
      cardIds: cards.map((card) => names.resolve(card.id)),
      placements: cards.map((card) => ({
        id: names.resolve(card.id),
        placement: renamePlacement(card.placement, names),
      })),
      items: cards.map((card) => names.rename(card.item)),
      undoes,
      apply: (rows) =>
        inOrder.reduce(
          (result, card) => {
            const own = names.resolve(card.id)
            if (result.some((entry) => names.getId(entry) === own))
              return result
            const index = getPlace(result, card)
            return [
              ...result.slice(0, index),
              names.rename(card.item),
              ...result.slice(index),
            ]
          },
          [...renameKanbanItems(rows, names)]
        ),
    }
  }
}

export {
  createEditStep,
  createInsertStep,
  createKanbanNames,
  createMoveStep,
  createRemoveStep,
  createRestoreStep,
  createReturnStep,
  NO_KANBAN_IDS,
  renameKanbanItems,
  reverseKanbanEdits,
  type KanbanIds,
  type KanbanNames,
  type KanbanStep,
}
