"use client"

import * as React from "react"
import { cellSelectionFeature } from "@tanstack/react-table"

import {
  createDataTableColumnHelper,
  useDataTable,
} from "@/styles/base-fabricator/hooks/use-data-table"
import {
  DataTable,
  DataTableContent,
  DataTableSearch,
  DataTableToolbar,
} from "@/styles/base-fabricator/ui/data-table"

type Store = { id: string; name: string; weeks: number[] }

const WEEKS = 104
const cities = [
  "Lisbon",
  "Porto",
  "Madrid",
  "Leeds",
  "Bristol",
  "Oslo",
  "Bergen",
  "Lyon",
  "Kyoto",
  "Osaka",
]
const stores: Store[] = Array.from({ length: 500 }, (_, index) => ({
  id: `store-${index + 1}`,
  name: `${cities[index % cities.length]} ${Math.floor(index / cities.length) + 1}`,
  weeks: Array.from(
    { length: WEEKS },
    (_, week) => 40 + ((index * 37 + week * 53) % 97) * 6
  ),
}))

const column = createDataTableColumnHelper<Store>()
const columns = column.columns([
  column.accessor("name", {
    size: 160,
    meta: { type: "text", label: "Store", primary: true, pin: "start" },
  }),
  ...Array.from({ length: WEEKS }, (_, week) =>
    column.accessor((store) => store.weeks[week], {
      id: `week-${week + 1}`,
      size: 128,
      meta: {
        type: "number",
        label: `Week ${week + 1}`,
        icon: null,
        aggregate: "sum",
      },
    })
  ),
])

// A feature of TanStack Table that Data Table doesn't draw: ranges of cells.
const features = { cellSelectionFeature }

export default function DataTableCellsRange() {
  const table = useDataTable({
    data: stores,
    columns,
    features,
    getRowId: (store) => store.id,
  })
  const { cellSelection } = table.state
  const picked = React.useMemo(
    () => new Set(cellSelection.length > 0 ? table.getSelectedCellIds() : []),
    // The table is new on every render; the ranges are what changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cellSelection]
  )
  const values = table
    .getSelectedCellRangesData()
    .flat(2)
    .filter((value) => typeof value === "number")
  const sum = values.reduce((total, value) => total + value, 0)

  return (
    <DataTable
      table={table}
      aria-label="Orders by week"
      className="h-[36rem] w-full"
      getCellProps={(cell) => ({
        className: picked.has(cell.id) ? "bg-primary/10" : undefined,
        onPointerDown: (event) => {
          if (event.button !== 0) return
          const [range] = cellSelection
          if (!event.shiftKey || !range) {
            table.setFocusedCell(cell.row.id, cell.column.id)
            return
          }
          // Shift stretches the range to here, and selects no text.
          event.preventDefault()
          table.selectCellRange(
            {
              ...range,
              focusRowId: cell.row.id,
              focusColumnId: cell.column.id,
            },
            { mode: "replace" }
          )
        },
      })}
    >
      <DataTableToolbar>
        <DataTableSearch />
        <output className="ms-auto type-sm text-muted-foreground tabular-nums">
          {values.length > 1
            ? `${values.length} cells, ${sum.toLocaleString("en-US")} orders`
            : "Press a cell, then another with Shift"}
        </output>
      </DataTableToolbar>
      <DataTableContent />
    </DataTable>
  )
}
