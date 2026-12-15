import {
  createDataTableColumnHelper,
  useDataTable,
} from "@/registry/bases/__base__/hooks/use-data-table"
import {
  createDataTableSelectColumn,
  DataTable,
  DataTableContent,
  DataTableColumnFilter,
} from "@/registry/bases/__base__/ui/data-table"

import { mountFixture } from "./mount"

const data = Array.from({ length: 2000 }, (_, index) => ({
  stage: "Stage " + String(index + 1).padStart(4, "0"),
}))
const helper = createDataTableColumnHelper<(typeof data)[number]>()
const columns = helper.columns([
  helper.accessor("stage", { meta: { type: "status", label: "Stage" } }),
])

function Filter() {
  const table = useDataTable({ data, columns })
  const column = table.getColumn("stage")
  return column && <DataTableColumnFilter column={column} table={table} />
}

const selectionColumns = [
  createDataTableSelectColumn<(typeof data)[number]>(),
  ...columns,
]
const selectionRows = data.slice(0, 3)
function Selection() {
  const table = useDataTable({
    data: selectionRows,
    columns: selectionColumns,
    enableRowSelection: (row) => row.index !== 1,
  })
  return (
    <DataTable>
      <DataTableContent table={table} />
    </DataTable>
  )
}

mountFixture({ filter: Filter, selection: Selection })
