import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  useDataTable,
  type UseDataTableOptions,
} from "@/registry/bases/base/hooks/use-data-table"
import {
  getPropertyColumn,
  isSamePropertyValue,
} from "@/registry/bases/base/lib/property-columns"
import { compareRecords } from "@/registry/bases/base/lib/property-model"
import {
  createPropertyTypes,
  type PropertyDefinition,
} from "@/registry/bases/base/lib/property-types"
import { DataTable } from "@/registry/bases/base/ui/data-table"
import { createPropertyColumns } from "@/registry/bases/base/ui/data-table-properties"

type Item = { id: string; properties: Record<string, unknown> }

const properties: PropertyDefinition[] = [
  {
    id: "stage",
    name: "Stage",
    type: "status",
    options: [
      { value: "todo", label: "To do" },
      { value: "done", label: "A finished one", color: "#c026d3" },
    ],
  },
  {
    id: "budget",
    name: "Budget",
    type: "money",
    settings: { currency: "EUR" },
  },
  { id: "run", name: "Run", type: "date", settings: { hasRange: true } },
  { id: "progress", name: "Progress", type: "progress" },
  { id: "files", name: "Files", type: "files" },
  {
    id: "tags",
    name: "Tags",
    type: "multi-select",
    options: [{ value: "web", label: "Web" }],
  },
  { id: "created", name: "Created", type: "created-time" },
]
const items: Item[] = [
  {
    id: "a",
    properties: {
      stage: "done",
      budget: 90,
      run: { start: "2026-12-04", end: "2026-12-05" },
      progress: { done: 3, total: 4 },
      files: [{ id: "1", name: "Brief.pdf", url: "/b" }],
      tags: ["web"],
    },
  },
  { id: "b", properties: {} },
  {
    id: "c",
    properties: {
      stage: "todo",
      budget: 1200,
      run: { start: "2026-12-01", end: "2026-12-20" },
      progress: { done: 9, total: 10 },
    },
  },
]
const columns = createPropertyColumns<Item>(properties, { editable: true })

function read(own: Pick<UseDataTableOptions<Item>, "initialState">) {
  let ids: string[] = []
  function Reader() {
    const table = useDataTable<Item>({
      data: items,
      columns,
      getRowId: ({ id }) => id,
      ...own,
    })
    ids = table.getRowModel().rows.map(({ id }) => id)
    return null
  }
  renderToStaticMarkup(<Reader />)
  return ids
}
const describeProperty = (id: string) => {
  const property = properties.find((entry) => entry.id === id)
  if (!property) throw new Error(id)
  return getPropertyColumn<Item>(property, { editable: true }).column
}

describe("a property as a column", () => {
  // One list of properties orders a board, a table and a record alike.
  it.each(
    ["stage", "budget", "run", "progress"].flatMap((id) => [
      [id, false] as const,
      [id, true] as const,
    ])
  )("sorts %s as a board does (descending %s)", (id, desc) => {
    const board = [...items]
      .sort((left, right) =>
        compareRecords(left, right, {
          sort: [{ propertyId: id, direction: desc ? "desc" : "asc" }],
          properties: new Map(properties.map((entry) => [entry.id, entry])),
          getValue: (item, propertyId) => item.properties[propertyId],
        })
      )
      .map((item) => item.id)
    expect(read({ initialState: { sorting: [{ id, desc }] } })).toEqual(board)
  })

  it("filters and searches by what a value says", () => {
    const filtered = (id: string, value: unknown) =>
      read({ initialState: { columnFilters: [{ id, value }] } })
    expect(filtered("run", { operator: "on", day: "2026-12-04" })).toEqual([
      "a",
    ])
    expect(filtered("progress", { operator: "gt", value: 80 })).toEqual(["c"])
    expect(filtered("tags", { operator: "hasAny", value: ["web"] })).toEqual([
      "a",
    ])
    expect(read({ initialState: { globalFilter: "finished" } })).toEqual(["a"])
    expect(read({ initialState: { globalFilter: "brief" } })).toEqual(["a"])
  })

  it("says how it totals, groups and edits", () => {
    expect(describeProperty("budget").meta).toMatchObject({
      type: "currency",
      format: { currency: "EUR" },
      editable: true,
    })
    expect(describeProperty("tags").meta.groupable).toBe(false)
    expect(describeProperty("stage").meta.groupable).toBeUndefined()
    // Known by the app alone, whatever `editable` says.
    expect(describeProperty("created").meta.editable).toBe(false)
  })

  it("reads records the app's own way, and its own types", () => {
    const types = createPropertyTypes([
      { type: "effort", name: "Effort", filterAs: "number" },
    ])
    const { column, readValue } = getPropertyColumn<{ size: number }>(
      { id: "size", name: "Size", type: "effort" },
      { getValue: ({ size }) => size, types, editable: () => false }
    )
    expect(column.meta).toMatchObject({ type: "number", editable: false })
    expect(readValue({ size: 5 })).toBe(5)
  })

  it("draws a value as a card does, and a dash for none", () => {
    const html = renderToStaticMarkup(
      <DataTable data={items} columns={columns} />
    )
    expect(html).toContain("A finished one")
    expect(html).toContain("€90")
    expect(html).toContain("3/4")
    expect(html).toContain("–")
  })
})

it("tells a change from the same value again", () => {
  expect(isSamePropertyValue(undefined, null)).toBe(true)
  expect(isSamePropertyValue({ start: "a" }, { start: "a" })).toBe(true)
  expect(isSamePropertyValue({ start: "a", end: "b" }, "a")).toBe(false)
  expect(isSamePropertyValue(["a"], ["a", "b"])).toBe(false)
})
