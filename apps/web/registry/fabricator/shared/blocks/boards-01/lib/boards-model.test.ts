import { describe, expect, it } from "bun:test"

import {
  BACKGROUNDS,
  createSampleBoards,
  LABEL_OPTIONS,
  ME,
  PEOPLE as TEAM,
} from "@/registry/fabricator/shared/blocks/boards-01/lib/boards-data"
import {
  addDays,
  type Board,
  type BoardCard,
  CHECKLIST,
  createBoard,
  createCard,
  describeBoard,
  DUE,
  finishCard,
  formatAgo,
  formatDue,
  getCardValue,
  getDueState,
  getMiniature,
  getUpNext,
  isCardDone,
  LIST,
  moveToBoard,
  PEOPLE,
  restoreCard,
  setCardValue,
  sortBoards,
  toDay,
} from "@/registry/fabricator/shared/blocks/boards-01/lib/boards-model"

const TODAY = "2026-12-30"

const card = (id: string, listId: string, extra?: Partial<BoardCard>) => ({
  ...createCard(id, listId, extra),
  id,
})

const board = (id: string, ...cards: BoardCard[]): Board => ({
  ...createBoard(id, null),
  id,
  cards,
})

const listCards = ({ cards }: Board, listId: string) =>
  cards.filter((entry) => entry.listId === listId).map(({ id }) => id)

describe("a card's properties", () => {
  it("counts the checklist, and has none without one", () => {
    expect(getCardValue(card("a", "todo"), CHECKLIST)).toBeUndefined()
    const checklist = [
      { id: "1", text: "One", isDone: true },
      { id: "2", text: "Two", isDone: false },
    ]
    expect(getCardValue(card("a", "todo", { checklist }), CHECKLIST)).toEqual({
      done: 1,
      total: 2,
    })
  })

  it("writes what an editor gives, and empties what it clears", () => {
    const due = setCardValue(card("a", "todo"), DUE, "2027-01-02")
    expect(due.due).toBe("2027-01-02")
    expect(setCardValue(due, DUE, undefined).due).toBeNull()
    expect(setCardValue(due, PEOPLE, ["maya"]).personIds).toEqual(["maya"])
    expect(setCardValue(due, PEOPLE, null).personIds).toEqual([])
  })

  it("never leaves a card without a list", () => {
    expect(setCardValue(card("a", "todo"), LIST, null).listId).toBe("todo")
  })
})

describe("finishing a card", () => {
  const start = board(
    "home",
    card("a", "todo"),
    card("b", "todo"),
    card("c", "done")
  )

  it("puts it on top of the done list", () => {
    const finished = finishCard(start, "b")
    expect(listCards(finished, "done")).toEqual(["b", "c"])
    expect(isCardDone(finished, finished.cards[0]!)).toBe(true)
  })

  it("goes back to its place, whatever changed since", () => {
    const later = finishCard(finishCard(start, "a"), "b")
    const restored = restoreCard(later, start, "a")
    expect(listCards(restored, "todo")).toEqual(["a"])
    expect(listCards(restored, "done")).toEqual(["b", "c"])
  })

  it("uses the last list of a board that names none for it", () => {
    const lists = [
      { id: "wishes", name: "Wishes" },
      { id: "bought", name: "Bought" },
    ]
    const shop = { ...board("shop", card("a", "wishes")), lists }
    expect(finishCard(shop, "a").cards[0]?.listId).toBe("bought")
  })
})

describe("moving to another board", () => {
  const boards = [
    board("one", card("a", "doing")),
    board("two", card("b", "todo")),
  ]

  it("lands on top of the first list, once", () => {
    const [one, two] = moveToBoard(boards, "a", "two")
    expect(one?.cards).toEqual([])
    expect(listCards(two!, "todo")).toEqual(["a", "b"])
  })

  it("does nothing for the same board or an unknown one", () => {
    expect(moveToBoard(boards, "a", "one")).toBe(boards)
    expect(moveToBoard(boards, "a", "gone")).toBe(boards)
  })
})

