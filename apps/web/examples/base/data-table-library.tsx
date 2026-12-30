"use client"

import * as React from "react"
import { ArchiveIcon, DownloadIcon } from "lucide-react"

import {
  createDataTableColumnHelper,
  type DataTableCommands,
  useDataTable,
} from "@/styles/base-fabricator/hooks/use-data-table"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  createDataTableSelectColumn,
  DataTable,
  DataTableContent,
  DataTableEditorPopover,
  DataTableRow,
  DataTableRowSpan,
  DataTableSearch,
  DataTableSelectionBar,
  DataTableSettings,
  DataTableToolbar,
  useCellEditor,
  useDataTableRow,
} from "@/styles/base-fabricator/ui/data-table"
import { createPropertyColumns } from "@/styles/base-fabricator/ui/data-table-properties"
import { Progress } from "@/styles/base-fabricator/ui/progress"
import { type PropertyDefinition } from "@/styles/base-fabricator/ui/properties"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/styles/base-fabricator/ui/sheet"

type Asset = {
  id: string
  name: string
  image: string
  /** Which part of the picture a crop keeps, as an `object-position`. */
  focus: string
  /** From 0 to 1 while it uploads. */
  progress?: number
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
  { id: "isLicensed", name: "Licensed", type: "switch" },
]

const pictures = [
  ["Front desk", "1497366754035-f200968a6e72", "approved", ["website"]],
  [
    "Meeting room",
    "1497366811353-6870744d04b2",
    "review",
    ["website", "print"],
  ],
  ["Quiet floor", "1497215728101-856f4ea42174", "draft", []],
  ["Lake at dawn", "1501785888041-af3ef285b470", "approved", ["social"]],
  ["Ridge line", "1506905925346-21bda4d32df4", "review", ["newsletter"]],
  ["Hallway", "1497366216548-37526070297c", "approved", ["website", "social"]],
  ["Shop window", "1441986300917-64674bd600d8", "draft", ["print"]],
] as const
const initialAssets: Asset[] = [
  {
    id: "uploading",
    name: "Rooftop, evening",
    image: "",
    focus: "center",
    progress: 0.64,
    properties: {},
  },
  ...pictures.map(([name, photo, status, channels], index) => ({
    id: photo,
    name,
    image: `https://images.unsplash.com/photo-${photo}?w=1200&auto=format&fit=crop&q=80`,
    focus: "center",
    properties: {
      status,
      channels,
      run:
        index % 3 === 2
          ? null
          : {
              start: `2026-12-0${index + 1}`,
              end: `2026-12-1${index + 1}`,
            },
      alt: index % 2 ? "" : `${name}, without people`,
      isLicensed: index % 4 !== 1,
    },
  })),
]

const places = ["top", "center", "bottom"].flatMap((block) =>
  ["left", "center", "right"].map((inline) => `${inline} ${block}`)
)

/** An editor of your own: which part of the picture its thumbnail keeps. */
function FocusEditor() {
  const { row, value, commit, close } = useCellEditor<Asset, string>()
  return (
    <DataTableEditorPopover className="w-72">
      <div
        role="group"
        aria-label={`Keep in view of ${row.name}`}
        className="relative grid aspect-video grid-cols-3 overflow-hidden rounded-md"
      >
        <img
          src={row.image}
          alt=""
          className="absolute inset-0 size-full object-cover"
        />
        {places.map((place) => (
          <button
            key={place}
            type="button"
            aria-label={place}
            aria-pressed={place === value}
            onClick={() => {
              commit(place)
              close()
            }}
            className="relative grid place-items-center border border-white/40 outline-none hover:bg-white/30 focus-visible:bg-white/30 aria-pressed:bg-white/50"
          >
            <span className="size-2 rounded-full bg-white shadow-sm" />
          </button>
        ))}
      </div>
    </DataTableEditorPopover>
  )
}

