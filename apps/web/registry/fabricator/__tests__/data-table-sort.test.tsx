import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it } from "vitest"

import {
  createDataTableColumnHelper,
  useDataTable,
} from "@/registry/bases/base/hooks/use-data-table"
import { queryRows } from "@/registry/bases/base/lib/data-table-model"

const data = ["x", "y", "x", "unknown", "", "y"].map((owner, id) => ({
  owner,
  id,
}))
const helper = createDataTableColumnHelper<(typeof data)[number]>()
const options = [
  { value: "x", label: "Zoe" },
  { value: "y", label: "Adam" },
  { value: "x", label: "Aaron" },
]
const owner = { type: "person", label: "Owner", options } as const
const id = { type: "number", label: "ID" } as const

it.each([true, false])(
  "matches server ordering with a secondary sort (descending %s)",
  (desc) => {
    const sorting = [
      { id: "owner", desc },
      { id: "id", desc: true },
    ]
    const columns = helper.columns([
      helper.accessor("owner", { meta: owner }),
      helper.accessor("id", { meta: id }),
    ])
    function Rows() {
      const table = useDataTable({ data, columns, initialState: { sorting } })
      return table
        .getRowModel()
        .rows.map((row) => row.original.id)
        .join(",")
    }
    const server = queryRows(data, { sorting }, { owner, id }, (row, key) =>
      key === "owner" ? row.owner : row.id
    )
    expect(renderToStaticMarkup(<Rows />)).toBe(
      server.map((row) => row.id).join(",")
    )
  }
)

it("keeps a custom comparator ahead of the option label sort", () => {
  const columns = helper.columns([
    helper.accessor("owner", {
      meta: owner,
      sortFn: (a, b) => b.original.id - a.original.id,
    }),
  ])
  function Rows() {
    const table = useDataTable({
      data,
      columns,
      initialState: { sorting: [{ id: "owner", desc: false }] },
    })
    return table
      .getRowModel()
      .rows.map((row) => row.original.id)
      .join(",")
  }
  expect(renderToStaticMarkup(<Rows />)).toBe("5,4,3,2,1,0")
})

const nullable = createDataTableColumnHelper<{ name: string | null }>()
const names = ["b", null, "a", ""].map((name) => ({ name }))
const text = { type: "text", label: "Name" } as const

it.each([
  { desc: false, emptyValues: undefined, order: "a,b,-,-" },
  { desc: true, emptyValues: undefined, order: "b,a,-,-" },
  { desc: false, emptyValues: "first", order: "-,-,a,b" },
  { desc: true, emptyValues: "first", order: "-,-,b,a" },
] as const)(
  "keeps empty values at their end (descending $desc, $emptyValues)",
  ({ desc, emptyValues, order }) => {
    const sorting = [{ id: "name", desc }]
    function Rows({ byColumn }: { byColumn: boolean }) {
      const table = useDataTable({
        data: names,
        columns: nullable.columns([
          nullable.accessor("name", {
            meta: byColumn ? { ...text, emptyValues } : text,
          }),
        ]),
        emptyValues: byColumn ? undefined : emptyValues,
        initialState: { sorting },
      })
      return table
        .getRowModel()
        .rows.map((row) => row.original.name || "-")
        .join(",")
    }
    expect(renderToStaticMarkup(<Rows byColumn={false} />)).toBe(order)
    expect(renderToStaticMarkup(<Rows byColumn />)).toBe(order)
    const read = (row: { name: string | null }) => row.name
    const say = (rows: typeof names) =>
      rows.map((row) => row.name || "-").join(",")
    expect(
      say(queryRows(names, { sorting, emptyValues }, { name: text }, read))
    ).toBe(order)
    expect(
      say(
        queryRows(names, { sorting }, { name: { ...text, emptyValues } }, read)
      )
    ).toBe(order)
  }
)
