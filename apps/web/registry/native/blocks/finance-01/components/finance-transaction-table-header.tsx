import * as React from "react"

import { TableHead, TableHeader, TableRow } from "@/registry/native/ui/table"

/** Which of the website's columns the card is wide enough for. */
export type FinanceTransactionColumns = {
  account: boolean
  category: boolean
}

/**
 * The payee takes what the other columns leave, as the website's `w-full
 * max-w-0` does: the table would otherwise size it to its longest name. It
 * needs the table held to a width (the card gives it one), since the table
 * scrolls sideways and nothing else bounds its rows.
 */
export const PAYEE_COLUMN = { minWidth: 0 }

export function FinanceTransactionTableHeader({
  columns,
}: {
  columns: FinanceTransactionColumns
}) {
  return (
    <TableHeader>
      <TableRow>
        <TableHead className="flex-1 ps-(--density-8)" style={PAYEE_COLUMN}>
          Payee
        </TableHead>
        <TableHead>Date</TableHead>
        {columns.account ? <TableHead>Account</TableHead> : null}
        {columns.category ? <TableHead>Category</TableHead> : null}
        <TableHead>Status</TableHead>
        <TableHead className="pe-(--density-8) text-end">Amount</TableHead>
      </TableRow>
    </TableHeader>
  )
}
