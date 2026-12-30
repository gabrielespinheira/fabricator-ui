"use client"

import {
  createDataTableColumnHelper,
  useDataTable,
} from "@/styles/base-fabricator/hooks/use-data-table"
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
  DataTableSettingsActions,
  DataTableSettingsColumns,
  DataTableSettingsDensity,
  DataTableSettingsGrouping,
  DataTableSettingsLayout,
  DataTableToolbar,
} from "@/styles/base-fabricator/ui/data-table"

type Member = { id: string; name: string; team: string; seats: number }

const members: Member[] = [
  { id: "maya", name: "Maya Chen", team: "Design", seats: 4 },
  { id: "leo", name: "Leo Park", team: "Engineering", seats: 9 },
  { id: "ana", name: "Ana Souza", team: "Design", seats: 2 },
  { id: "tom", name: "Tom Okafor", team: "Support", seats: 6 },
]

const column = createDataTableColumnHelper<Member>()
const columns = column.columns([
  createDataTableSelectColumn<Member>(),
  column.accessor("name", {
    meta: { type: "text", label: "Name", primary: true },
  }),
  column.accessor("team", {
    meta: {
      type: "status",
      label: "Team",
      options: ["Design", "Engineering", "Support"].map((team) => ({
        value: team,
        label: team,
      })),
    },
  }),
  column.accessor("seats", {
    meta: { type: "number", label: "Seats", aggregate: "sum" },
  }),
])

/** What `<DataTable data columns paginate />` draws, piece by piece. */
export default function DataTableComposed() {
  const table = useDataTable({
    data: members,
    columns,
    getRowId: (member) => member.id,
    paginate: true,
    defaultGrouping: { by: "team" },
  })
  return (
    <DataTable table={table} className="h-[28rem] w-full">
      <DataTableToolbar>
        <DataTableSearch />
      </DataTableToolbar>
      <DataTableContent
        renderRow={renderRow}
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

// Outside the component, so rows draw again only when their own data changes.
const renderRow = () => (
  <DataTableRow>
    <DataTableRowCells />
  </DataTableRow>
)