describe("up next", () => {
  const mine = { personIds: ["ada"] }
  const boards = [
    board(
      "one",
      card("later", "todo", { ...mine, due: addDays(TODAY, 8) }),
      card("friday", "todo", { ...mine, due: addDays(TODAY, 2) }),
      card("theirs", "todo", { personIds: ["maya"], due: TODAY }),
      card("finished", "done", { ...mine, due: TODAY })
    ),
    board("two", card("late", "doing", { ...mine, due: addDays(TODAY, -3) })),
  ]

  it("has what's mine and due within a week, the latest first", () => {
    expect(
      getUpNext(boards, "ada", TODAY).map((entry) => entry.card.id)
    ).toEqual(["late", "friday"])
  })

  it("describes a board by what presses most", () => {
    expect(describeBoard(boards[1]!, TODAY)).toBe("1 overdue")
    expect(describeBoard(boards[0]!, TODAY)).toBe("2 due this week")
    expect(describeBoard(board("x", card("a", "done")), TODAY)).toBe("All done")
    expect(describeBoard(board("x", card("a", "todo")), TODAY)).toBe(
      "1 card left"
    )
    expect(describeBoard(board("x"), TODAY)).toBe("No cards yet")
  })

  it("draws lists small, none taller than it may be", () => {
    const many = board("x", card("a", "todo"), card("b", "todo"))
    expect(getMiniature(many, 1).map(({ count }) => count)).toEqual([1, 0, 0])
  })

  it("puts starred boards first and keeps each part's order", () => {
    const [one, two] = boards
    const starred = { ...two!, isStarred: true }
    expect(sortBoards([one!, starred]).map(({ id }) => id)).toEqual([
      "two",
      "one",
    ])
  })
})

describe("days", () => {
  it("names the near ones and dates the rest", () => {
    const say = (count: number) => formatDue(addDays(TODAY, count), TODAY)
    expect([-1, 0, 1, 2, 7, -2].map(say)).toEqual([
      "Yesterday",
      "Today",
      "Tomorrow",
      "Friday",
      "Jan 6",
      "Dec 28",
    ])
  })

  it("is late from the next day on", () => {
    expect(getDueState(addDays(TODAY, -1), TODAY)).toBe("overdue")
    expect(getDueState(TODAY, TODAY)).toBe("today")
    expect(getDueState(addDays(TODAY, 1), TODAY)).toBe("later")
  })

  it("is the person's day, not UTC's", () => {
    expect(toDay(new Date(2026, 11, 30, 23, 59))).toBe(TODAY)
    expect(toDay(new Date(2026, 11, 30, 0, 1))).toBe(TODAY)
  })

  it("says how long ago, then the day", () => {
    const now = new Date(2026, 11, 30, 12).getTime()
    const minute = 60_000
    expect(formatAgo(now + 500, now)).toBe("Just now")
    expect(formatAgo(now - 12 * minute, now)).toBe("12 min ago")
    expect(formatAgo(now - 180 * minute, now)).toBe("3 h ago")
    expect(formatAgo(now - 26 * 60 * minute, now)).toBe("Yesterday")
  })
})

describe("the sample", () => {
  const boards = createSampleBoards(new Date(2026, 11, 30, 9))

  it("always has something overdue and something due", () => {
    const [first] = getUpNext(boards, ME, TODAY)
    expect(first?.card.title).toBe("Sign the lease")
    expect(getUpNext(boards, ME, TODAY).length).toBeGreaterThan(3)
  })

  it("only names lists, people, labels and pictures that exist", () => {
    const people = new Set(TEAM.map(({ value }) => value))
    const labels = new Set(LABEL_OPTIONS.map(({ value }) => value))
    for (const { lists, cards, backgroundId } of boards) {
      expect(BACKGROUNDS.some(({ id }) => id === backgroundId)).toBe(true)
      const listIds = new Set(lists.map(({ id }) => id))
      for (const entry of cards) {
        expect(listIds.has(entry.listId)).toBe(true)
        expect(entry.personIds.every((id) => people.has(id))).toBe(true)
        expect(entry.labels.every((id) => labels.has(id))).toBe(true)
      }
    }
    const ids = boards.flatMap(({ cards }) => cards.map(({ id }) => id))
    expect(new Set(ids).size).toBe(ids.length)
  })
})
