import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  ArchiveIcon,
  DownloadIcon,
  MoreHorizontalIcon,
} from "@fabricator-ui/icons-react-native"

import type {
  DataTableCellChange,
  DataTableOption,
} from "@/registry/fabricator/shared/hooks/use-data-table"
import { Button } from "@/registry/native/ui/button"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"

type Account = {
  id: string
  company: string
  stage: string
  owner: string
  segments: string[]
  value: number
  probability: number
  health: number
  seats: number
  lastContact: string
  website: string
  active: boolean
}

// The website demo's accounts, statuses, owners and segments.
const STAGES: DataTableOption[] = [
  { value: "lead", label: "Lead", tone: "neutral" },
  { value: "qualified", label: "Qualified", tone: "info" },
  { value: "proposal", label: "Proposal", tone: "info" },
  { value: "negotiation", label: "Negotiation", tone: "warning" },
  { value: "won", label: "Won", tone: "success" },
  { value: "lost", label: "Lost", tone: "destructive" },
]

const OWNERS: DataTableOption[] = [
  "Maya Chen",
  "Leo Hartman",
  "Priya Raman",
  "Tom Okafor",
  "Elena Rossi",
  "Nora Lind",
  "Diego Alvarez",
  "Hana Sato",
].map((name) => ({ value: name, label: name }))

const SEGMENTS: DataTableOption[] = [
  { value: "Enterprise", label: "Enterprise", tone: "info" },
  { value: "Mid-Market", label: "Mid-Market" },
  { value: "SMB", label: "SMB" },
  { value: "Expansion", label: "Expansion", tone: "success" },
  { value: "Renewal", label: "Renewal", tone: "warning" },
  { value: "New Logo", label: "New Logo" },
]

const NAMES = ["Maple", "Coral", "Summit", "Echo", "Blue", "Vector", "Atlas"]
const KINDS = ["Analytics", "Works", "Energy", "Systems", "Health", "Cloud"]

// One fixed "today", so every run shows the same relative dates.
const NOW = Date.UTC(2026, 10, 12, 12)
const DAY = 86_400_000

// Seeded, so every visit builds the same accounts.
function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let next = Math.imul(state ^ (state >>> 15), 1 | state)
    next = (next + Math.imul(next ^ (next >>> 7), 61 | next)) ^ next
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296
  }
}

function getAccounts(count: number): Account[] {
  const random = createRandom(42)
  const pick = <T,>(items: T[]) => items[Math.floor(random() * items.length)]
  return Array.from({ length: count }, (_, index) => {
    const company = `${pick(NAMES)} ${pick(KINDS)}`
    const stage = pick(STAGES).value
    return {
      id: `acc-${index + 1}`,
      company,
      stage,
      owner: pick(OWNERS).value,
      segments: SEGMENTS.filter(() => random() > 0.62).map(
        (item) => item.value
      ),
      value: Math.round(2_000 + random() ** 2 * 640_000),
      probability:
        stage === "won"
          ? 1
          : stage === "lost"
            ? 0
            : Math.round(random() * 90 + 5) / 100,
      health: Math.round(random() * 100),
      seats: Math.round(5 + random() * 1_200),
      lastContact: new Date(
        NOW - Math.floor(random() ** 1.6 * 540) * DAY
      ).toISOString(),
      website: `https://${company.toLowerCase().replace(" ", "-")}.example.com`,
      active: random() > 0.18,
    }
  })
}

const column = createDataTableColumnHelper<Account>()

