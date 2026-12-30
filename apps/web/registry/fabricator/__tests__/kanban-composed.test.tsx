import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  type KanbanOptions,
  useKanban,
} from "@/registry/bases/base/hooks/use-kanban"
import type { KanbanCommands } from "@/registry/bases/base/hooks/use-kanban-commands"
import type { KanbanColumn } from "@/registry/bases/base/lib/kanban-model"
import type { PropertyDefinition } from "@/registry/bases/base/lib/property-types"
import {
  Kanban,
  KanbanBoard,
  KanbanCardBadges,
  KanbanCardDetails,
  KanbanCardFooter,
  KanbanCardTitle,
  KanbanColumnActions,
  KanbanColumnCount,
  KanbanColumnEmpty,
  KanbanColumnHeader,
  KanbanColumnHint,
  KanbanColumnTitle,
  KanbanFloats,
  KanbanNotices,
  KanbanRoot,
  KanbanSelectionBar,
  KanbanSort,
  KanbanToolbar,
  useKanbanCard,
} from "@/registry/bases/base/ui/kanban"
import {
  getKanbanCardGroups,
  getKanbanColorItems,
  getKanbanCommandGroups,
} from "@/registry/bases/base/ui/kanban-actions"
import { PropertyMark } from "@/registry/bases/base/ui/property-icons"

type Card = {
  id: string
  title: string
  status: string
  owner?: string
  points?: number
}

const cards: Card[] = [
  { id: "a", title: "Port the drag layer", status: "todo", points: 3 },
  { id: "b", title: "Check the filters", status: "todo", owner: "maya" },
  { id: "c", title: "Write the notes", status: "todo", points: 1 },
]
const columns: KanbanColumn[] = [
  { id: "todo", name: "To do", color: "gray", limit: 2 },
  { id: "doing", name: "Doing", color: "blue" },
  { id: "done", name: "Done", color: "green", isLocked: true },
]
const properties: PropertyDefinition[] = [
  {
    id: "owner",
    name: "Owner",
    type: "person",
    options: [{ value: "maya", label: "Maya Chen" }],
  },
  { id: "points", name: "Points", type: "number" },
]
const options: KanbanOptions<Card> = {
  items: cards,
  columns,
  properties,
  groupBy: "status",
  createItem: ({ title, columnId }) => ({ id: "new", title, status: columnId }),
  onCardsChange: () => {},
  onColumnsChange: () => {},
}

/** The markup, without the ids React makes from a part's place. */
const draw = (element: React.ReactElement) =>
  renderToStaticMarkup(element).replace(/_R_\w*_|«\w+»|:[rR]\w*:/g, "id")

describe("our own board", () => {
  // The docs print these as where to start: whatever they need, an app has.
  it("is the parts an app can place", () => {
    const composed = (
      <KanbanRoot {...options} label="Work" fit="fill" className="h-96">
        <KanbanToolbar />
        <KanbanBoard<Card>
          renderColumnHeader={({ column }) => (
            <KanbanColumnHeader>
              <PropertyMark mark={column} />
              <KanbanColumnTitle />
              <KanbanColumnCount />
              <KanbanColumnHint />
              <KanbanColumnActions />
            </KanbanColumnHeader>
          )}
          renderCardParts={() => (
            <>
              <KanbanCardBadges />
              <KanbanCardTitle />
              <KanbanCardDetails />
            </>
          )}
          renderEmptyColumn={() => <KanbanColumnEmpty />}
        />
        <KanbanFloats>
          <KanbanNotices />
          <KanbanSelectionBar />
        </KanbanFloats>
      </KanbanRoot>
    )
    const line = draw(
      <Kanban {...options} label="Work" fit="fill" className="h-96" />
    )
    expect(line).toContain("Port the drag layer")
    expect(line).toContain("Maya Chen")
    expect(draw(composed)).toBe(line)
  })

  it("draws nothing by itself but what a screen reader hears", () => {
    expect(draw(<KanbanRoot {...options} />)).toBe(
      '<section aria-label="Kanban board" data-slot="kanban" data-fit="content" class="cn-kanban relative flex min-w-0 flex-col"><p class="sr-only" role="status" data-slot="kanban-announcer"></p></section>'
    )
  })

  it("names the part that has no board", () => {
    expect(() => draw(<KanbanToolbar />)).toThrow("<KanbanToolbar>")
  })
})

