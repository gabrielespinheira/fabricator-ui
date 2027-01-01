import * as React from "react"
import {
  cellSelectionFeature,
  type ColumnOrderState,
  type ExpandedState,
  type RowSelectionState,
} from "@tanstack/react-table"

import {
  createDataTableColumnHelper,
  type DataTableCellChange,
  type DataTableQuery,
  useDataTable,
} from "@/registry/bases/base/hooks/use-data-table"
import {
  createDataTableSelectColumn,
  DataTable,
  DataTableContent,
  DataTablePagination,
  DataTableRowToggle,
  DataTableSearch,
  DataTableToolbar,
} from "@/registry/bases/base/ui/data-table"

import { mountFixture } from "./perf/mount"

declare global {
  interface Window {
    /** What the table told its app. */
    __heard: unknown[]
  }
}
window.__heard = []
const tell = (...what: unknown[]) => window.__heard.push(what)

// MARK: A wide table

type Account = { id: string; name: string; note: string } & Record<
  `m${number}`,
  number
>
const WIDE = 60
const accounts = Array.from({ length: 400 }, (_, index): Account => {
  const account: Account = {
    id: `a${index + 1}`,
    name: `Account ${index + 1}`,
    note: `Note ${index + 1}`,
  }
  for (let month = 1; month <= WIDE; month += 1)
    account[`m${month}`] = (index + 1) * month
  return account
})
const accountHelper = createDataTableColumnHelper<Account>()
const month = (index: number, editable = false) =>
  accountHelper.accessor((account) => account[`m${index}`], {
    id: `m${index}`,
    meta: {
      type: "number",
      label: `Month ${index}`,
      editable,
      aggregate: "sum",
    },
  })
const months = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, at) =>
    month(from + at, from + at === 2 || from + at === 40)
  )
const accountName = accountHelper.accessor("name", {
  meta: { type: "text", label: "Account", primary: true, pin: "start" },
})
const note = accountHelper.accessor("note", {
  meta: { type: "text", label: "Note", pin: "end" },
})
const wideColumns = [
  createDataTableSelectColumn<Account>(),
  ...accountHelper.columns([accountName, ...months(1, WIDE), note]),
]
const yearColumns = [
  createDataTableSelectColumn<Account>(),
  ...accountHelper.columns([
    accountName,
    ...Array.from({ length: WIDE / 12 }, (_, year) =>
      accountHelper.group({
        id: `year-${year + 1}`,
        header: `Year ${year + 1}`,
        columns: accountHelper.columns(months(year * 12 + 1, year * 12 + 12)),
      })
    ),
    note,
  ]),
]
const getAccountId = (account: Account) => account.id

function Wide({ columns, dir }: { columns: typeof wideColumns; dir?: "rtl" }) {
  const table = useDataTable({
    data: accounts,
    columns,
    getRowId: getAccountId,
    onCellChange: ({ rowId, columnId, value }: DataTableCellChange<Account>) =>
      tell("change", rowId, columnId, value),
  })
  return (
    <div dir={dir} style={{ padding: 24 }}>
      <DataTable
        table={table}
        style={{ height: 560, width: 1000 }}
        aria-label="Accounts"
      >
        <DataTableContent />
      </DataTable>
    </div>
  )
}

// MARK: A tree

