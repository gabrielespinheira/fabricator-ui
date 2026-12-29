import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"

import {
  type FinanceAccountId,
  type FinanceStatus,
  type FinanceTransaction,
  formatDate,
  formatMoney,
} from "@/registry/bases/__base__/blocks/finance-01/lib/finance-model"
import {
  FINANCE_CARD_LINK_ACTION,
  FinanceCardLink,
} from "@/registry/native/blocks/finance-01/components/finance-card-link"
import { showFinancePage } from "@/registry/native/blocks/finance-01/components/finance-controls"
import { FinanceCounterpartyMark } from "@/registry/native/blocks/finance-01/components/finance-counterparty"
import {
  FinanceTransactionTableHeader,
  PAYEE_COLUMN,
} from "@/registry/native/blocks/finance-01/components/finance-transaction-table-header"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { Badge } from "@/registry/native/ui/badge"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableRow,
} from "@/registry/native/ui/table"
import { Text } from "@/registry/native/ui/text"

// Colour only for what isn't over yet: a completed payment needs nobody.
const STATUSES = {
  completed: { label: "Completed", variant: "outline" },
  pending: { label: "Pending", variant: "info" },
  declined: { label: "Declined", variant: "destructive" },
} as const satisfies Record<
  FinanceStatus,
  { label: string; variant: "outline" | "info" | "destructive" }
>

const formatAmount = (transaction: FinanceTransaction) =>
  formatMoney(transaction.amount, { cents: true, signed: true })

/**
 * A phone's transaction: the payee, the day and any state that still needs
 * someone under its name, and the amount at the end. The name wraps rather
 * than being cut. Odd rows carry the table's stripe.
 */
function FinanceTransactionRow({
  transaction,
  isStriped,
}: {
  transaction: FinanceTransaction
  isStriped: boolean
}) {
  const status = STATUSES[transaction.status]
  const isOpen = transaction.status !== "completed"
  const date = formatDate(transaction.date)
  const amount = formatAmount(transaction)
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={[
        transaction.payee.name,
        date,
        isOpen && status.label,
        amount,
      ]
        .filter(Boolean)
        .join(", ")}
      className={cn(
        "corner-curve flex-row items-center gap-(--density-10) rounded-(--radius-control) p-(--density-8)",
        isStriped && "bg-hover/50"
      )}
    >
      <FinanceCounterpartyMark counterparty={transaction.payee} />
      <View className="min-w-0 flex-1 items-start gap-(--density-4)">
        <Text weight="medium">{transaction.payee.name}</Text>
        <View className="flex-row flex-wrap items-center gap-x-(--density-8) gap-y-(--density-4)">
          <Text tone="muted" tabular>
            {date}
          </Text>
          {isOpen ? (
            <Badge variant={status.variant}>{status.label}</Badge>
          ) : null}
        </View>
      </View>
      <Text tabular className="shrink-0 text-end">
        {amount}
      </Text>
    </View>
  )
}

/**
 * The latest money in and out, edge to edge, with its state. A phone lists
 * them as rows; from the website's `@lg` the card is wide enough for a table,
 * and it gains the account and the category as the website does.
 */
export function FinanceTransactionsCard({
  transactions,
  accountNames,
  className,
}: {
  transactions: readonly FinanceTransaction[]
  accountNames: Readonly<Record<FinanceAccountId, string>>
  className?: string
}) {
  // The website's `@container/transactions` is the card itself.
  const { width, onLayout } = useContentWidth()
  // The table scrolls sideways, so nothing bounds its rows: held to the card's
  // width, the payee gets what the other columns leave and its name truncates.
  // A new width starts the table over: its column widths only grow and are
  // kept by position, so a column added on rotation would inherit its
  // neighbour's and one row could stay out of line.
  const table = useContentWidth()
  const isTable = reaches(width, "lg")
  const columns = {
    account: reaches(width, "2xl"),
    category: reaches(width, "3xl"),
  }

  return (
    <Card className={className} onLayout={onLayout}>
      <CardHeader>
        <CardTitle>Recent transactions</CardTitle>
        <CardDescription>Newest first</CardDescription>
        <CardAction className={FINANCE_CARD_LINK_ACTION}>
          <FinanceCardLink onPress={() => showFinancePage("Transactions")}>
            View all
          </FinanceCardLink>
        </CardAction>
      </CardHeader>
      <CardContent className="-mb-(--density-8) px-(--density-8)">
        {isTable ? (
          <View onLayout={table.onLayout}>
            {table.width > 0 ? (
              <Table
                key={Math.round(table.width)}
                accessibilityLabel="Recent transactions"
                style={{ width: table.width }}
              >
                <FinanceTransactionTableHeader columns={columns} />
                <TableBody>
                  {transactions.map((transaction) => {
                    const status = STATUSES[transaction.status]
                    return (
                      <TableRow key={transaction.id}>
                        <TableCell
                          className="flex-1 ps-(--density-8)"
                          style={PAYEE_COLUMN}
                        >
                          <View className="flex-row items-center gap-(--density-10)">
                            <FinanceCounterpartyMark
                              counterparty={transaction.payee}
                            />
                            <Text
                              numberOfLines={1}
                              weight="medium"
                              className="min-w-0 shrink text-foreground"
                            >
                              {transaction.payee.name}
                            </Text>
                          </View>
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {formatDate(transaction.date)}
                        </TableCell>
                        {columns.account ? (
                          <TableCell>
                            {accountNames[transaction.accountId]}
                          </TableCell>
                        ) : null}
                        {columns.category ? (
                          <TableCell>{transaction.category}</TableCell>
                        ) : null}
                        <TableCell>
                          <Badge
                            variant={status.variant}
                            className="self-start"
                          >
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="pe-(--density-8) text-end text-foreground tabular-nums">
                          {formatAmount(transaction)}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            ) : null}
          </View>
        ) : (
          <View role="list" accessibilityLabel="Recent transactions">
            {/* The table's header, for the eye: each row reads as one. */}
            <View
              aria-hidden
              className="flex-row justify-between px-(--density-8) py-(--density-8)"
            >
              <Text weight="medium">Payee</Text>
              <Text weight="medium">Amount</Text>
            </View>
            {transactions.map((transaction, index) => (
              <FinanceTransactionRow
                key={transaction.id}
                transaction={transaction}
                isStriped={index % 2 === 0}
              />
            ))}
          </View>
        )}
      </CardContent>
    </Card>
  )
}
