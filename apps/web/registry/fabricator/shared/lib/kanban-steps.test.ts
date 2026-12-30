import { describe, expect, it } from "vitest"

import {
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
} from "./kanban-steps"

type Card = { id: string; title: string; column: string }

const cards: Card[] = [
  { id: "a", title: "Alpha", column: "todo" },
  { id: "b", title: "Beta", column: "todo" },
  { id: "c", title: "Gamma", column: "done" },
]
const [alpha, beta] = cards as [Card, Card, Card]
const getId = ({ id }: Card) => id
const own = createKanbanNames(NO_KANBAN_IDS, getId)
/** After the server called the card shown as `temporary` by its own id. */
const named = (temporary: string, saved: string) =>
  createKanbanNames(new Map([[temporary, saved]]), getId)
const moveTo = (card: Card, { columnId }: { columnId: string }): Card => ({
  ...card,
  column: columnId,
})
const setValue = (card: Card, id: string, value: unknown): Card => ({
  ...card,
  [id]: value,
})
const end = {
  columnId: "done",
  laneId: null,
  afterId: "c",
  beforeId: null,
  isEndLoaded: true,
}
const place = (afterId: string | null, beforeId: string | null) => ({
  columnId: "todo",
  laneId: null,
  afterId,
  beforeId,
  isEndLoaded: true,
})
const isPeer = (card: Card, other: Card) => card.column === other.column

describe("a card's server id", () => {
  it("is answered to beside the one it was shown under", () => {
    const names = named("a", "s-1")
    expect(names.resolve("a")).toBe("s-1")
    expect(names.getId(alpha)).toBe("s-1")
    expect(names.rename(alpha)).toEqual({ ...alpha, id: "s-1" })
    expect(names.rename(beta)).toBe(beta)
  })

  it("is written by the app when it keeps ids elsewhere", () => {
    type Row = { key: string }
    const names = createKanbanNames<Row>(
      new Map([["a", "s-1"]]),
      ({ key }) => key,
      (_row, key) => ({ key })
    )
    expect(names.rename({ key: "a" })).toEqual({ key: "s-1" })
    // Without it the row stays as it is, and is still found by either id.
    const unwritten = createKanbanNames<Row>(
      new Map([["a", "s-1"]]),
      ({ key }) => key
    )
    expect(unwritten.rename({ key: "a" })).toEqual({ key: "a" })
    expect(unwritten.getId({ key: "a" })).toBe("s-1")
  })

  it("keeps the list as it is when no card changes", () => {
    expect(renameKanbanItems(cards, own)).toBe(cards)
    expect(renameKanbanItems(cards, named("x", "s-9"))).toBe(cards)
  })
})

describe("steps", () => {
  it("made before the server answered are about the same card after", () => {
    const rename = createEditStep({
      id: "2",
      items: [{ ...alpha, title: "Alpha 2" }],
      edits: [
        {
          cardId: "a",
          propertyId: "title",
          previous: "Alpha",
          value: "Alpha 2",
        },
      ],
      setValue,
    })
    const change = rename(named("a", "s-1"))
    expect(change.cardIds).toEqual(["s-1"])
    expect(change.edits).toEqual([
      {
        cardId: "s-1",
        propertyId: "title",
        previous: "Alpha",
        value: "Alpha 2",
      },
    ])
    expect(change.items).toEqual([{ ...alpha, id: "s-1", title: "Alpha 2" }])
    // The app wrote the server's id, or hasn't yet: both are found.
    for (const id of ["a", "s-1"])
      expect(change.apply([{ ...alpha, id }, beta])).toEqual([
        { ...alpha, id: "s-1", title: "Alpha 2" },
        beta,
      ])
  })

  it("move cards and put each back where it was", () => {
    const move = createMoveStep({
      id: "1",
      cardIds: ["a", "b"],
      items: [alpha, beta].map((card) => moveTo(card, end)),
      placement: end,
      moveTo,
    })(own)
    expect(move.reason).toBe("move")
    const moved = move.apply(cards)
    expect(moved.map(({ id, column }) => `${id} ${column}`)).toEqual([
      "c done",
      "a done",
      "b done",
    ])
    const back = createReturnStep({
      id: "2",
      items: [alpha, beta],
      places: [
        {
          id: "a",
          placement: place(null, "b"),
        },
        {
          id: "b",
          placement: place("a", null),
        },
      ],
      moveTo,
      undoes: { id: "1", reason: "move" },
    })(own)
    expect(back).toMatchObject({
      reason: "undo",
      undoes: { id: "1", reason: "move" },
    })
    expect(
      back
        .apply(moved)
        .filter(({ column }) => column === "todo")
        .map(getId)
    ).toEqual(["a", "b"])
  })

  it("insert once, take away and bring back in place", () => {
    const card: Card = { id: "n", title: "New", column: "done" }
    const insert = createInsertStep({
      id: "1",
      reason: "create",
      cards: [{ id: "n", item: card, placement: end }],
    })(own)
    expect(insert).toMatchObject({ reason: "create", cardIds: ["n"] })
    const added = insert.apply(cards)
    expect(added.map(getId)).toEqual(["a", "b", "c", "n"])
    // A realtime list can have it already.
    expect(insert.apply(added).map(getId)).toEqual(["a", "b", "c", "n"])

    const taken = createRemoveStep({
      id: "2",
      reason: "archive",
      cardIds: ["b"],
      items: [beta],
    })(own)
    expect(taken).toMatchObject({ reason: "archive", items: [beta] })
    const left = taken.apply(cards)
    expect(left.map(getId)).toEqual(["a", "c"])
    const back = createRestoreStep({
      id: "3",
      cards: [
        {
          id: "b",
          item: beta,
          index: 1,
          placement: place("a", null),
          peers: ["a", "b"],
        },
      ],
      isPeer,
      undoes: { id: "2", reason: "archive" },
    })(own)
    expect(back.apply(left).map(getId)).toEqual(["a", "b", "c"])
  })

  it("bring cards back beside the ones still in their column", () => {
    const rows = ["a", "b", "c", "d"].map((id) => ({
      id,
      title: id,
      column: "todo",
    }))
    const peers = rows.map(getId)
    const restore = createRestoreStep({
      id: "2",
      cards: ["b", "c"].map((id) => ({
        id,
        item: { id, title: id, column: "todo" },
        index: peers.indexOf(id),
        placement: place("a", "d"),
        peers,
      })),
      isPeer,
      undoes: { id: "1", reason: "delete" },
    })(own)
    const [first, , , last] = rows as [Card, Card, Card, Card]
    const order = (list: readonly Card[]) =>
      restore
        .apply(list)
        .filter(({ column }) => column === "todo")
        .map(getId)
    expect(order([first, last])).toEqual(["a", "b", "c", "d"])
    // The one above went to another column, and to the end of the list.
    expect(order([last, { ...first, column: "done" }])).toEqual(["b", "c", "d"])
    expect(order([])).toEqual(["b", "c"])
  })

  it("say what an undo of an edit writes", () => {
    expect(
      reverseKanbanEdits([
        { cardId: "a", propertyId: "title", previous: "Alpha", value: "A" },
      ])
    ).toEqual([
      { cardId: "a", propertyId: "title", previous: "A", value: "Alpha" },
    ])
  })
})
