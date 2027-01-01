"use client"

import * as React from "react"

import { createDataTableColumnHelper } from "@/styles/base-fabricator/hooks/use-data-table"
import {
  createDataTableSelectColumn,
  DataTable,
} from "@/styles/base-fabricator/ui/data-table"

type WorkItem = {
  id: string
  name: string
  status: string
  owner: string
  due: string
  /** Of the item and everything under it. */
  hours: number
  items?: WorkItem[]
}

const statuses = [
  { value: "planned", label: "Planned", color: "gray" },
  { value: "active", label: "In progress", color: "blue" },
  { value: "done", label: "Done", color: "green" },
]
const owners = ["Maya Chen", "Leo Park", "Ana Souza"].map((name, index) => ({
  value: name,
  label: name,
  image: `/avatars/0${index + 1}.png`,
}))

const initialItems: WorkItem[] = [
  {
    id: "checkout",
    name: "Faster checkout",
    status: "active",
    owner: "Maya Chen",
    due: "2027-02-12",
    hours: 74,
    items: [
      {
        id: "checkout-wallets",
        name: "Apple Pay and Google Pay",
        status: "active",
        owner: "Leo Park",
        due: "2027-01-22",
        hours: 38,
        items: [
          {
            id: "checkout-wallets-domain",
            name: "Verify the store's domain",
            status: "done",
            owner: "Leo Park",
            due: "2027-01-08",
            hours: 4,
          },
          {
            id: "checkout-wallets-button",
            name: "Show the button on the cart",
            status: "active",
            owner: "Leo Park",
            due: "2027-01-15",
            hours: 14,
          },
          {
            id: "checkout-wallets-refunds",
            name: "Refund a wallet payment",
            status: "planned",
            owner: "Ana Souza",
            due: "2027-01-22",
            hours: 20,
          },
        ],
      },
      {
        id: "checkout-address",
        name: "Fill in the address from a postcode",
        status: "planned",
        owner: "Ana Souza",
        due: "2027-02-05",
        hours: 24,
      },
      {
        id: "checkout-copy",
        name: "Rewrite the error messages",
        status: "done",
        owner: "Maya Chen",
        due: "2027-01-06",
        hours: 12,
      },
    ],
  },
  {
    id: "returns",
    name: "Returns without an email",
    status: "planned",
    owner: "Ana Souza",
    due: "2027-03-19",
    hours: 52,
    items: [
      {
        id: "returns-label",
        name: "Print a label from the order",
        status: "planned",
        owner: "Leo Park",
        due: "2027-03-05",
        hours: 28,
      },
      {
        id: "returns-status",
        name: "Say where the refund is",
        status: "planned",
        owner: "Ana Souza",
        due: "2027-03-19",
        hours: 24,
      },
    ],
  },
  {
    id: "search",
    name: "Search by color and size",
    status: "done",
    owner: "Maya Chen",
    due: "2026-12-18",
    hours: 31,
  },
]

const column = createDataTableColumnHelper<WorkItem>()
const columns = column.columns([
  createDataTableSelectColumn<WorkItem>(),
  column.accessor("name", {
    size: 340,
    meta: { type: "text", label: "Work", primary: true },
  }),
  column.accessor("status", {
    meta: {
      type: "status",
      label: "Status",
      options: statuses,
      editable: true,
    },
  }),
  column.accessor("owner", {
    meta: { type: "person", label: "Owner", options: owners, editable: true },
  }),
  column.accessor("due", { meta: { type: "date", label: "Due" } }),
  column.accessor("hours", {
    meta: { type: "number", label: "Hours", aggregate: "sum" },
  }),
])

/** The same items with one of them changed, wherever it is. */
function changeItem(
  items: WorkItem[],
  id: string,
  change: Partial<WorkItem>
): WorkItem[] {
  return items.map((item) =>
    item.id === id
      ? { ...item, ...change }
      : item.items
        ? { ...item, items: changeItem(item.items, id, change) }
        : item
  )
}

export default function DataTableTree() {
  const [items, setItems] = React.useState(initialItems)
  return (
    <DataTable
      data={items}
      columns={columns}
      getRowId={(item) => item.id}
      getSubRows={(item) => item.items}
      initialState={{ expanded: { checkout: true, "checkout-wallets": true } }}
      onCellChange={({ rowId, columnId, value }) =>
        setItems((current) => changeItem(current, rowId, { [columnId]: value }))
      }
      aria-label="Roadmap"
      className="h-[36rem] w-full"
    />
  )
}
