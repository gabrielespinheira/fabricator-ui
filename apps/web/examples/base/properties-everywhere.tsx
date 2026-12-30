"use client"

import * as React from "react"

import {
  createDataTableColumnHelper,
  useDataTable,
} from "@/styles/base-fabricator/hooks/use-data-table"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  DataTable,
  DataTableContent,
} from "@/styles/base-fabricator/ui/data-table"
import { createPropertyColumns } from "@/styles/base-fabricator/ui/data-table-properties"
import {
  FilterBuilderPopover,
  NO_FILTERS,
  type PropertyFilterGroup,
  queryRecords,
} from "@/styles/base-fabricator/ui/filter-builder"
import { Kanban, KanbanBoard } from "@/styles/base-fabricator/ui/kanban"
import {
  definePropertyType,
  PropertyAdd,
  type PropertyDefinition,
  type PropertyFile,
  PropertyList,
  PropertyTypesProvider,
  usePropertyTypes,
} from "@/styles/base-fabricator/ui/properties"
import {
  RecordView,
  type RecordViewMode,
} from "@/styles/base-fabricator/ui/record-view"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

type Launch = { id: string; title: string; values: Record<string, unknown> }

const sizes = [1, 2, 3, 5, 8]

// A type of our own, which reads and edits the same in all four places.
const effort = definePropertyType({
  type: "effort",
  name: "Effort",
  filterAs: "number",
  format: (value) => (typeof value === "number" ? `${value} days` : ""),
  renderEditor: ({ property, value, onValueChange }) => (
    <div role="group" aria-label={property.name} className="flex gap-px">
      {sizes.map((size) => (
        <Button
          key={size}
          size="icon-sm"
          variant={value === size ? "secondary" : "ghost"}
          aria-pressed={value === size}
          onClick={() => onValueChange(value === size ? null : size)}
        >
          {size}
        </Button>
      ))}
    </div>
  ),
})
const types = [effort]

// The one list. The board takes its columns from Status.
const initialProperties: PropertyDefinition[] = [
  {
    id: "status",
    name: "Status",
    type: "status",
    options: [
      { value: "planned", label: "Planned", group: "todo", color: "gray" },
      { value: "doing", label: "Doing", group: "inProgress", color: "blue" },
      { value: "live", label: "Live", group: "complete", color: "green" },
    ],
  },
  {
    id: "owner",
    name: "Owner",
    type: "person",
    options: [
      { value: "maya", label: "Maya Chen", image: "/avatars/01.png" },
      { value: "daniel", label: "Daniel Okafor", image: "/avatars/02.png" },
      { value: "nora", label: "Nora Ahmed" },
    ],
  },
  {
    id: "channels",
    name: "Channels",
    type: "multi-select",
    options: [
      { value: "email", label: "Email", color: "purple" },
      { value: "social", label: "Social", color: "orange" },
      { value: "print", label: "Print", color: "teal" },
    ],
  },
  {
    id: "runs",
    name: "Runs",
    type: "date",
    settings: { hasRange: true, isDue: false },
  },
  { id: "effort", name: "Effort", type: "effort" },
  { id: "files", name: "Files", type: "files" },
]

const brief: PropertyFile = {
  id: "brief",
  name: "Brief.pdf",
  size: 482_000,
  url: "/files/brief.pdf",
}

const initialLaunches: Launch[] = [
  {
    id: "spring",
    title: "Spring collection",
    values: {
      status: "doing",
      owner: "maya",
      channels: ["email", "social"],
      runs: { start: "2027-03-01", end: "2027-03-21" },
      effort: 8,
      files: [brief],
    },
  },
  {
    id: "guide",
    title: "Size guide",
    values: {
      status: "planned",
      owner: "nora",
      channels: ["print"],
      runs: { start: "2027-02-08", end: "2027-02-12" },
      effort: 3,
    },
  },
  {
    id: "referral",
    title: "Referral credit",
    values: { status: "planned", owner: "daniel", effort: 2 },
  },
  {
    id: "wallet",
    title: "Wallet payments",
    values: {
      status: "live",
      owner: "daniel",
      channels: ["email"],
      runs: { start: "2026-12-07", end: "2026-12-18" },
      effort: 5,
    },
  },
]

const getValue = (launch: Launch, propertyId: string) =>
  launch.values[propertyId]
const setValue = (launch: Launch, propertyId: string, value: unknown) => ({
  ...launch,
  values: { ...launch.values, [propertyId]: value },
})

/** A real app uploads here and returns the stored address. */
async function storeFiles(files: File[]): Promise<PropertyFile[]> {
  return files.map((file) => ({
    id: crypto.randomUUID(),
    name: file.name,
    type: file.type,
    size: file.size,
    url: URL.createObjectURL(file),
  }))
}

