import * as React from "react"

import type { PropertyDefinition } from "@/registry/bases/base/lib/property-types"
import {
  Kanban,
  KanbanBoard,
  KanbanCardFooter,
  KanbanCardTitle,
  type KanbanChange,
  type KanbanColumnDefinition,
  type KanbanCommands,
  type KanbanController,
  KanbanFloats,
  KanbanNotices,
  KanbanRoot,
  KanbanSelectionBar,
  KanbanToolbar,
  useKanban,
  useKanbanCard,
} from "@/registry/bases/base/ui/kanban"

import { mountFixture } from "./perf/mount"

type Card = Record<string, unknown> & { id: string; title: string }

declare global {
  interface Window {
    /** What the app was told, and which of its saves to turn down. */
    __kanban: {
      changes: KanbanChange<Card>[]
      failures: string[]
      /** What each save told the app, when it was sent. */
      log: string[]
      /** Lets go of the oldest save that waits; with a message, it fails. */
      answers: ((message?: string) => void)[]
      /** What the board told the app. */
      notices: { message: string; status: string; act?: () => void }[]
      /** What ran, by the app's own commands. */
      ran: string[]
      board?: KanbanController<Card>
    }
  }
}
window.__kanban = {
  changes: [],
  failures: [],
  log: [],
  answers: [],
  notices: [],
  ran: [],
}

const properties: PropertyDefinition[] = [
  {
    id: "status",
    name: "Status",
    type: "status",
    options: [
      { value: "todo", label: "To do" },
      { value: "doing", label: "Doing" },
      { value: "done", label: "Done" },
    ],
  },
  { id: "due", name: "Due", type: "date" },
]
const cards: Card[] = [
  { id: "a", title: "Alpha", status: "todo", due: "2026-12-29" },
  { id: "b", title: "Beta", status: "todo", due: null },
  { id: "c", title: "Gamma", status: "todo", due: "2026-12-30" },
]

/** An app that turns down as many saves as it's told to, with these messages. */
function Board() {
  const [items, setItems] = React.useState(cards)
  return (
    <Kanban
      items={items}
      properties={properties}
      groupBy="status"
      onCardsChange={async (change) => {
        window.__kanban.changes.push(change)
        const message = window.__kanban.failures.shift()
        await new Promise((resolve) => setTimeout(resolve, 20))
        if (message) throw new Error(message)
        setItems((current) => change.apply(current))
      }}
    />
  )
}

/** A server that answers when the test says so, and names new cards itself. */
function Server() {
  const [items, setItems] = React.useState(cards)
  const count = React.useRef(0)
  const board = useKanban<Card>({
    items,
    properties,
    groupBy: "status",
    createItem: ({ title, columnId }) => ({
      id: `draft-${++count.current}`,
      title,
      status: columnId,
    }),
    duplicateItem: (card) => ({ ...card, id: `draft-${++count.current}` }),
    onCardsChange: async (change) => {
      const { reason, cardIds, edits = [] } = change
      const wrote = edits.map(({ value }) => `=${String(value)}`)
      window.__kanban.log.push(`${reason} ${cardIds.join()}${wrote.join()}`)
      await new Promise<void>((resolve, reject) => {
        window.__kanban.answers.push((message) => {
          if (message) reject(new Error(message))
          else resolve()
        })
      })
      const ids = Object.fromEntries(
        cardIds
          .filter((id) => id.startsWith("draft-"))
          .map((id) => [id, id.replace("draft", "saved")])
      )
      // The list the server sends back has its own ids already.
      setItems((current) =>
        change
          .apply(current)
          .map((card) => ({ ...card, id: ids[card.id] ?? card.id }))
      )
      return { ids }
    },
  })
  React.useEffect(() => {
    window.__kanban.board = board
  })
  return (
    <KanbanRoot board={board}>
      <KanbanBoard />
      <MessagesAndBar />
    </KanbanRoot>
  )
}

function MessagesAndBar() {
  return (
    <KanbanFloats>
      <KanbanNotices />
      <KanbanSelectionBar />
    </KanbanFloats>
  )
}

