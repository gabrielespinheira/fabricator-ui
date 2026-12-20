"use client"

import {
  COPILOT_NOW,
  COPILOT_PEOPLE,
  type CopilotTask,
} from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-tasks"
import {
  createDataTableColumnHelper,
  useDataTable,
  type DataTableOption,
} from "@/registry/bases/__base__/hooks/use-data-table"
import {
  DataTable,
  DataTableContent,
  DataTableSearch,
  DataTableToolbar,
} from "@/registry/bases/__base__/ui/data-table"

const STATUSES: DataTableOption[] = [
  { value: "todo", label: "To do", tone: "neutral" },
  { value: "in-progress", label: "In progress", tone: "info" },
  { value: "review", label: "In review", tone: "warning" },
  { value: "done", label: "Done", tone: "success" },
]

const PRIORITIES: DataTableOption[] = [
  { value: "urgent", label: "Urgent", tone: "destructive" },
  { value: "high", label: "High", tone: "warning" },
  { value: "medium", label: "Medium", tone: "info" },
  { value: "low", label: "Low", tone: "neutral" },
]

const OWNERS: DataTableOption[] = COPILOT_PEOPLE.map((person) => ({
  value: person,
  label: person,
}))

const column = createDataTableColumnHelper<CopilotTask>()

const columns = column.columns([
  column.accessor("title", {
    meta: { type: "text", label: "Task", primary: true, aggregate: "count" },
    size: 260,
  }),
  column.accessor("status", {
    meta: { type: "status", label: "Status", options: STATUSES },
  }),
  column.accessor("owner", {
    meta: { type: "person", label: "Owner", options: OWNERS },
    size: 170,
  }),
  column.accessor("priority", {
    meta: { type: "status", label: "Priority", options: PRIORITIES },
  }),
  column.accessor("due", {
    meta: { type: "date", label: "Due", format: { relative: true } },
  }),
])

export function CopilotTasksTable({
  tasks,
}: {
  tasks: readonly CopilotTask[]
}) {
  const table = useDataTable({
    columns,
    data: tasks as CopilotTask[],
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
