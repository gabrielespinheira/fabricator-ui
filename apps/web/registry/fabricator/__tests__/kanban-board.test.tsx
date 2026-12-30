import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  type KanbanOptions,
  useKanban,
} from "@/registry/bases/base/hooks/use-kanban"
import { PropertyTypesProvider } from "@/registry/bases/base/hooks/use-property-types"
import {
  definePropertyType,
  type PropertyDefinition,
} from "@/registry/bases/base/lib/property-types"
import { KanbanGroup } from "@/registry/bases/base/ui/kanban"
import { getKanbanChoiceItems } from "@/registry/bases/base/ui/kanban-actions"
import {
  KanbanNotices,
  KanbanSelectionBar,
} from "@/registry/bases/base/ui/kanban-messages"
import * as toolbar from "@/registry/bases/base/ui/kanban-toolbar"

type Card = Record<string, unknown> & { id: string; title: string }

const status: PropertyDefinition = {
  id: "status",
  name: "Status",
  type: "status",
  options: [
    { value: "todo", label: "To do" },
    { value: "done", label: "Done" },
  ],
}
const severity: PropertyDefinition = {
  id: "severity",
  name: "Severity",
  type: "severity",
  options: [{ value: "high", label: "High" }],
}
const due: PropertyDefinition = { id: "due", name: "Due", type: "date" }
const types = [
  definePropertyType({ type: "severity", name: "Severity", hasOptions: true }),
]
const items: Card[] = [
  { id: "a", title: "A", status: "todo", severity: "high", due: null },
  { id: "b", title: "B", status: "todo", due: "2026-12-30" },
  { id: "c", title: "C", status: "todo", due: "2026-12-29" },
]

type Board = ReturnType<typeof useKanban<Card>>

/** Draws a board on the server and reads something from it. */
function read(
  options: Partial<KanbanOptions<Card>>,
  select: (board: Board) => React.ReactNode
) {
  function Reader() {
    const board = useKanban<Card>({
      items,
      properties: [status, severity, due],
      groupBy: "status",
      onCardsChange: () => {},
      ...options,
    })
    return <>{select(board)}</>
  }
  return renderToStaticMarkup(
    <PropertyTypesProvider types={types}>
      <Reader />
    </PropertyTypesProvider>
  )
}

describe("an app's own choice type", () => {
  it("is in the card menu", () => {
    const labels = read({}, (board) =>
      getKanbanChoiceItems(board, ["a"])
        .map((item) => item.label)
        .join(",")
    )
    expect(labels).toBe("Severity")
  })

  it("groups cards", () => {
    // With one property to group by, the menu leaves.
    expect(read({}, (board) => <KanbanGroup board={board} />)).toContain(
      "Group cards by Status"
    )
  })
})

describe("empty values", () => {
  const order = (direction: "asc" | "desc", emptyValues?: "first" | "last") =>
    read(
      { emptyValues, view: { sort: [{ propertyId: "due", direction }] } },
      (board) =>
        board.groups[0]?.items.map((item) => board.getId(item)).join(",")
    )

  it("sort last both ways, or first when asked", () => {
    expect(order("asc")).toBe("c,b,a")
    expect(order("desc")).toBe("b,c,a")
    expect(order("asc", "first")).toBe("a,c,b")
    expect(order("desc", "first")).toBe("a,b,c")
  })
})

describe("whether a column is empty", () => {
  const isEmpty = (options: Partial<KanbanOptions<Card>>, id = "done") =>
    read(options, (board) => String(board.isColumnEmpty(id)))
  const page = { items: [], nextCursor: null }
  const paged = (done: KanbanPageOf, view?: KanbanOptions<Card>["view"]) =>
    isEmpty({
      items: undefined,
      view,
      pages: new Map([
        ["todo", { items, nextCursor: null, total: 3 }],
        ["done", done],
      ]),
    })
  type KanbanPageOf = NonNullable<
    ReturnType<NonNullable<KanbanOptions<Card>["pages"]>["get"]>
  >

  it("counts the cards on a board that has them all", () => {
    expect(isEmpty({})).toBe("true")
    expect(isEmpty({}, "todo")).toBe("false")
  })

  it("waits for the first page on a board that loads in pages", () => {
    expect(paged({ ...page, total: 0 })).toBe("true")
    expect(paged(page)).toBe("true")
    expect(paged({ ...page, isLoading: true })).toBe("false")
    expect(paged({ ...page, error: new Error("offline") })).toBe("false")
    expect(paged({ items: [], nextCursor: "next" })).toBe("false")
    expect(paged({ ...page, total: 4 })).toBe("false")
  })

  it("doesn't trust a filtered page", () => {
    expect(paged({ ...page, total: 0 }, { search: "drag" })).toBe("false")
  })
})

// 0.14 kept both in this module, and apps import them from it.
it("exports the board's messages from the toolbar module", () => {
  expect(toolbar).toMatchObject({ KanbanNotices, KanbanSelectionBar })
})
