import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  createDataTableColumnHelper,
  type DataTableCommands,
  useDataTable,
  type UseDataTableOptions,
} from "@/registry/bases/base/hooks/use-data-table"
import {
  createDataTableSelectColumn,
  DataTable,
  DataTableColumnMenuActions,
  DataTableColumnMenuFilter,
  DataTableColumnMenuSort,
  DataTableColumnMenuTitle,
  DataTableContent,
  DataTableEmptyState,
  DataTableFooterRow,
  DataTableGroupRow,
  DataTablePagination,
  DataTableRow,
  DataTableRowCells,
  DataTableSearch,
  DataTableSelectionBar,
  DataTableSettings,
  DataTableSettingsActions,
  DataTableSettingsColumns,
  DataTableSettingsDensity,
  DataTableSettingsGrouping,
  DataTableSettingsLayout,
  DataTableToolbar,
} from "@/registry/bases/base/ui/data-table"

type Task = {
  id: string
  name: string
  stage: string | null
  points?: number
}
// One has no points at all, as a record without the property has.
const tasks: Task[] = [
  { id: "a", name: "Port the drag layer", stage: "done", points: 3 },
  { id: "b", name: "Check the filters", stage: null },
  { id: "c", name: "Write the notes", stage: "todo", points: 1 },
]
const helper = createDataTableColumnHelper<Task>()
const accessors = helper.columns([
  helper.accessor("name", { meta: { type: "text", label: "Task" } }),
  helper.accessor("stage", {
    meta: {
      type: "status",
      label: "Stage",
      options: [
        { value: "todo", label: "To do" },
        { value: "done", label: "Done" },
      ],
    },
  }),
  helper.accessor("points", {
    meta: { type: "number", label: "Points", aggregate: "sum" },
  }),
])
const columns = [createDataTableSelectColumn<Task>(), ...accessors]
/** With its rows in memory. */
type Options = Extract<UseDataTableOptions<Task>, { load?: undefined }>
const options: Options = {
  data: tasks,
  columns,
  getRowId: ({ id }) => id,
  now: 0,
}

/**
 * The markup, without the ids React makes from a part's place, or the place a
 * row of the app's says, as its height may be its own.
 */
const draw = (element: React.ReactElement) =>
  renderToStaticMarkup(element)
    .replace(/_R_\w*_|«\w+»|:[rR]\w*:/g, "id")
    .replaceAll(/ data-index="\d+"/g, "")

describe("our own table", () => {
  // The docs print these as where to start: whatever they need, an app has.
  it("is the parts an app can place", () => {
    function Composed() {
      const table = useDataTable({ ...options, paginate: true })
      return (
        <DataTable table={table}>
          <DataTableToolbar>
            <DataTableSearch />
          </DataTableToolbar>
          <DataTableContent
            renderRow={() => (
              <DataTableRow>
                <DataTableRowCells />
              </DataTableRow>
            )}
            renderGroup={() => <DataTableGroupRow />}
            renderColumnMenu={() => (
              <>
                <DataTableColumnMenuTitle />
                <DataTableColumnMenuSort />
                <DataTableColumnMenuFilter />
                <DataTableColumnMenuActions />
              </>
            )}
            renderSettings={() => (
              <>
                <DataTableSettingsDensity />
                <DataTableSettingsLayout />
                <DataTableSettingsGrouping />
                <DataTableSettingsColumns />
                <DataTableSettingsActions />
              </>
            )}
            renderFooter={() => <DataTableFooterRow />}
            empty={<DataTableEmptyState />}
          >
            <DataTableSelectionBar />
          </DataTableContent>
          <DataTablePagination />
        </DataTable>
      )
    }
    const line = draw(<DataTable {...options} paginate />)
    expect(line).toContain("Port the drag layer")
    expect(draw(<Composed />)).toBe(line)
  })
})

