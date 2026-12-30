"use client"

import * as React from "react"
import { ArchiveIcon, CopyIcon } from "lucide-react"

import {
  createDataTableColumnHelper,
  type DataTableCommands,
} from "@/styles/base-fabricator/hooks/use-data-table"
import {
  createDataTableSelectColumn,
  DataTable,
} from "@/styles/base-fabricator/ui/data-table"
import { toast } from "@/styles/base-fabricator/ui/toast"

type Task = {
  id: string
  title: string
  status: string | null
  owner: string
  isBlocked: boolean
  due: string
}

const statuses = [
  { value: "todo", label: "To do", color: "gray" },
  { value: "doing", label: "In progress", color: "blue" },
  { value: "review", label: "In review", color: "#c026d3" },
  { value: "done", label: "Done", color: "green" },
]
const owners = ["Maya Chen", "Leo Park", "Ana Souza"].map((name, index) => ({
  value: name,
  label: name,
  image: `/avatars/0${index + 1}.png`,
}))
const titles = [
  "Port the drag layer",
  "Check the date filters",
  "Write the release notes",
  "Record the demo",
  "Review the empty states",
  "Trace the slow scroll",
  "Name the new tokens",
  "Plan the beta",
  "Answer the feedback",
  "Update the icons",
  "Measure the first load",
  "Clean up the flags",
]
const initialTasks: Task[] = titles.map((title, index) => ({
  id: `task-${index + 1}`,
  title,
  status: index === 7 ? null : (statuses[(index * 3) % 4]?.value ?? null),
  owner: owners[index % 3]?.value ?? "",
  isBlocked: index % 5 === 4,
  due: `2026-12-${String(index * 2 + 3).padStart(2, "0")}`,
}))

const column = createDataTableColumnHelper<Task>()
const columns = column.columns([
  createDataTableSelectColumn<Task>(),
  column.accessor("title", {
    meta: { type: "text", label: "Task", primary: true, editable: true },
  }),
  column.accessor("status", {
    meta: {
      type: "status",
      label: "Status",
      options: statuses,
      editable: true,
    },
  }),
  column.accessor("owner", {
    meta: { type: "person", label: "Owner", options: owners, editable: true },
  }),
  column.accessor("isBlocked", {
    size: 136,
    meta: { type: "boolean", label: "Blocked" },
  }),
  column.accessor("due", { meta: { type: "date", label: "Due" } }),
])

export default function DataTableGroups() {
  const [tasks, setTasks] = React.useState(initialTasks)

  const commands: DataTableCommands<Task> = {
    "copy-link": {
      label: "Copy link",
      icon: <CopyIcon />,
      surfaces: ["row-menu"],
      canRun: ({ rows }) => rows.length === 1,
      run: ({ row }) =>
        navigator.clipboard.writeText(`https://example.com/${row?.id}`),
    },
    archive: {
      label: "Archive",
      icon: <ArchiveIcon />,
      shortcut: "e",
      surfaces: ["row-menu", "selection-bar"],
      // Every picked row, wherever the menu was opened.
      run: ({ rows, table }) => {
        const ids = new Set(rows.map(({ id }) => id))
        const before = tasks
        setTasks((current) => current.filter(({ id }) => !ids.has(id)))
        table.resetRowSelection()
        const toastId = toast.add({
          title: `${ids.size} archived`,
          actionProps: {
            children: "Undo",
            onClick: () => {
              setTasks(before)
              toast.close(toastId)
            },
          },
        })
      },
    },
  }

  return (
    <DataTable
      data={tasks}
      columns={columns}
      getRowId={(task) => task.id}
      defaultGrouping={{ by: "status" }}
      commands={commands}
      onCellChange={({ rowId, columnId, value }) =>
        setTasks((current) =>
          current.map((task) =>
            task.id === rowId ? { ...task, [columnId]: value } : task
          )
        )
      }
      aria-label="Tasks"
      className="h-[36rem] w-full"
    />
  )
}