const columns = column.columns([
  createDataTableSelectColumn<Account>(),
  column.accessor("company", {
    meta: {
      type: "text",
      label: "Company",
      primary: true,
      pin: "start",
      aggregate: "count",
      editable: true,
    },
    size: 150,
  }),
  column.accessor("stage", {
    meta: {
      type: "status",
      label: "Stage",
      options: STAGES,
      aggregate: "unique",
      editable: true,
    },
    size: 140,
  }),
  column.accessor("owner", {
    meta: { type: "person", label: "Owner", options: OWNERS, editable: true },
    size: 170,
  }),
  column.accessor("segments", {
    meta: {
      type: "tags",
      label: "Segments",
      options: SEGMENTS,
      editable: true,
    },
    size: 200,
  }),
  column.accessor("value", {
    meta: {
      type: "currency",
      label: "Pipeline",
      format: { fractionDigits: 0 },
      aggregate: "sum",
      editable: true,
    },
  }),
  column.accessor("probability", {
    meta: {
      type: "percent",
      label: "Win rate",
      aggregate: "average",
      editable: true,
    },
  }),
  column.accessor("health", {
    meta: {
      type: "progress",
      label: "Health",
      aggregate: "average",
      editable: true,
    },
  }),
  column.accessor("seats", {
    meta: { type: "number", label: "Seats", aggregate: "sum", editable: true },
  }),
  column.accessor("lastContact", {
    meta: {
      type: "date",
      label: "Last contact",
      format: { relative: true },
      aggregate: "max",
    },
  }),
  column.accessor("website", {
    meta: { type: "link", label: "Website" },
  }),
  column.accessor("active", {
    meta: {
      type: "boolean",
      label: "Active",
      aggregate: "checked",
      editable: true,
    },
    size: 100,
  }),
  column.display({
    id: "actions",
    size: 44,
    meta: { kind: "actions" },
    cell: ({ row }) => (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" />}
          accessibilityLabel={`Actions for ${row.original.company}`}
        >
          <MoreHorizontalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuItem>Open account</DropdownMenuItem>
            <DropdownMenuItem>Copy account ID</DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive">Archive</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  }),
])

function useAccounts(count: number) {
  const [data, setData] = React.useState(() => getAccounts(count))
  const onCellChange = React.useCallback(
    ({ row, columnId, value }: DataTableCellChange<Account>) =>
      setData((current) =>
        current.map((item) =>
          item.id === row.id ? { ...item, [columnId]: value } : item
        )
      ),
    []
  )
  return { data, onCellChange }
}

function AccountsTable() {
  const { data, onCellChange } = useAccounts(400)
  const table = useDataTable({
    columns,
    data,
    now: NOW,
    getRowId: (row) => row.id,
    initialState: { sorting: [{ id: "value", desc: true }] },
    onCellChange,
  })
  return (
    <DataTable className="w-full" defaultView={{ numbered: true }}>
      <DataTableToolbar>
        <DataTableSearch table={table} placeholder="Search accounts…" />
      </DataTableToolbar>
      <DataTableContent table={table} className="h-120">
        <DataTableSelectionBar table={table}>
          <Button variant="ghost" size="icon-sm" accessibilityLabel="Export">
            <DownloadIcon />
          </Button>
          <Button variant="ghost" size="icon-sm" accessibilityLabel="Archive">
            <ArchiveIcon />
          </Button>
        </DataTableSelectionBar>
      </DataTableContent>
    </DataTable>
  )
}

function PagedTable() {
  const { data, onCellChange } = useAccounts(42)
  const table = useDataTable({
    columns,
    data,
    now: NOW,
    paginate: true,
    getRowId: (row) => row.id,
    initialState: {
      pagination: { pageSize: 8, pageIndex: 0 },
      columnVisibility: { segments: false, probability: false, health: false },
    },
    onCellChange,
  })
  return (
    <DataTable
      className="w-full"
      variant="flat"
      defaultView={{ striped: true, size: "sm" }}
    >
      <DataTableContent table={table} className="max-h-116" />
      <DataTablePagination table={table} pageSizes={[8, 16, 32]} />
    </DataTable>
  )
}

function DataTableExample() {
  return (
    <ExampleWrapper>
      <Example title="Accounts" framed={false}>
        <AccountsTable />
      </Example>
      <Example title="Pages, flat and striped" framed={false}>
        <PagedTable />
      </Example>
    </ExampleWrapper>
  )
}

export { DataTableExample }