type Work = {
  id: string
  name: string
  stage: string
  owner: string
  points: number
  under?: Work[]
}
const STAGES = [
  { value: "doing", label: "Doing", tone: "info" },
  { value: "review", label: "Review", tone: "warning" },
  { value: "done", label: "Done", tone: "success" },
] as const
const PEOPLE = ["Maya Chen", "Leo Park", "Ana Souza"].map((name) => ({
  value: name,
  label: name,
}))
const work = (id: string, name: string, under?: Work[]): Work => {
  const seed = [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0)
  return {
    id,
    name,
    stage: STAGES[seed % 3]?.value ?? "doing",
    owner: PEOPLE[seed % 3]?.value ?? "",
    points: under
      ? under.reduce((sum, { points }) => sum + points, 0)
      : 1 + (seed % 8),
    under,
  }
}
const plan: Work[] = [
  work("site", "Website refresh", [
    work("site-copy", "Rewrite the landing page"),
    work("site-build", "Build the pages", [
      work("site-home", "Home"),
      work("site-price", "Pricing"),
      work("site-docs", "Documentation"),
    ]),
    work("site-ship", "Ship it"),
  ]),
  work("app", "Mobile app", [
    work("app-sign", "Sign in with a passkey"),
    work("app-push", "Push notifications"),
  ]),
  work("hire", "Hire a designer"),
  ...Array.from({ length: 27 }, (_, index) =>
    work(
      `more-${index}`,
      `Project ${index + 1}`,
      index % 3 === 0
        ? [work(`more-${index}-a`, `Task of ${index + 1}`)]
        : undefined
    )
  ),
]
const workHelper = createDataTableColumnHelper<Work>()
const workFields = workHelper.columns([
  workHelper.accessor("name", {
    meta: { type: "text", label: "Work", primary: true },
  }),
  workHelper.accessor("stage", {
    meta: { type: "status", label: "Stage", options: [...STAGES] },
  }),
  workHelper.accessor("owner", {
    meta: { type: "person", label: "Owner", options: PEOPLE },
  }),
  workHelper.accessor("points", {
    meta: { type: "number", label: "Points", aggregate: "sum" },
  }),
])
const workColumns = [createDataTableSelectColumn<Work>(), ...workFields]
const getWorkId = (item: Work) => item.id
const getUnder = (item: Work) => item.under

function Tree({
  grouped,
  paged,
  editable,
  own,
}: {
  grouped?: boolean
  paged?: boolean
  editable?: boolean
  own?: boolean
}) {
  const [expanded, setExpanded] = React.useState<ExpandedState>({ site: true })
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const columns = React.useMemo(() => {
    if (own)
      return [
        ...workColumns,
        workHelper.display({
          id: "open",
          header: "Open",
          cell: () => <DataTableRowToggle className="own-toggle" />,
        }),
      ]
    if (!editable) return workColumns
    return workColumns.map((column) =>
      column.meta?.primary
        ? { ...column, meta: { ...column.meta, editable: true } }
        : column
    )
  }, [editable, own])
  const table = useDataTable({
    data: plan,
    columns,
    getRowId: getWorkId,
    getSubRows: getUnder,
    treeColumn: own ? false : undefined,
    state: { expanded, rowSelection },
    onExpandedChange: (change) => {
      const next = typeof change === "function" ? change(expanded) : change
      tell("expanded", next)
      setExpanded(next)
    },
    onRowSelectionChange: (change) => {
      const next = typeof change === "function" ? change(rowSelection) : change
      tell("picked", Object.keys(next))
      setRowSelection(next)
    },
    onCellChange: editable
      ? ({ rowId, value }: DataTableCellChange<Work>) =>
          tell("change", rowId, value)
      : undefined,
    paginate: paged,
    initialState: paged ? { pagination: { pageIndex: 0, pageSize: 10 } } : {},
    defaultGrouping: grouped ? { by: "stage" } : undefined,
  })
  return (
    <div style={{ padding: 24 }}>
      <DataTable
        table={table}
        onRowClick={(row) => tell("open", row.id)}
        style={{ height: 560, width: 900 }}
        aria-label="Plan"
      >
        <DataTableToolbar>
          <DataTableSearch />
        </DataTableToolbar>
        <DataTableContent />
        {paged && <DataTablePagination />}
      </DataTable>
    </div>
  )
}

/** Children that come when a row opens: the app adds them to its rows. */
function Lazy() {
  const [data, setData] = React.useState<Work[]>(() =>
    ["One", "Two", "Three"].map((name) => work(name.toLowerCase(), name))
  )
  const table = useDataTable({
    data,
    columns: workColumns,
    getRowId: getWorkId,
    getSubRows: getUnder,
    getRowCanExpand: (row) => row.depth === 0,
    commands: {
      "toggle-row": {
        run: ({ row, runDefault }) => {
          runDefault()
          if (!row || row.original.under) return
          setTimeout(
            () =>
              setData((items) =>
                items.map((item) =>
                  item.id === row.id
                    ? { ...item, under: [work(`${item.id}-a`, "Arrived")] }
                    : item
                )
              ),
            400
          )
        },
      },
    },
  })
  return (
    <div style={{ padding: 24 }}>
      <DataTable
        table={table}
        style={{ height: 320, width: 900 }}
        aria-label="Plan"
      >
        <DataTableContent />
      </DataTable>
    </div>
  )
}

