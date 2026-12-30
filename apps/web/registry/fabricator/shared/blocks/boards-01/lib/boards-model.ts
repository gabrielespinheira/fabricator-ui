import { type KanbanColumn } from "@/registry/bases/__base__/lib/kanban-model"
import {
  type PropertyDefinition,
  type PropertyFile,
} from "@/registry/bases/__base__/lib/property-model"

// What a board is, and every way it changes. Nothing here draws or saves.

export type ChecklistItem = { id: string; text: string; isDone: boolean }

export type BoardComment = {
  id: string
  personId: string
  at: number
  text: string
}

export type BoardCard = {
  id: string
  title: string
  listId: string
  description: string
  labels: readonly string[]
  personIds: readonly string[]
  /** A day, as 2026-12-30. */
  due: string | null
  /** The first picture covers the card. */
  files: readonly PropertyFile[]
  checklist: readonly ChecklistItem[]
  comments: readonly BoardComment[]
}

export type Board = {
  id: string
  name: string
  /** One of BACKGROUNDS, or null for the plain page. */
  backgroundId: string | null
  isStarred: boolean
  /** A list in the `complete` group is where finished cards go. */
  lists: readonly KanbanColumn[]
  cards: readonly BoardCard[]
}

let lastId = 0
export const createId = () => `${Date.now().toString(36)}-${++lastId}`

// MARK: Cards as properties

export const LIST = "list"
export const LABELS = "labels"
export const PEOPLE = "people"
export const DUE = "due"
export const CHECKLIST = "checklist"
export const COMMENTS = "comments"
export const FILES = "files"

/** What Kanban, its filter and a card's details know a card by. */
export function getProperties(
  lists: readonly KanbanColumn[],
  labels: PropertyDefinition["options"],
  people: PropertyDefinition["options"]
): PropertyDefinition[] {
  return [
    {
      id: LIST,
      name: "Column",
      type: "select",
      required: true,
      options: lists.map(({ id, name }) => ({ value: id, label: name })),
    },
    {
      id: PEOPLE,
      name: "People",
      type: "person",
      options: people,
      settings: { isMultiple: true },
    },
    { id: LABELS, name: "Labels", type: "multi-select", options: labels },
    { id: DUE, name: "Due", type: "date" },
    {
      id: CHECKLIST,
      name: "Checklist",
      type: "progress",
      isReadOnly: true,
    },
    {
      id: COMMENTS,
      name: "Comments",
      type: "number",
      icon: "comments",
      isReadOnly: true,
    },
    { id: FILES, name: "Files", type: "files" },
  ]
}

export const countDone = (checklist: readonly ChecklistItem[]) =>
  checklist.filter(({ isDone }) => isDone).length

export function getCardValue(card: BoardCard, propertyId: string): unknown {
  switch (propertyId) {
    case LIST:
      return card.listId
    case LABELS:
      return card.labels
    case PEOPLE:
      return card.personIds
    case DUE:
      return card.due
    case CHECKLIST:
      return card.checklist.length > 0
        ? { done: countDone(card.checklist), total: card.checklist.length }
        : undefined
    case COMMENTS:
      return card.comments.length || undefined
    case FILES:
      return card.files
    default:
      return undefined
  }
}

const toStrings = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : typeof value === "string"
      ? [value]
      : []

const isFile = (value: unknown): value is PropertyFile =>
  typeof value === "object" && value !== null && "id" in value && "url" in value

export function setCardValue(
  card: BoardCard,
  propertyId: string,
  value: unknown
): BoardCard {
  switch (propertyId) {
    case LIST:
      return typeof value === "string" ? { ...card, listId: value } : card
    case LABELS:
      return { ...card, labels: toStrings(value) }
    case PEOPLE:
      return { ...card, personIds: toStrings(value) }
    case DUE:
      return { ...card, due: typeof value === "string" ? value : null }
    case FILES:
      return {
        ...card,
        files: Array.isArray(value) ? value.filter(isFile) : [],
      }
    default:
      return card
  }
}

export const createCard = (
  title: string,
  listId: string,
  extra: Partial<BoardCard> = {}
): BoardCard => ({
  id: createId(),
  title,
  listId,
  description: "",
  labels: [],
  personIds: [],
  due: null,
  files: [],
  checklist: [],
  comments: [],
  ...extra,
})

// MARK: Boards

export const createBoard = (
  name: string,
  backgroundId: string | null
): Board => ({
  id: createId(),
  name,
  backgroundId,
  isStarred: false,
  lists: [
    { id: "todo", name: "To do" },
    { id: "doing", name: "Doing" },
    { id: "done", name: "Done", group: "complete" },
  ],
  cards: [],
})

export const changeCard = (
  board: Board,
  cardId: string,
  change: (card: BoardCard) => BoardCard
): Board => ({
  ...board,
  cards: board.cards.map((card) => (card.id === cardId ? change(card) : card)),
})

/** Where a finished card goes: the board's list for it, or its last one. */
export const getDoneList = ({ lists }: Board) =>
  lists.find(({ group }) => group === "complete") ?? lists.at(-1)