const column = createDataTableColumnHelper<Launch>()

function Launches() {
  const [properties, setProperties] = React.useState(initialProperties)
  const [launches, setLaunches] = React.useState(initialLaunches)
  const [filter, setFilter] = React.useState<PropertyFilterGroup>(NO_FILTERS)
  const [view, setView] = React.useState("board")
  const [openId, setOpenId] = React.useState<string | null>(null)
  const [mode, setMode] = React.useState<RecordViewMode>("side")
  const known = usePropertyTypes()

  const open = launches.find(({ id }) => id === openId)
  const found = React.useMemo(
    () =>
      queryRecords(launches, { properties, getValue, filter, types: known }),
    [filter, known, launches, properties]
  )

  const change = (id: string, next: (launch: Launch) => Launch) =>
    setLaunches((list) =>
      list.map((launch) => (launch.id === id ? next(launch) : launch))
    )
  const save = (id: string, propertyId: string, value: unknown) =>
    change(id, (launch) =>
      propertyId === "title"
        ? { ...launch, title: String(value) }
        : setValue(launch, propertyId, value)
    )

  // What every editor needs, wherever it opens.
  const editing = React.useMemo(
    () => ({
      onOptionCreate: (property: PropertyDefinition, label: string) => {
        const value = crypto.randomUUID()
        setProperties((list) =>
          list.map((entry) =>
            entry.id === property.id
              ? {
                  ...entry,
                  options: [...(entry.options ?? []), { value, label }],
                }
              : entry
          )
        )
        return value
      },
      onFilesAdd: (_: PropertyDefinition, files: File[]) => storeFiles(files),
    }),
    []
  )

  const columns = React.useMemo(
    () => [
      ...column.columns([
        column.accessor("title", {
          meta: {
            type: "text",
            label: "Launch",
            primary: true,
            editable: true,
          },
        }),
      ]),
      ...createPropertyColumns<Launch>(properties, {
        getValue,
        types: known,
        editable: true,
        ...editing,
      }),
    ],
    [editing, known, properties]
  )
  const table = useDataTable({
    data: found,
    columns,
    getRowId: ({ id }) => id,
    settings: false,
    onCellChange: ({ rowId, columnId, value }) => save(rowId, columnId, value),
  })

  return (
    <div className="flex w-full min-w-0 flex-col gap-(--density-gap-12)">
      <div className="flex items-center gap-(--density-gap-8)">
        <ToggleGroup
          aria-label="Show as"
          variant="outline"
          size="sm"
          value={[view]}
          onValueChange={([next]) => {
            if (next) setView(next)
          }}
        >
          <ToggleGroupItem value="board">Board</ToggleGroupItem>
          <ToggleGroupItem value="table">Table</ToggleGroupItem>
        </ToggleGroup>
        <FilterBuilderPopover
          properties={properties}
          value={filter}
          onValueChange={setFilter}
        />
        <span className="ms-auto type-sm text-muted-foreground tabular-nums">
          {found.length} of {launches.length}
        </span>
      </div>

      {view === "board" ? (
        <Kanban
          label="Launches"
          items={found}
          properties={properties}
          groupBy="status"
          getValue={getValue}
          setValue={setValue}
          onCardsChange={(moved) => setLaunches(moved.apply)}
        >
          {(board) => (
            <KanbanBoard
              board={board}
              openId={openId}
              onOpenCard={({ id }) => setOpenId(id)}
            />
          )}
        </Kanban>
      ) : (
        <DataTable table={table} aria-label="Launches" className="h-96">
          <DataTableContent
            openId={openId}
            onRowClick={({ id }) => setOpenId(id)}
          />
        </DataTable>
      )}

      <RecordView
        open={open !== undefined}
        onOpenChange={(isOpen) => {
          if (!isOpen) setOpenId(null)
        }}
        mode={mode}
        onModeChange={setMode}
        context="Launches"
        recordId={open?.id}
        title={open?.title ?? ""}
        onTitleChange={(title) => open && save(open.id, "title", title)}
        aside={
          open && (
            <>
              <PropertyList
                key={open.id}
                properties={properties}
                onPropertiesChange={setProperties}
                getValue={(id) => getValue(open, id)}
                onValueChange={(id, value) => save(open.id, id, value)}
                // The board is grouped by Status, so it stays.
                commands={{
                  delete: {
                    isShown: ({ property }) => property?.id !== "status",
                  },
                }}
                {...editing}
              />
              <PropertyAdd
                onPropertyAdd={(property) =>
                  setProperties((list) => [...list, property])
                }
              />
            </>
          )
        }
      />
    </div>
  )
}

export function PropertiesEverywhere() {
  return (
    <PropertyTypesProvider types={types}>
      <Launches />
    </PropertyTypesProvider>
  )
}
