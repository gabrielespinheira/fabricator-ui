import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  createDataTableColumnHelper,
  useDataTable,
  type UseDataTableOptions,
} from "@/registry/bases/base/hooks/use-data-table"
import {
  DataTable,
  DataTableContent,
  DataTableSettings,
  DataTableToolbar,
} from "@/registry/bases/base/ui/data-table"

type Row = { id: string; name: string }

const data: Row[] = [{ id: "1", name: "Port the drag layer" }]
const helper = createDataTableColumnHelper<Row>()
const text = { type: "text" } as const

function draw(
  columns: UseDataTableOptions<Row>["columns"],
  options: Partial<UseDataTableOptions<Row>> = {},
  toolbar?: (table: ReturnType<typeof useDataTable<Row>>) => React.ReactNode
) {
  function Table() {
    const table = useDataTable<Row>({
      ...options,
      data,
      load: undefined,
      columns,
    })
    return (
      <DataTable>
        {toolbar && <DataTableToolbar>{toolbar(table)}</DataTableToolbar>}
        <DataTableContent table={table} />
      </DataTable>
    )
  }
  return renderToStaticMarkup(<Table />)
}

/** What the head cell of a column says, tags left out. */
function headOf(html: string, id: string) {
  const [, rest = ""] = html.split(`data-column-id="${id}"`)
  return (rest.split("</th>")[0] ?? "").replace(/^[^>]*>|<[^>]+>/g, " ")
}

describe("a column's header", () => {
  it("is its label, its text or its id", () => {
    const html = draw(
      helper.columns([
        helper.accessor("name", { header: "Task", meta: text }),
        helper.accessor("id", { meta: text }),
        helper.accessor((row) => row.name, {
          id: "labelled",
          header: "Ignored",
          meta: { ...text, label: "Label" },
        }),
      ])
    )
    expect(headOf(html, "name")).toContain("Task")
    expect(headOf(html, "id")).toContain("id")
    expect(headOf(html, "labelled")).toContain("Label")
    expect(headOf(html, "labelled")).not.toContain("Ignored")
  })

  it("is its own when it draws one, with the sort and menu around it", () => {
    const html = draw(
      helper.columns([
        helper.accessor("name", {
          header: ({ column }) => <em data-own={column.id}>Task name</em>,
          meta: { ...text, label: "Task" },
        }),
      ])
    )
    const head = html.split('data-column-id="name"')[1]?.split("</th>")[0] ?? ""
    expect(head).toMatch(/data-slot="data-table-sort"[\s\S]*data-own="name"/)
    expect(headOf(html, "name")).toContain("Task name")
    // Menus and the resize handle still go by the label.
    expect(head).toContain('aria-label="Task options"')
    expect(head).toContain('aria-label="Resize Task"')
  })
})

describe("the settings button", () => {
  const columns = helper.columns([helper.accessor("name", { meta: text })])
  const actions = helper.display({ id: "row", meta: { kind: "actions" } })
  const trigger = 'data-slot="data-table-settings-trigger"'

  it("sits at the end of the header by default", () => {
    const html = draw(columns)
    expect(html).toContain('data-column-id="options"')
    expect(html).toContain(trigger)
  })

  it("leaves with its column", () => {
    const html = draw(columns, { settings: false })
    expect(html).not.toContain('data-column-id="options"')
    expect(html).not.toContain(trigger)
  })

  it("goes in the app's toolbar instead", () => {
    const html = draw(columns, { settings: false }, (table) => (
      <DataTableSettings table={table} render={<button type="button" />} />
    ))
    expect(html.split(trigger)).toHaveLength(2)
    expect(html.indexOf(trigger)).toBeLessThan(html.indexOf("<table"))
    expect(html).not.toContain("cn-data-table-settings-trigger")
  })

  it("leaves a named head over the row actions", () => {
    const html = draw([...columns, actions], { settings: false })
    expect(html).not.toContain(trigger)
    expect(headOf(html, "row")).toContain("row")
  })
})
