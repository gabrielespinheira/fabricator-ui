"use client"

import * as React from "react"

import { Checkbox } from "@/styles/base-fabricator/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/styles/base-fabricator/ui/table"

const payouts = [
  { id: "PO-2041", account: "Operating", date: "Nov 28", amount: "$18,240.00" },
  { id: "PO-2040", account: "Payroll", date: "Nov 27", amount: "$42,615.50" },
  { id: "PO-2039", account: "Operating", date: "Nov 24", amount: "$9,870.25" },
  { id: "PO-2038", account: "Reserve", date: "Nov 21", amount: "$120,000.00" },
  { id: "PO-2037", account: "Payroll", date: "Nov 20", amount: "$41,980.75" },
]

export function TableSelection() {
  const [selected, setSelected] = React.useState<Set<string>>(
    () => new Set(["PO-2040", "PO-2039"])
  )
  const isAllSelected = selected.size === payouts.length

  function toggle(id: string, isChecked: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      if (isChecked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>
            <Checkbox
              aria-label="Select all payouts"
              checked={isAllSelected}
              indeterminate={selected.size > 0 && !isAllSelected}
              onCheckedChange={(isChecked) =>
                setSelected(
                  isChecked ? new Set(payouts.map((p) => p.id)) : new Set()
                )
              }
            />
          </TableHead>
          <TableHead>Payout</TableHead>
          <TableHead>Account</TableHead>
          <TableHead>Date</TableHead>
          <TableHead className="text-end">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {payouts.map((payout) => {
          const isSelected = selected.has(payout.id)
          return (
            <TableRow
              key={payout.id}
              data-state={isSelected ? "selected" : undefined}
            >
              <TableCell>
                <Checkbox
                  aria-label={`Select ${payout.id}`}
                  checked={isSelected}
                  onCheckedChange={(isChecked) => toggle(payout.id, isChecked)}
                />
              </TableCell>
              <TableCell className="font-medium text-foreground">
                {payout.id}
              </TableCell>
              <TableCell>{payout.account}</TableCell>
              <TableCell>{payout.date}</TableCell>
              <TableCell className="text-end">{payout.amount}</TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
