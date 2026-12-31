import * as React from "react"

import { useDataTable } from "@/registry/bases/base/hooks/use-data-table"
import {
  PropertyTypesProvider,
  usePropertyTypes,
} from "@/registry/bases/base/hooks/use-property-types"
import {
  definePropertyType,
  type PropertyDefinition,
} from "@/registry/bases/base/lib/property-types"
import {
  DataTable,
  DataTableContent,
} from "@/registry/bases/base/ui/data-table"
import { createPropertyColumns } from "@/registry/bases/base/ui/data-table-properties"

import { mountFixture } from "./perf/mount"

declare global {
  interface Window {
    /** Every save the table asked its app for. */
    __saved: unknown[]
    /** Every row that opened. */
    __opened: string[]
  }
}
window.__saved = []
window.__opened = []

const effort = definePropertyType({
  type: "effort",
  name: "Effort",
  filterAs: "number",
  renderValue: ({ value }) => <b>{Number(value)} pts</b>,
  renderEditor: ({ onValueChange }) => (
    <button onClick={() => onValueChange(8)}>Eight points</button>
  ),
})
const ownTypes = [effort]

const stages = [
  { value: "todo", label: "To do", group: "todo" },
  { value: "doing", label: "Doing", group: "inProgress", color: "#c026d3" },
  { value: "done", label: "Done", group: "complete" },
] as const
const properties: PropertyDefinition[] = [
  { id: "name", name: "Name", type: "title" },
  { id: "stage", name: "Stage", type: "status", options: stages },
  {
    id: "tags",
    name: "Tags",
    type: "multi-select",
    options: ["Web", "Print", "Social", "Video", "Radio", "Email"].map(
      (label) => ({ value: label.toLowerCase(), label })
    ),
    settings: { canCreateOptions: true },
  },
  { id: "budget", name: "Budget", type: "money", settings: { minimum: 0 } },
  { id: "due", name: "Due", type: "date" },
  { id: "run", name: "Run", type: "date", settings: { hasRange: true } },
  { id: "live", name: "Live", type: "checkbox" },
  { id: "public", name: "Public", type: "switch" },
  { id: "phone", name: "Phone", type: "phone" },
  { id: "link", name: "Link", type: "url" },
  { id: "effort", name: "Effort", type: "effort" },
  { id: "color", name: "Color", type: "color" },
  { id: "score", name: "Score", type: "rating" },
  { id: "files", name: "Files", type: "files" },
  { id: "start", name: "Starts at", type: "time" },
  { id: "created", name: "Created", type: "created-time" },
]

type Item = { id: string; properties: Record<string, unknown> }
const first: Item[] = [
  {
    id: "a",
    properties: {
      name: "Spring launch",
      stage: "doing",
      tags: ["web", "print", "social", "video", "radio", "email"],
      budget: 1200,
      due: "2026-12-29",
      run: { start: "2026-12-01", end: "2026-12-05" },
      live: true,
      public: false,
      phone: "+5511987654321",
      link: "https://example.com/launch",
      effort: 3,
      color: "#0d9488",
      score: 4,
      files: [{ id: "f1", name: "brief.pdf", url: "https://example.com/b" }],
      start: "09:30",
      created: "2026-11-01T10:00",
    },
  },
  { id: "b", properties: { name: "Autumn sale", stage: "todo", budget: 90 } },
  { id: "c", properties: { name: "Meetup" } },
]

const validate = (property: PropertyDefinition, value: unknown) =>
  property.id === "name" && value === "Taken" ? "That name is taken." : null
let created = 0

type TableProps = { isEditable?: boolean; opens?: boolean }

function Table({ isEditable = true, opens = false }: TableProps) {
  const [items, setItems] = React.useState(first)
  const known = usePropertyTypes()
  const columns = React.useMemo(
    () =>
      createPropertyColumns<Item>(properties, {
        editable: isEditable,
        types: known,
        validate,
        onOptionCreate: (_, label) => {
          created += 1
          return `new-${created}-${label}`
        },
      }),
    [isEditable, known]
  )
  const table = useDataTable({
    data: items,
    columns,
    getRowId: ({ id }) => id,
    onCellChange: ({ rowId, columnId, value }) => {
      window.__saved.push([rowId, columnId, value])
      setItems((before) =>
        before.map((item) =>
          item.id === rowId
            ? {
                ...item,
                properties: { ...item.properties, [columnId]: value },
              }
            : item
        )
      )
    },
  })
  return (
    <DataTable table={table} style={{ height: 420, width: 1200, margin: 24 }}>
      <DataTableContent
        onRowClick={opens ? (row) => window.__opened.push(row.id) : undefined}
      />
    </DataTable>
  )
}

const App = (props: TableProps) => (
  <PropertyTypesProvider types={ownTypes}>
    <Table {...props} />
  </PropertyTypesProvider>
)

mountFixture({
  edit: () => <App />,
  read: () => <App isEditable={false} />,
  open: () => <App opens />,
})
