"use client"

import * as React from "react"

import { createDataTableColumnHelper } from "@/styles/base-fabricator/hooks/use-data-table"
import {
  createDataTableSelectColumn,
  DataTable,
} from "@/styles/base-fabricator/ui/data-table"

type Invoice = {
  id: string
  client: string
  status: string
  amount: number
  due: string
}

const invoices: Invoice[] = [
  ["Northwind", "paid", 4200, "2026-11-02"],
  ["Cedar Foods", "sent", 1850, "2026-11-19"],
  ["Lumen Health", "overdue", 9600, "2026-10-28"],
  ["Harbor Logistics", "paid", 2300, "2026-11-05"],
  ["Atlas Robotics", "draft", 12400, "2026-12-01"],
  ["Maple Studio", "sent", 780, "2026-11-24"],
  ["Coral Energy", "paid", 6150, "2026-10-30"],
  ["Granite Works", "overdue", 3400, "2026-11-01"],
].map(([client, status, amount, due], index) => ({
  id: `INV-${1040 + index}`,
  client: String(client),
  status: String(status),
  amount: Number(amount),
  due: String(due),
}))

const column = createDataTableColumnHelper<Invoice>()

const columns = column.columns([
  createDataTableSelectColumn<Invoice>(),
  column.accessor("client", {
    meta: { type: "text", label: "Client", primary: true },
  }),
  column.accessor("status", {
    meta: {
      type: "status",
      label: "Status",
      options: [
        { value: "draft", label: "Draft" },
        { value: "sent", label: "Sent", tone: "info" },
        { value: "overdue", label: "Overdue", tone: "destructive" },
        { value: "paid", label: "Paid", tone: "success" },
      ],
    },
  }),
  column.accessor("amount", {
    meta: { type: "currency", label: "Amount", aggregate: "sum" },
  }),
  column.accessor("due", { meta: { type: "date", label: "Due" } }),
])

export default function DataTableLine() {
  const [openId, setOpenId] = React.useState<string | null>("INV-1042")
  return (
    <DataTable
      data={invoices}
      columns={columns}
      getRowId={(invoice) => invoice.id}
      openId={openId}
      onRowClick={(row) => setOpenId(row.id)}
      aria-label="Invoices"
      className="h-[32rem] w-full"
    />
  )
}