type Board = ReturnType<typeof useKanban<Card>>

/** The board a set of options makes, read once. */
function readBoard<Result>(
  own: Partial<KanbanOptions<Card>>,
  read: (board: Board) => Result
): Result {
  const results: Result[] = []
  function Reader() {
    results.push(read(useKanban<Card>({ ...options, ...own })))
    return null
  }
  renderToStaticMarkup(<Reader />)
  const [result] = results
  if (result === undefined) throw new Error("The board wasn't read.")
  return result
}
const getColumn = (board: Board, id: string) => {
  const column = board.columns.find((entry) => entry.id === id)
  if (!column) throw new Error(`No column ${id}.`)
  return column
}
const getCard = (board: Board, id: string) => {
  const card = board.byId.get(id)
  if (!card) throw new Error(`No card ${id}.`)
  return card
}
const getMenu = (commands: KanbanCommands<Card> | undefined, id = "a") =>
  readBoard({ commands }, (board) =>
    getKanbanCardGroups(board, id, { onOpen: () => {} }).flatMap(({ items }) =>
      items.map((item) => item.label)
    )
  )
const getColumnMenu = (own: Partial<KanbanOptions<Card>>, id: string) =>
  readBoard(own, (board) =>
    getKanbanCommandGroups(board, "column-menu", {
      column: getColumn(board, id),
    }).flatMap(({ items }) => items)
  )

