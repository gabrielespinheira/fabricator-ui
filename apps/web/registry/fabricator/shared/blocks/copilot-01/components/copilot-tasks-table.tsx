"use client"

import { COPILOT_COLUMNS } from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-columns"
import {
  COPILOT_NOW,
  type CopilotTask,
} from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-tasks"
import { useDataTable } from "@/registry/bases/__base__/hooks/use-data-table"
import {
  DataTable,
  DataTableContent,
  DataTableSearch,
  DataTableToolbar,
} from "@/registry/bases/__base__/ui/data-table"

export function CopilotTasksTable({
  tasks,
}: {
  tasks: readonly CopilotTask[]
}) {
  const table = useDataTable({
    columns: COPILOT_COLUMNS,
    data: tasks,
    now: COPILOT_NOW,
    getRowId: (row) => row.id,
    initialState: { sorting: [{ id: "due", desc: false }] },
  })

  return (
    <DataTable className="min-h-0 w-full flex-1">
      <DataTableToolbar>
        <DataTableSearch table={table} placeholder="Search tasks…" />
      </DataTableToolbar>
      <DataTableContent table={table} />
    </DataTable>
  )
}