const loadWork = async ({ offset, limit }: DataTableQuery) => ({
  rows: plan.slice(offset, offset + limit),
  total: plan.length,
})
function Loaded() {
  const table = useDataTable({
    load: loadWork,
    pageSize: 10,
    columns: workColumns,
    getRowId: getWorkId,
    getSubRows: getUnder,
  })
  return (
    <div style={{ padding: 24 }}>
      <DataTable
        table={table}
        style={{ height: 400, width: 900 }}
        aria-label="Plan"
      >
        <DataTableContent />
      </DataTable>
    </div>
  )
}

// MARK: Grouped headers

const headColumns = [
  createDataTableSelectColumn<Work>(),
  ...workHelper.columns([
    workHelper.accessor("name", {
      meta: { type: "text", label: "Work", primary: true, pin: "start" },
    }),
    workHelper.group({
      id: "state",
      header: "State",
      columns: workHelper.columns([
        workHelper.accessor("stage", {
          meta: { type: "status", label: "Stage", options: [...STAGES] },
        }),
        workHelper.accessor("owner", {
          meta: { type: "person", label: "Owner", options: PEOPLE },
        }),
      ]),
    }),
    workHelper.group({
      id: "size",
      header: "Size",
      columns: workHelper.columns([
        workHelper.accessor("points", {
          meta: { type: "number", label: "Points", aggregate: "sum" },
        }),
        workHelper.accessor((item) => item.points * 4, {
          id: "hours",
          meta: { type: "number", label: "Hours", aggregate: "sum" },
        }),
        workHelper.accessor((item) => item.points * 320, {
          id: "cost",
          meta: { type: "currency", label: "Cost", aggregate: "sum" },
        }),
      ]),
    }),
    workHelper.accessor("id", { meta: { type: "text", label: "Code" } }),
  ]),
]
function Heads({ width = 1000 }: { width?: number }) {
  const [columnOrder, setColumnOrder] = React.useState<ColumnOrderState>([])
  const table = useDataTable({
    data: plan,
    columns: headColumns,
    getRowId: getWorkId,
    state: { columnOrder },
    onColumnOrderChange: (change) => {
      const next = typeof change === "function" ? change(columnOrder) : change
      tell("order", next)
      setColumnOrder(next)
    },
  })
  return (
    <div style={{ padding: 24 }}>
      <DataTable table={table} style={{ height: 480, width }} aria-label="Plan">
        <DataTableContent />
      </DataTable>
    </div>
  )
}

// MARK: A feature of TanStack's that we don't draw

const extra = { cellSelectionFeature }
function Cells() {
  const table = useDataTable({
    data: plan,
    columns: workFields,
    getRowId: getWorkId,
    features: extra,
  })
  const picked = new Set(table.getSelectedCellIds())
  return (
    <div style={{ padding: 24 }}>
      <DataTable
        table={table}
        getCellProps={(cell) => ({
          "data-picked": picked.has(cell.id) ? "" : undefined,
          style: picked.has(cell.id)
            ? { background: "var(--surface-selected, #2563eb33)" }
            : undefined,
          onPointerDown: (event) =>
            event.shiftKey
              ? table.selectCellRange(
                  {
                    anchorRowId:
                      table.state.cellSelection[0]?.anchorRowId ?? cell.row.id,
                    anchorColumnId:
                      table.state.cellSelection[0]?.anchorColumnId ??
                      cell.column.id,
                    focusRowId: cell.row.id,
                    focusColumnId: cell.column.id,
                  },
                  { mode: "replace" }
                )
              : table.setFocusedCell(cell.row.id, cell.column.id),
        })}
        style={{ height: 400, width: 900 }}
        aria-label="Plan"
      >
        <DataTableContent />
      </DataTable>
      <output>{table.getSelectedCellCount()} cells</output>
    </div>
  )
}

mountFixture({
  wide: () => <Wide columns={wideColumns} />,
  rtl: () => <Wide columns={wideColumns} dir="rtl" />,
  years: () => <Wide columns={yearColumns} />,
  tree: () => <Tree />,
  editable: () => <Tree editable />,
  own: () => <Tree own />,
  grouped: () => <Tree grouped />,
  paged: () => <Tree paged />,
  lazy: () => <Lazy />,
  loaded: () => <Loaded />,
  heads: () => <Heads />,
  narrow: () => <Heads width={480} />,
  cells: () => <Cells />,
})
