"use client"

import * as React from "react"

import { createDataTableColumnHelper } from "@/styles/base-fabricator/hooks/use-data-table"
import { DataTable } from "@/styles/base-fabricator/ui/data-table"

type Region = {
  id: string
  name: string
  lead: string
  /** What each quarter was meant to sell and sold, in dollars. */
  quarters: { plan: number; actual: number }[]
}

const names = [
  ["Nordics", "Elena Rossi"],
  ["United Kingdom", "Tom Okafor"],
  ["Iberia", "Diego Alvarez"],
  ["Germany", "Nora Lind"],
  ["France", "Priya Raman"],
  ["Brazil", "Ana Souza"],
  ["Mexico", "Leo Park"],
  ["Japan", "Hana Sato"],
  ["Canada", "Maya Chen"],
] as const
const regions: Region[] = names.map(([name, lead], index) => ({
  id: `region-${index + 1}`,
  name,
  lead,
  quarters: Array.from({ length: 4 }, (_, quarter) => {
    const plan = 180_000 + ((index * 73 + quarter * 41) % 11) * 26_000
    const share = 86 + ((index * 17 + quarter * 29) % 31)
    return { plan, actual: Math.round((plan * share) / 100) }
  }),
}))

const column = createDataTableColumnHelper<Region>()
const format = { currency: "USD", compact: true } as const
const columns = column.columns([
  column.accessor("name", {
    meta: { type: "text", label: "Region", primary: true, pin: "start" },
  }),
  column.accessor("lead", {
    meta: {
      type: "person",
      label: "Lead",
      options: names.map(([, lead]) => ({ value: lead, label: lead })),
    },
  }),
  ...[0, 1, 2, 3].map((quarter) =>
    column.group({
      id: `q${quarter + 1}`,
      header: `Q${quarter + 1} 2026`,
      columns: column.columns([
        column.accessor((region) => region.quarters[quarter]?.plan, {
          id: `q${quarter + 1}-plan`,
          size: 120,
          meta: { type: "currency", label: "Plan", format, aggregate: "sum" },
        }),
        column.accessor((region) => region.quarters[quarter]?.actual, {
          id: `q${quarter + 1}-actual`,
          size: 120,
          meta: { type: "currency", label: "Sold", format, aggregate: "sum" },
        }),
        column.accessor(
          (region) => {
            const sales = region.quarters[quarter]
            return sales?.plan ? sales.actual / sales.plan : null
          },
          {
            id: `q${quarter + 1}-share`,
            size: 120,
            meta: { type: "percent", label: "Of plan", aggregate: "average" },
          }
        ),
      ]),
    })
  ),
])

export default function DataTableColumnGroups() {
  return (
    <DataTable
      data={regions}
      columns={columns}
      getRowId={(region) => region.id}
      aria-label="Sales by quarter"
      className="h-[34rem] w-full"
    />
  )
}