/** The table a set of options makes, read once. */
function readTable<Result>(
  own: Partial<Options>,
  read: (table: ReturnType<typeof useDataTable<Task>>) => Result
) {
  let result: Result | undefined
  function Reader() {
    const table = useDataTable<Task>({ ...options, ...own })
    result = read(table)
    return null
  }
  renderToStaticMarkup(<Reader />)
  return result
}
const order = (own: Partial<Options>, desc: boolean) =>
  readTable(
    { ...own, initialState: { sorting: [{ id: "points", desc }] } },
    (table) => table.getRowModel().rows.map(({ id }) => id)
  )
const run = (commands: DataTableCommands<Task>, id: string) =>
  readTable({ commands }, (table) =>
    table.canRunCommand(id, {
      row: table.getRowModel().rows[0],
      column: table.getColumn("points"),
    })
  )

// The table of defaults on the docs page, a row at a time: what a table does
// by itself, and that an app can say otherwise.
describe("a default is never a rule", () => {
  it("empty cells sort last, or first", () => {
    expect(order({}, false)).toEqual(["c", "a", "b"])
    expect(order({}, true)).toEqual(["a", "c", "b"])
    expect(order({ emptyValues: "first" }, true)).toEqual(["b", "a", "c"])
    const own = columns.map((column) =>
      column.meta?.type === "number"
        ? { ...column, meta: { ...column.meta, emptyValues: "first" as const } }
        : column
    )
    expect(order({ columns: own }, false)).toEqual(["b", "c", "a"])
  })

  it("the header ends in the settings, or doesn't", () => {
    const count = (own: Partial<Options>) =>
      readTable(own, (table) => table.getAllLeafColumns().length)
    expect(count({})).toBe(5)
    expect(count({ settings: false })).toBe(4)
  })

  it("rows have no menu until an app's command asks for one", () => {
    const has = (commands?: DataTableCommands<Task>) =>
      readTable({ commands }, (table) => table.options.meta?.hasRowMenu)
    expect(has()).toBe(false)
    expect(has({ archive: { label: "Archive", surfaces: ["row-menu"] } })).toBe(
      true
    )
  })

  it.each(["sort-ascending", "filter", "pin", "hide", "edit-cell", "select"])(
    "%s can be turned off",
    (id) => {
      expect(run({ [id]: false }, id)).toBe(false)
    }
  )

  it("groups follow the options with none last, or the app's own", () => {
    const groups = (own: Partial<Options>) => {
      const html = draw(<DataTable {...options} {...own} />)
      return [
        ...html.matchAll(
          /data-slot="data-table-group-row".*?sr-only">([^<]*)/g
        ),
      ].map(([, name]) => name)
    }
    expect(groups({ defaultGrouping: { by: "stage" } })).toEqual([
      "To do, 1",
      "Done, 1",
      "No value, 1",
    ])
    expect(
      groups({
        defaultGrouping: { by: "size" },
        getGroup: ({ points }) => ((points ?? 0) > 2 ? "Large" : "Small"),
        compareGroups: (left, right) => right.label.localeCompare(left.label),
      })
    ).toEqual(["Small, 2", "Large, 1"])
  })

  it("words and numbers are the app's", () => {
    const html = draw(
      <DataTable
        {...options}
        locale="pt-BR"
        labels={{ search: "Buscar" }}
        data={[{ id: "a", name: "Um", stage: null, points: 1234.5 }]}
      />
    )
    expect(html).toContain("Buscar")
    expect(html).toContain("1.234,5")
  })

  it("the settings go wherever an app puts them, or nowhere", () => {
    function Placed() {
      const table = useDataTable({ ...options, settings: false })
      return (
        <DataTable table={table}>
          <DataTableToolbar>
            <DataTableSettings />
          </DataTableToolbar>
          <DataTableContent />
        </DataTable>
      )
    }
    const [toolbar] = draw(<Placed />).split("<table")
    expect(toolbar).toContain("data-table-settings-trigger")
  })
})