export const isCardDone = (board: Board, card: BoardCard) =>
  card.listId === getDoneList(board)?.id

export function finishCard(board: Board, cardId: string): Board {
  const list = getDoneList(board)
  const card = board.cards.find(({ id }) => id === cardId)
  if (!list || !card) return board
  return {
    ...board,
    cards: [
      { ...card, listId: list.id },
      ...board.cards.filter(({ id }) => id !== cardId),
    ],
  }
}

/** Puts a card back in the list and place `before` has it. */
export function restoreCard(
  board: Board,
  before: Board,
  cardId: string
): Board {
  const index = before.cards.findIndex(({ id }) => id === cardId)
  const listId = before.cards[index]?.listId
  const card = board.cards.find(({ id }) => id === cardId)
  if (!listId || !card) return board
  const cards = board.cards.filter(({ id }) => id !== cardId)
  return { ...board, cards: cards.toSpliced(index, 0, { ...card, listId }) }
}

/** Takes a card to the first list of another board, on top. */
export function moveToBoard(
  boards: readonly Board[],
  cardId: string,
  boardId: string
): readonly Board[] {
  const from = boards.find(({ cards }) => cards.some(({ id }) => id === cardId))
  const card = from?.cards.find(({ id }) => id === cardId)
  const first = boards.find(({ id }) => id === boardId)?.lists[0]
  if (!from || !card || !first || from.id === boardId) return boards
  return boards.map((board) => {
    if (board.id === from.id)
      return { ...board, cards: board.cards.filter(({ id }) => id !== cardId) }
    if (board.id === boardId)
      return {
        ...board,
        cards: [{ ...card, listId: first.id }, ...board.cards],
      }
    return board
  })
}

// MARK: Days

const DAY = 24 * 60 * 60_000
const toDays = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY)

/** The day it is where the person is, as 2026-12-30. */
export function toDay(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, "0")}`
}

export const addDays = (day: string, count: number) =>
  new Date((toDays(day) + count) * DAY).toISOString().slice(0, 10)

export type DueState = "overdue" | "today" | "later"

export function getDueState(due: string, today: string): DueState {
  const left = toDays(due) - toDays(today)
  return left < 0 ? "overdue" : left === 0 ? "today" : "later"
}

const weekday = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  timeZone: "UTC",
})
const monthDay = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
})

/** "Yesterday", "Today", "Friday", "Jan 14". */
export function formatDue(due: string, today: string) {
  const left = toDays(due) - toDays(today)
  if (left === -1) return "Yesterday"
  if (left === 0) return "Today"
  if (left === 1) return "Tomorrow"
  const date = new Date(toDays(due) * DAY)
  return left > 1 && left < 7 ? weekday.format(date) : monthDay.format(date)
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** "Just now", "12 min ago", "3 h ago", then the day. */
export function formatAgo(at: number, now: number) {
  const ago = Math.max(0, now - at)
  if (ago < MINUTE) return "Just now"
  if (ago < HOUR) return `${Math.floor(ago / MINUTE)} min ago`
  if (ago < DAY) return `${Math.floor(ago / HOUR)} h ago`
  return formatDue(toDay(new Date(at)), toDay(new Date(now)))
}

// MARK: Home

export type UpNext = { board: Board; card: BoardCard; due: string }

/** What's yours and due within a week, on every board, the latest first. */
export function getUpNext(
  boards: readonly Board[],
  personId: string,
  today: string
): UpNext[] {
  const end = addDays(today, 7)
  return boards
    .flatMap((board) =>
      board.cards.flatMap((card) => {
        const { due, personIds } = card
        if (!due || due > end || !personIds.includes(personId)) return []
        return isCardDone(board, card) ? [] : [{ board, card, due }]
      })
    )
    .sort((a, b) => a.due.localeCompare(b.due))
}

/** A board in a few words: what's late or due, or how much is left. */
export function describeBoard(board: Board, today: string) {
  const open = board.cards.filter((card) => !isCardDone(board, card))
  if (board.cards.length === 0) return "No cards yet"
  if (open.length === 0) return "All done"
  const late = open.filter(({ due }) => due !== null && due < today).length
  if (late > 0) return `${late} overdue`
  const end = addDays(today, 7)
  const soon = open.filter(({ due }) => due !== null && due <= end).length
  if (soon > 0) return `${soon} due this week`
  return `${open.length} ${open.length === 1 ? "card" : "cards"} left`
}

/** The starred boards first, each part in its own order. */
export const sortBoards = (boards: readonly Board[]) => [
  ...boards.filter(({ isStarred }) => isStarred),
  ...boards.filter(({ isStarred }) => !isStarred),
]

/** A board drawn small: how many cards each of its lists has, up to `most`. */
export const getMiniature = (board: Board, most: number) =>
  board.lists.slice(0, 4).map(({ id }) => ({
    id,
    count: Math.min(
      most,
      board.cards.filter(({ listId }) => listId === id).length
    ),
  }))