const commands: KanbanCommands<Card> = {
  archive: { shortcut: ["backspace", "delete"] },
  delete: false,
  duplicate: false,
  "color-column": false,
  // One card is held back: no batch with it can go.
  ship: {
    label: "Ship",
    shortcut: "s",
    surfaces: ["card-menu", "selection-bar"],
    canRun: ({ items }) => items.every(({ id }) => id !== "c"),
    run: ({ items, source }) => {
      window.__kanban.ran.push(
        `ship ${items.map(({ id }) => id).join()} ${source}`
      )
    },
  },
  // Done takes a yes first; the rest goes at once.
  move: {
    run: ({ items, column, source, runDefault }) => {
      window.__kanban.ran.push(
        `move ${items.map(({ id }) => id).join()} ${column?.id} ${source}`
      )
      if (column?.id !== "done") return runDefault()
      window.__kanban.answers.push(() => void runDefault())
      return false
    },
  },
  "delete-column": {
    canRun: () => true,
    run: ({ column, items, runDefault }) => {
      if (items.length === 0) return runDefault()
      window.__kanban.ran.push(
        `delete-column ${column.id} ${items.map(({ id }) => id).join()}`
      )
    },
  },
}
const ownColumns: KanbanColumnDefinition[] = [
  { id: "todo", name: "To do", color: "gray" },
  { id: "doing", name: "Doing", color: "blue" },
  { id: "done", name: "Done", color: "green" },
]

/** An app with commands of its own. It shows the messages, or the board does. */
function CommandsBoard({ hasOwnMessages }: { hasOwnMessages: boolean }) {
  const [items, setItems] = React.useState(cards)
  const [columns, setColumns] = React.useState(ownColumns)
  return (
    <Kanban
      items={items}
      columns={columns}
      properties={properties}
      groupBy="status"
      commands={commands}
      onCardsChange={(change) => {
        window.__kanban.changes.push(change)
        setItems(change.apply)
      }}
      onColumnsChange={setColumns}
      onNotice={(notice) => {
        window.__kanban.notices.push({
          message: `${notice.message}${notice.isQuiet ? " (quiet)" : ""}`,
          status: notice.status,
          act: notice.action?.run,
        })
        return !hasOwnMessages
      }}
    />
  )
}
const OwnCommands = () => <CommandsBoard hasOwnMessages={false} />
const OwnMessages = () => <CommandsBoard hasOwnMessages />

const teams = ["Web", "Phone", "Data"]
const sortable: Card[] = [
  { id: "a", title: "Alpha", status: "todo", team: "Web", size: 1 },
  { id: "b", title: "Beta", status: "todo", team: "Data", size: 2 },
  { id: "c", title: "Gamma", status: "todo", team: "Web", size: 3 },
  { id: "d", title: "Delta", status: "todo", team: "Data", size: 1 },
]
const sortableProperties: PropertyDefinition[] = [
  ...properties,
  {
    id: "team",
    name: "Team",
    type: "select",
    options: teams.map((team) => ({ value: team, label: team })),
  },
  { id: "size", name: "Size", type: "number" },
]

function Price() {
  const { item } = useKanbanCard<Card>()
  return (
    <KanbanCardFooter>
      <span className="flex-1">Size {String(item.size)}</span>
      <button
        type="button"
        onClick={() => window.__kanban.ran.push(`bill ${item.id}`)}
      >
        Bill
      </button>
    </KanbanCardFooter>
  )
}

/** A board of parts, over something of the app's at its foot. */
function Parts() {
  const [items, setItems] = React.useState(() => [
    ...sortable,
    ...Array.from({ length: 30 }, (_, index) => ({
      id: `n${index}`,
      title: `Card ${index}`,
      status: "doing",
      size: index,
    })),
  ])
  return (
    <KanbanRoot
      label="Work"
      fit="fill"
      className="h-[36rem]"
      bottomInset={64}
      items={items}
      properties={sortableProperties}
      groupBy="status"
      onCardsChange={(change) => {
        window.__kanban.changes.push(change)
        setItems(change.apply)
      }}
    >
      <KanbanToolbar />
      <KanbanBoard<Card>
        onOpenCard={({ id }) => window.__kanban.ran.push(`open ${id}`)}
        renderCardParts={() => (
          <>
            <KanbanCardTitle />
            <Price />
          </>
        )}
      />
      <MessagesAndBar />
    </KanbanRoot>
  )
}

/** Cards the app draws itself, one of them open, beside a column folded up. */
function OwnFace() {
  const [isLoading, setIsLoading] = React.useState(true)
  return (
    <>
      <button onClick={() => setIsLoading(false)}>Load</button>
      <Kanban
        items={cards}
        properties={properties}
        groupBy="status"
        view={{ groupBy: "status", collapsedColumns: ["done"] }}
        pages={
          new Map([
            ["todo", { items: cards, nextCursor: null, total: cards.length }],
            [
              "done",
              {
                items: [],
                nextCursor: null,
                isLoading,
                total: isLoading ? undefined : 0,
              },
            ],
          ])
        }
        openId="a"
        onOpenCard={() => {}}
        onCardsChange={() => {}}
        renderCard={(card) => (
          <p className="flex justify-between">
            {card.title}
            <span>#{card.id}</span>
          </p>
        )}
      />
    </>
  )
}

mountFixture({
  board: Board,
  face: OwnFace,
  server: Server,
  commands: OwnCommands,
  messages: OwnMessages,
  parts: Parts,
})