const column = createDataTableColumnHelper<Asset>()
const columns = [
  createDataTableSelectColumn<Asset>(),
  ...column.columns([
    column.accessor("focus", {
      id: "focus",
      header: "Picture",
      size: 136,
      enableSorting: false,
      enableColumnFilter: false,
      meta: {
        label: "Picture",
        editable: true,
        renderEditor: () => <FocusEditor />,
      },
      cell: ({ row }) => (
        <img
          src={row.original.image}
          // It names the button that edits it.
          alt={`Crop of ${row.original.name}, ${row.original.focus}`}
          style={{ objectPosition: row.original.focus }}
          className="aspect-video h-(--density-40) rounded-md object-cover"
        />
      ),
    }),
    column.accessor("name", {
      meta: { type: "text", label: "Name", primary: true, editable: true },
    }),
  ]),
  ...createPropertyColumns<Asset>(properties, { editable: true }),
]

/** A row of your own: an upload has no cells yet. */
function AssetRow() {
  const { row } = useDataTableRow<Asset>()
  const { name, progress } = row.original
  if (progress === undefined) return <DataTableRow />
  return (
    <DataTableRow>
      <DataTableRowSpan>
        <div className="flex h-(--data-table-row-height) items-center gap-(--density-gap-12) px-(--density-16)">
          <span className="truncate font-medium">{name}</span>
          <Progress
            value={progress * 100}
            aria-label={`${name}, uploading`}
            className="w-40"
          />
          <span className="text-muted-foreground tabular-nums">
            {Math.round(progress * 100)}%
          </span>
        </div>
      </DataTableRowSpan>
    </DataTableRow>
  )
}
const renderRow = () => <AssetRow />

const isReady = (asset: Asset) => asset.progress === undefined

export default function DataTableLibrary() {
  const [assets, setAssets] = React.useState(initialAssets)
  const [openId, setOpenId] = React.useState<string | null>(null)
  const open = assets.find(({ id }) => id === openId)
  const alt =
    open && typeof open.properties.alt === "string" ? open.properties.alt : ""

  const commands: DataTableCommands<Asset> = {
    select: {
      canRun: ({ rows }) => rows.every((row) => isReady(row.original)),
    },
    download: {
      label: "Download",
      icon: <DownloadIcon />,
      surfaces: ["row-menu", "selection-bar"],
      canRun: ({ rows }) => rows.every((row) => isReady(row.original)),
      run: ({ rows }) => {
        for (const { original } of rows) window.open(original.image, "_blank")
      },
    },
    archive: {
      label: "Archive",
      icon: <ArchiveIcon />,
      surfaces: ["row-menu", "selection-bar"],
      run: ({ rows, table }) => {
        const ids = new Set(rows.map(({ id }) => id))
        setAssets((current) => current.filter(({ id }) => !ids.has(id)))
        table.resetRowSelection()
      },
    },
  }

  const table = useDataTable({
    data: assets,
    columns,
    commands,
    getRowId: (asset) => asset.id,
    settings: false,
    onCellChange: ({ rowId, columnId, value }) =>
      setAssets((current) =>
        current.map((asset) => {
          if (asset.id !== rowId) return asset
          return columnId === "name" || columnId === "focus"
            ? { ...asset, [columnId]: value }
            : {
                ...asset,
                properties: { ...asset.properties, [columnId]: value },
              }
        })
      ),
  })

  return (
    <>
      <DataTable
        table={table}
        aria-label="Media library"
        className="h-[36rem] w-full [--data-table-row-height:calc(var(--density-32)*2)]"
      >
        <DataTableToolbar>
          <DataTableSearch
            placeholder="Search pictures…"
            className="flex-1 basis-40 sm:max-w-80"
          />
          <DataTableSettings
            render={
              <Button variant="outline" size="icon" className="ms-auto" />
            }
          />
        </DataTableToolbar>
        <DataTableContent
          renderRow={renderRow}
          openId={openId}
          onRowClick={(row) => setOpenId(row.id)}
        >
          <DataTableSelectionBar />
        </DataTableContent>
      </DataTable>

      <Sheet
        open={open !== undefined}
        onOpenChange={(isOpen) => {
          if (!isOpen) setOpenId(null)
        }}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{open?.name}</SheetTitle>
            <SheetDescription>{alt || "No alt text yet."}</SheetDescription>
          </SheetHeader>
          {open && (
            <div className="px-(--density-gap-24)">
              <img src={open.image} alt={alt} className="w-full rounded-lg" />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