// The table of defaults on the docs page, a row at a time: what a board does
// by itself, and that an app can say otherwise.
describe("a default is never a rule", () => {
  it("words and numbers are the app's", () => {
    const html = draw(
      <Kanban
        {...options}
        locale="pt-BR"
        labels={{ newCard: "Novo cartão", limitOf: (name) => name }}
        columns={[{ id: "todo", name: "Fazer", limit: 1500 }]}
      />
    )
    expect(html).toContain("Novo cartão")
    expect(html).toContain("3/1.500")
  })

  it("cards without a value sort last, or first", () => {
    const order = (
      emptyValues: "first" | undefined,
      direction: "asc" | "desc"
    ) =>
      readBoard(
        {
          emptyValues,
          defaultView: { sort: [{ propertyId: "points", direction }] },
        },
        (board) => board.groups[0]?.items.map(({ id }) => id)
      )
    expect(order(undefined, "asc")).toEqual(["c", "a", "b"])
    expect(order(undefined, "desc")).toEqual(["a", "c", "b"])
    expect(order("first", "desc")).toEqual(["b", "a", "c"])
  })

  it("cards tie on a property and go by the next", () => {
    const sort = [
      { propertyId: "owner", direction: "asc" },
      { propertyId: "points", direction: "desc" },
    ] as const
    expect(
      readBoard({ defaultView: { sort } }, (board) =>
        board.groups[0]?.items.map(({ id }) => id)
      )
    ).toEqual(["b", "a", "c"])
    const html = draw(
      <KanbanRoot {...options} defaultView={{ sort }}>
        <KanbanSort />
      </KanbanRoot>
    )
    expect(html).toContain("Sort cards by Owner, Points")
  })

  it("the board searches, unless the app does", () => {
    const find = (manual: boolean) =>
      readBoard({ manual, defaultView: { search: "drag" } }, (board) =>
        board.groups[0]?.items.map(({ id }) => id)
      )
    expect(find(false)).toEqual(["a"])
    expect(find(true)).toEqual(["a", "b", "c"])
  })

  it("a sorted board refuses reordering, or takes it", () => {
    const canReorder = (commands?: KanbanCommands<Card>) =>
      readBoard(
        {
          commands,
          defaultView: { sort: [{ propertyId: "points", direction: "asc" }] },
        },
        (board) =>
          board.canRunCommand("move", {
            item: getCard(board, "a"),
            column: getColumn(board, "todo"),
            index: 0,
          })
      )
    expect(canReorder()).toBe(false)
    expect(canReorder({ move: { canRun: () => true } })).toBe(true)
  })

  it("a rule sees every card it is about", () => {
    const canMove = (ids: readonly string[]) =>
      readBoard(
        {
          commands: {
            move: {
              canRun: ({ items }) => items.every(({ id }) => id !== "c"),
            },
          },
        },
        (board) =>
          board.canRunCommand("move", {
            items: ids.map((id) => getCard(board, id)),
          })
      )
    expect(canMove(["a", "b"])).toBe(true)
    expect(canMove(["a", "b", "c"])).toBe(false)
  })

  it("a card's menu has no Archive until it's asked for", () => {
    expect(getMenu(undefined)).not.toContain("Archive")
    expect(getMenu(undefined)).toContain("Delete")
    expect(getMenu({ archive: true })).toContain("Archive")
    expect(getMenu({ archive: { label: "Put away" }, delete: false })).toEqual(
      expect.arrayContaining(["Put away"])
    )
    expect(getMenu({ archive: true, delete: false })).not.toContain("Delete")
  })

  it("cards are copied only with a way to copy them", () => {
    const has = (own: Partial<KanbanOptions<Card>>) =>
      readBoard(own, (board) =>
        board.canRunCommand("duplicate", { item: getCard(board, "a") })
      )
    expect(has({})).toBe(false)
    expect(has({ duplicateItem: (card) => ({ ...card, id: "copy" }) })).toBe(
      true
    )
  })

  it.each([
    "open",
    "move",
    "edit",
    "select",
    "delete",
    "search",
    "add-card",
    "add-column",
    "rename-column",
    "color-column",
    "limit-column",
    "reorder-column",
    "collapse-column",
    "hide-column",
    "delete-column",
  ])("%s can be turned off", (id) => {
    const canRun = (commands?: KanbanCommands<Card>) =>
      readBoard({ commands }, (board) =>
        board.canRunCommand(id, {
          ...(id.endsWith("column")
            ? { column: getColumn(board, "doing"), index: 0 }
            : {
                item: getCard(board, "a"),
                column: getColumn(board, "doing"),
              }),
          openCard: () => {},
          focusSearch: () => {},
        })
      )
    expect(canRun()).toBe(true)
    expect(canRun({ [id]: false })).toBe(false)
  })

  it("a column with cards stays, unless the app says where they go", () => {
    const find = (commands?: KanbanCommands<Card>) =>
      getColumnMenu({ commands }, "todo").find(
        ({ id }) => id === "delete-column"
      )
    expect(find()).toMatchObject({
      label: "Delete when empty",
      isDisabled: true,
    })
    expect(find({ "delete-column": { canRun: () => true } })).toMatchObject({
      label: "Delete column",
      isDisabled: false,
    })
  })

  it("columns take the whole palette, or the app's colors", () => {
    const getColors = (colors?: readonly string[]) =>
      readBoard({ colors }, (board) =>
        getKanbanColorItems(board, getColumn(board, "todo")).map(({ id }) => id)
      )
    expect(getColors().length).toBeGreaterThan(5)
    expect(getColors(["gray", "#0a84ff"])).toEqual(["gray", "#0a84ff"])
  })

  it("room at the foot is the app's to keep", () => {
    expect(draw(<KanbanRoot {...options} bottomInset={56} />)).toContain(
      'style="--kanban-bottom-inset:56px"'
    )
    expect(draw(<KanbanRoot {...options} bottomInset="4rem" />)).toContain(
      "--kanban-bottom-inset:4rem"
    )
  })

  it("a card keeps its title's button around parts of the app's", () => {
    function Price() {
      const { item } = useKanbanCard<Card>()
      return <KanbanCardFooter>{item.points ?? "No"} points</KanbanCardFooter>
    }
    const html = draw(
      <Kanban
        {...options}
        renderCardParts={() => (
          <>
            <KanbanCardTitle />
            <Price />
          </>
        )}
      />
    )
    expect(html).toContain("No points")
    expect(html.match(/data-kanban-focus/g)).toHaveLength(3)
    expect(html).not.toContain("kanban-card-properties")
  })

  it("an empty column says what the app says", () => {
    const html = draw(
      <Kanban
        {...options}
        renderEmptyColumn={({ column }) => (
          <KanbanColumnEmpty>Nothing in {column.name}</KanbanColumnEmpty>
        )}
      />
    )
    expect(html).toContain("Nothing in Doing")
  })
})
