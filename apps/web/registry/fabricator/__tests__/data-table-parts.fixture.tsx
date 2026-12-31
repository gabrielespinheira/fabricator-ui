import * as React from "react"

import {
  createDataTableColumnHelper,
  type DataTableCellChange,
  type DataTableCommands,
  type DataTableGroupingState,
  type DataTableQuery,
  useDataTable,
} from "@/registry/bases/base/hooks/use-data-table"
import {
  createGroupOrder,
  getValueGroup,
  groupRows,
} from "@/registry/bases/base/lib/data-table-group-model"
import {
  createDataTableSelectColumn,
  DataTable,
  DataTableColumnMenuActions,
  DataTableColumnMenuTitle,
  DataTableContent,
  DataTableEditorPopover,
  DataTableFooterRow,
  DataTableGroupRow,
  DataTablePagination,
  DataTableRow,
  DataTableRowSpan,
  DataTableSearch,
  DataTableSettings,
  DataTableSettingsColumns,
  DataTableSettingsDensity,
  DataTableToolbar,
  useCellEditor,
  useDataTableContext,
  useDataTableRow,
} from "@/registry/bases/base/ui/data-table"

import { mountFixture } from "./perf/mount"

declare global {
  interface Window {
    /** What the app was told, and how often a cell of its own drew. */
    __table: { told: unknown[]; draws: number; grouping?: unknown }
  }
}
window.__table = { told: [], draws: 0 }
const tell = (...what: unknown[]) => window.__table.told.push(what)

const STAGES = [
  { value: "doing", label: "Doing", tone: "info" },
  { value: "review", label: "Review", color: "#c026d3" },
  { value: "done", label: "Done", tone: "success" },
] as const
const PEOPLE = ["Maya Chen", "Leo Park", "Ana Souza"].map((name) => ({
  value: name,
  label: name,
}))

type Task = {
  id: string
  name: string
  stage: string | null
  owner: string
  points: number
  due: string
  isLocked: boolean
}

/** Every tenth is being done, one of a thousand has no stage. */
function createTasks(count: number): Task[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `t${index + 1}`,
    name: `Task ${index + 1}`,
    stage:
      index % 1000 === 999
        ? null
        : index % 10 === 0
          ? "doing"
          : index % 10 === 1
            ? "review"
            : "done",
    owner: PEOPLE[index % 3]?.value ?? "",
    points: (index * 7) % 13,
    due: `2026-12-${String((index % 28) + 1).padStart(2, "0")}`,
    isLocked: index % 4 === 3,
  }))
}
const few = createTasks(30)
const many = createTasks(10_000)
const getId = (task: Task) => task.id

const helper = createDataTableColumnHelper<Task>()
const accessors = helper.columns([
  helper.accessor("name", {
    meta: { type: "text", label: "Task", primary: true, editable: true },
  }),
  helper.accessor("stage", {
    meta: { type: "status", label: "Stage", options: [...STAGES] },
  }),
  helper.accessor("owner", {
    meta: { type: "person", label: "Owner", options: PEOPLE },
  }),
  helper.accessor("points", {
    meta: { type: "number", label: "Points", aggregate: "sum" },
  }),
  helper.accessor("due", { meta: { type: "date", label: "Due" } }),
])
const columns = [createDataTableSelectColumn<Task>(), ...accessors]
const box = { height: 560, width: 1100 }
const change = ({ rowId, columnId, value }: DataTableCellChange<Task>) =>
  tell("change", rowId, columnId, value)

function Line() {
  const [openId, setOpenId] = React.useState<string | null>(null)
  return (
    <DataTable
      data={few}
      columns={columns}
      getRowId={getId}
      paginate
      openId={openId}
      onRowClick={(row) => setOpenId(row.id)}
      style={box}
      aria-label="Tasks"
    />
  )
}

function Groups({
  data = many,
  paginate,
}: {
  data?: Task[]
  paginate?: boolean
}) {
  const [grouping, setGrouping] = React.useState<DataTableGroupingState>({
    by: "stage",
    collapsed: [],
    hidden: [],
  })
  React.useEffect(() => {
    window.__table.grouping = grouping
  }, [grouping])
  const table = useDataTable({
    data,
    columns,
    getRowId: getId,
    grouping,
    onGroupingChange: setGrouping,
    paginate,
  })
  React.useEffect(() => {
    window.__table.told = [Object.keys(table.state.rowSelection).length]
  }, [table.state.rowSelection])
  return (
    <DataTable table={table} style={box}>
      <DataTableContent />
      {paginate && <DataTablePagination />}
    </DataTable>
  )
}

const load = async ({ offset, limit, groupBy }: DataTableQuery) => {
  tell("load", offset, limit, groupBy)
  await new Promise((resolve) => setTimeout(resolve, 30))
  const { rows, groups } = groupRows(
    many,
    ({ stage }) => getValueGroup(stage, STAGES, { yes: "Yes", no: "No" }),
    { order: createGroupOrder(STAGES), noGroup: "No stage" }
  )
  return {
    rows: rows.slice(offset, offset + limit),
    total: many.length,
    groups,
  }
}
const remoteGrouping = { by: "stage" }
function Remote() {
  const table = useDataTable({
    load,
    columns,
    defaultGrouping: remoteGrouping,
  })
  return (
    <DataTable table={table} style={box}>
      <DataTableContent />
    </DataTable>
  )
}

