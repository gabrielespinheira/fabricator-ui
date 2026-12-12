import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"

import {
  createDataTableColumnHelper,
  createDataTableSelectColumn,
  DataTable,
  DataTableContent,
  DataTablePagination,
  DataTableSearch,
  DataTableSelectionBar,
  DataTableToolbar,
  useDataTable,
} from "@/registry/native/ui/data-table"

const accounts = [
  { id: "1", name: "Orbit", seats: 12 },
  { id: "2", name: "Harbor", seats: 24 },
  { id: "3", name: "Summit", seats: 8 },
  { id: "4", name: "Signal", seats: 16 },
  { id: "5", name: "Studio", seats: 6 },
  { id: "6", name: "Bloom", seats: 14 },
]
type Account = (typeof accounts)[number]
const column = createDataTableColumnHelper<Account>()
const columns = column.columns([
  createDataTableSelectColumn<Account>(),
  column.accessor("name", {
    header: "Account",
    size: 132,
    meta: { type: "text", primary: true },
  }),
  column.accessor("seats", {
    header: "Seats",
    size: 120,
    meta: { type: "number", editable: true, aggregate: "sum" },
  }),
])
function DataTableExample() {
  const [data, setData] = React.useState(accounts)
  const table = useDataTable({
    columns,
    data,
    paginate: true,
    initialState: { pagination: { pageSize: 5, pageIndex: 0 } },
    getRowId: (row) => row.id,
    onCellChange: ({ rowId, value }) => {
      if (typeof value === "number")
        setData((current) =>
          current.map((row) =>
            row.id === rowId ? { ...row, seats: value } : row
          )
        )
    },
  })
  return (
    <ExampleWrapper>
      <Example title="Accounts" framed={false}>
        <DataTable className="w-full" defaultView={{ striped: true }}>
          <DataTableToolbar>
            <DataTableSearch table={table} placeholder="Search accounts" />
          </DataTableToolbar>
          <DataTableContent table={table} className="h-84" />
          <DataTableSelectionBar table={table} />
          <DataTablePagination table={table} pageSizes={[5, 10]} />
        </DataTable>
      </Example>
    </ExampleWrapper>
  )
}
export { DataTableExample }
