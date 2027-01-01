import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  ArchiveIcon,
  CopyIcon,
  DownloadIcon,
  MoreHorizontalIcon,
} from "@fabricator-ui/icons-react-native"

import type {
  DataTableCellChange,
  DataTableCommands,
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
import { createPropertyColumns } from "@/registry/native/ui/data-table-properties"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { type PropertyDefinition } from "@/registry/native/ui/properties"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/registry/native/ui/sheet"
import { toast } from "@/registry/native/ui/toast"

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

type Task = {
  id: string
  title: string
  status: string | null
  owner: string
  isBlocked: boolean
  due: string
}

// The website's grouped tasks.
const TASK_STATUSES: DataTableOption[] = [
  { value: "todo", label: "To do", color: "gray" },
  { value: "doing", label: "In progress", color: "blue" },
  { value: "review", label: "In review", color: "#c026d3" },
  { value: "done", label: "Done", color: "green" },
]
const TASK_OWNERS: DataTableOption[] = [
  "Maya Chen",
  "Leo Park",
  "Ana Souza",
].map((name) => ({ value: name, label: name }))

const initialTasks: Task[] = [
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
].map((title, index) => ({
  id: `task-${index + 1}`,
  title,
  status: index === 7 ? null : (TASK_STATUSES[(index * 3) % 4]?.value ?? null),
  owner: TASK_OWNERS[index % 3]?.value ?? "",
  isBlocked: index % 5 === 4,
  due: `2026-12-${String(index * 2 + 3).padStart(2, "0")}`,
}))

const task = createDataTableColumnHelper<Task>()
const taskColumns = task.columns([
  createDataTableSelectColumn<Task>(),
  task.accessor("title", {
    meta: { type: "text", label: "Task", primary: true, editable: true },
    size: 200,
  }),
  task.accessor("status", {
    meta: {
      type: "status",
      label: "Status",
      options: TASK_STATUSES,
      editable: true,
    },
    size: 140,
  }),
  task.accessor("owner", {
    meta: {
      type: "person",
      label: "Owner",
      options: TASK_OWNERS,
      editable: true,
    },
    size: 160,
  }),
  task.accessor("isBlocked", {
    meta: { type: "boolean", label: "Blocked" },
    size: 100,
  }),
  task.accessor("due", {
    meta: { type: "date", label: "Due", editable: true },
  }),
])

function GroupedTable() {
  const [tasks, setTasks] = React.useState(initialTasks)
  const commands: DataTableCommands<Task> = {
    "copy-link": {
      label: "Copy link",
      icon: <CopyIcon />,
      surfaces: ["row-menu"],
      canRun: ({ rows }) => rows.length === 1,
      // An app writes the link to its clipboard here.
      run: ({ row }) => {
        toast.add({ title: `Copied the link to ${row?.original.title}` })
      },
    },
    archive: {
      label: "Archive",
      icon: <ArchiveIcon />,
      surfaces: ["row-menu", "selection-bar"],
      // Every picked row, wherever the menu was opened.
      run: ({ rows, table }) => {
        const ids = new Set(rows.map(({ id }) => id))
        setTasks((current) => current.filter(({ id }) => !ids.has(id)))
        table.resetRowSelection()
        toast.add({ title: `${ids.size} archived` })
      },
    },
  }
  return (
    <DataTable
      data={tasks}
      columns={taskColumns}
      getRowId={(item) => item.id}
      defaultGrouping={{ by: "status" }}
      commands={commands}
      onCellChange={({ rowId, columnId, value }) =>
        setTasks((current) =>
          current.map((item) =>
            item.id === rowId ? { ...item, [columnId]: value } : item
          )
        )
      }
      accessibilityLabel="Tasks"
      className="h-120 w-full"
    />
  )
}

type Asset = {
  id: string
  name: string
  properties: Record<string, unknown>
}

// The same list can drive a board's cards, a filter builder and a record.
const properties: PropertyDefinition[] = [
  {
    id: "status",
    name: "Status",
    type: "status",
    options: [
      { value: "draft", label: "Draft", group: "todo" },
      { value: "review", label: "In review", group: "inProgress" },
      { value: "approved", label: "Approved", group: "complete" },
    ],
  },
  {
    id: "channels",
    name: "Channels",
    type: "multi-select",
    options: ["Website", "Newsletter", "Social", "Print"].map((label) => ({
      value: label.toLowerCase(),
      label,
    })),
  },
  {
    id: "run",
    name: "Runs",
    type: "date",
    settings: { hasRange: true, dateFormat: "short", isDue: false },
  },
  { id: "alt", name: "Alt text", type: "text" },
  { id: "rating", name: "Rating", type: "rating" },
  { id: "isLicensed", name: "Licensed", type: "switch" },
]

const assetStatuses = ["approved", "review", "draft"]
const assetChannels = [["website"], ["website", "print"], [], ["social"]]
const initialAssets: Asset[] = [
  "Front desk",
  "Meeting room",
  "Quiet floor",
  "Lake at dawn",
  "Ridge line",
  "Hallway",
  "Shop window",
].map((name, index) => ({
  id: `asset-${index + 1}`,
  name,
  properties: {
    status: assetStatuses[index % 3],
    channels: assetChannels[index % 4],
    run:
      index % 3 === 2
        ? null
        : { start: `2026-12-0${index + 1}`, end: `2026-12-1${index + 1}` },
    alt: index % 2 ? "" : `${name}, without people`,
    rating: (index % 5) + 1,
    isLicensed: index % 4 !== 1,
  },
}))

const asset = createDataTableColumnHelper<Asset>()
const assetColumns = [
  createDataTableSelectColumn<Asset>(),
  ...asset.columns([
    asset.accessor("name", {
      meta: { type: "text", label: "Name", primary: true, editable: true },
      size: 160,
    }),
  ]),
  ...createPropertyColumns<Asset>(properties, { editable: true }),
]

function AssetsTable() {
  const [assets, setAssets] = React.useState(initialAssets)
  const [openId, setOpenId] = React.useState<string | null>(null)
  const open = assets.find(({ id }) => id === openId)
  return (
    <>
      <DataTable
        data={assets}
        columns={assetColumns}
        getRowId={(item) => item.id}
        openId={openId}
        onRowClick={(row) => setOpenId(row.id)}
        onCellChange={({ rowId, columnId, value }) =>
          setAssets((current) =>
            current.map((item) => {
              if (item.id !== rowId) return item
              return columnId === "name"
                ? { ...item, name: String(value) }
                : {
                    ...item,
                    properties: { ...item.properties, [columnId]: value },
                  }
            })
          )
        }
        accessibilityLabel="Media library"
        className="h-120 w-full"
      />
      <Sheet
        open={open !== undefined}
        onOpenChange={(isOpen) => {
          if (!isOpen) setOpenId(null)
        }}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{open?.name}</SheetTitle>
            <SheetDescription>
              {String(open?.properties.alt || "No alt text yet.")}
            </SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    </>
  )
}

type WorkItem = {
  id: string
  name: string
  owner: string
  hours: number
  items?: WorkItem[]
}

const workItems: WorkItem[] = [
  {
    id: "checkout",
    name: "Faster checkout",
    owner: "Maya Chen",
    hours: 56,
    items: [
      {
        id: "wallets",
        name: "Apple Pay and Google Pay",
        owner: "Leo Park",
        hours: 18,
        items: [
          {
            id: "domain",
            name: "Verify the store's domain",
            owner: "Leo Park",
            hours: 4,
          },
          {
            id: "button",
            name: "Show the button on the cart",
            owner: "Leo Park",
            hours: 14,
          },
        ],
      },
      {
        id: "address",
        name: "Fill in the address",
        owner: "Ana Souza",
        hours: 38,
      },
    ],
  },
  {
    id: "search",
    name: "Search by photo",
    owner: "Ana Souza",
    hours: 40,
    items: [
      { id: "index", name: "Index photos", owner: "Maya Chen", hours: 40 },
    ],
  },
]

const work = createDataTableColumnHelper<WorkItem>()
const workColumns = [
  createDataTableSelectColumn<WorkItem>(),
  ...work.columns([
    work.accessor("name", {
      meta: { type: "text", label: "Name", primary: true },
      size: 260,
    }),
    work.accessor("owner", { meta: { type: "text", label: "Owner" } }),
    work.accessor("hours", {
      meta: { type: "number", label: "Hours", aggregate: "sum" },
      size: 120,
    }),
  ]),
]

/** Rows under rows: a tap on a row's chevron shows what it holds. */
function TreeTable() {
  return (
    <DataTable
      data={workItems}
      columns={workColumns}
      getRowId={(item) => item.id}
      getSubRows={(item) => item.items}
      initialState={{ expanded: { checkout: true } }}
      accessibilityLabel="Roadmap"
      className="h-96 w-full"
    />
  )
}

type Region = { id: string; name: string; plan: number[]; sold: number[] }

const regions: Region[] = ["Nordics", "Iberia", "Germany", "Brazil"].map(
  (name, index) => ({
    id: `region-${index + 1}`,
    name,
    plan: [0, 1, 2, 3].map(
      (quarter) => 180 + ((index * 73 + quarter * 41) % 90)
    ),
    sold: [0, 1, 2, 3].map(
      (quarter) => 160 + ((index * 51 + quarter * 67) % 120)
    ),
  })
)

const region = createDataTableColumnHelper<Region>()
const regionColumns = region.columns([
  region.accessor("name", {
    meta: { type: "text", label: "Region", primary: true, pin: "start" },
    size: 120,
  }),
  ...[0, 1, 2, 3].map((quarter) =>
    region.group({
      id: `q${quarter + 1}`,
      header: `Q${quarter + 1} 2026`,
      columns: region.columns([
        region.accessor((item) => item.plan[quarter], {
          id: `q${quarter + 1}-plan`,
          meta: { type: "number", label: "Plan", aggregate: "sum" },
          size: 120,
        }),
        region.accessor((item) => item.sold[quarter], {
          id: `q${quarter + 1}-sold`,
          meta: { type: "number", label: "Sold", aggregate: "sum" },
          size: 120,
        }),
      ]),
    })
  ),
])

/** Columns under a shared header, whose name stays in view as they scroll. */
function ColumnGroupsTable() {
  return (
    <DataTable
      data={regions}
      columns={regionColumns}
      getRowId={(item) => item.id}
      accessibilityLabel="Sales by quarter"
      className="h-80 w-full"
    />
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
      <Example title="Groups and a menu per row" framed={false}>
        <GroupedTable />
      </Example>
      <Example title="Rows under rows" framed={false}>
        <TreeTable />
      </Example>
      <Example title="Columns under a header" framed={false}>
        <ColumnGroupsTable />
      </Example>
      <Example title="Columns from properties" framed={false}>
        <AssetsTable />
      </Example>
    </ExampleWrapper>
  )
}

export { DataTableExample }