/** A cell that counts its own draws, among commands written inline. */
function CountedName() {
  const { row } = useDataTableRow<Task>()
  window.__table.draws += 1
  return <span>{row.original.name}</span>
}
const countedColumns = [
  createDataTableSelectColumn<Task>(),
  helper.display({ id: "counted", cell: () => <CountedName /> }),
  ...accessors,
]
function Commands() {
  const [draws, redraw] = React.useReducer((count: number) => count + 1, 0)
  const commands: DataTableCommands<Task> = {
    pin: false,
    filter: false,
    "open-row": {
      canRun: ({ row }) => !row.original.isLocked,
      run: ({ row, source }) => tell("open", row.id, source),
    },
    "edit-cell": { canRun: ({ row }) => !row.original.isLocked },
    select: {
      canRun: ({ rows }) => rows.every((row) => !row.original.isLocked),
    },
    archive: {
      label: "Archive",
      shortcut: "e",
      surfaces: ["row-menu", "selection-bar"],
      run: ({ rows }) => tell("archive", ...rows.map((row) => row.id)),
    },
    copy: {
      label: "Copy name",
      surfaces: ["column-menu"],
      run: ({ column }) => tell("copy", column?.id),
    },
  }
  return (
    <>
      <button onClick={redraw}>Redraw {draws}</button>
      <DataTable
        data={few}
        columns={countedColumns}
        getRowId={getId}
        commands={commands}
        labels={{ rowOptions: (row) => `Task ${row} options` }}
        onCellChange={change}
        style={box}
      />
    </>
  )
}

function OwnerEditor() {
  const { value, commit, close, label } = useCellEditor<Task, string>()
  return (
    <DataTableEditorPopover>
      <input
        aria-label={label}
        defaultValue={value}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return
          commit(event.currentTarget.value)
          close()
        }}
      />
    </DataTableEditorPopover>
  )
}
const ownColumns = helper.columns([
  helper.accessor("name", {
    meta: { type: "text", label: "Task", primary: true },
    footer: ({ table }) => `${table.getRowCount()} tasks`,
  }),
  helper.accessor("owner", {
    meta: {
      type: "text",
      label: "Owner",
      editable: true,
      renderEditor: () => <OwnerEditor />,
    },
  }),
  helper.accessor("points", {
    meta: { type: "number", label: "Points", aggregate: "sum" },
  }),
])
function Size() {
  const table = useDataTableContext<Task>()
  return <p>{table.getRowCount()} in all</p>
}
function Parts() {
  const table = useDataTable({
    data: few,
    columns: ownColumns,
    getRowId: getId,
    settings: false,
    onCellChange: change,
    defaultGrouping: { by: "owner" },
    getGroup: (task) => ({
      id: task.owner,
      label: task.owner,
      color: "#0d9488",
    }),
  })
  const renderRow = React.useCallback(
    ({ row }: { row: { original: Task; index: number } }) =>
      row.index % 5 === 0 ? (
        <DataTableRow>
          <DataTableRowSpan>
            <p style={{ height: 96 }}>A note about {row.original.name}</p>
          </DataTableRowSpan>
        </DataTableRow>
      ) : (
        <DataTableRow />
      ),
    []
  )
  return (
    <DataTable table={table} style={box} variant="flat">
      <DataTableToolbar>
        <DataTableSearch />
        <Size />
        <DataTableSettings>
          <DataTableSettingsDensity />
          <DataTableSettingsColumns />
        </DataTableSettings>
      </DataTableToolbar>
      <DataTableContent
        renderRow={renderRow}
        renderGroup={(group) => (
          <DataTableGroupRow>
            {group.label} has {group.count}
          </DataTableGroupRow>
        )}
        renderColumnMenu={() => (
          <>
            <DataTableColumnMenuTitle />
            <p>My own words</p>
            <DataTableColumnMenuActions />
          </>
        )}
        renderFooter={() => (
          <>
            <DataTableFooterRow />
          </>
        )}
      />
    </DataTable>
  )
}

/** Columns no wider than their names, one without an icon, one that filters. */
const narrowColumns = helper.columns([
  helper.accessor("name", {
    size: 240,
    meta: { type: "text", label: "Task", primary: true, editable: true },
  }),
  helper.accessor("owner", {
    size: 100,
    meta: { type: "person", label: "Reviewer", options: PEOPLE },
  }),
  helper.accessor("stage", {
    size: 100,
    meta: { type: "status", label: "Stage", icon: null, options: [...STAGES] },
  }),
  helper.accessor("points", {
    size: 120,
    meta: { type: "number", label: "Points" },
  }),
])
const isScored = [{ id: "points", value: { operator: "gte", value: 0 } }]
function Heads() {
  return (
    <DataTable
      data={few}
      columns={narrowColumns}
      getRowId={getId}
      settings={false}
      initialState={{ columnFilters: isScored }}
      onCellChange={change}
      style={{ height: 560, width: 560 }}
    />
  )
}

/** A saved view that groups by a column the app has since taken away. */
function Gone() {
  return (
    <DataTable
      data={few}
      columns={columns}
      getRowId={getId}
      defaultGrouping={{ by: "gone" }}
      style={box}
    />
  )
}

mountFixture({
  line: Line,
  heads: Heads,
  gone: Gone,
  groups: () => <Groups />,
  pages: () => <Groups data={few} paginate />,
  remote: Remote,
  commands: Commands,
  parts: Parts,
})
