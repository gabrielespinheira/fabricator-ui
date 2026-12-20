import * as React from "react"
import {
  DownloadIcon,
  ReceiptTextIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  SAMPLE_NOW,
  type BillingInvoiceRecord,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  formatDay,
  formatMoney,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Skeleton } from "@/registry/native/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/registry/native/ui/table"

import { reaches, useContentWidth } from "../hooks/use-content-width"
import { BillingIconButton } from "./billing-controls"
import { BillingInvoiceStatusBadge } from "./billing-invoice-status"

/**
 * What was charged. A date opens the invoice, the icon downloads it. The
 * website's `@container/invoices` is the card: from `@sm` the status has its
 * own column, from `@lg` the invoice's number too. Each column waits one size
 * longer here: the native text and card padding run a few points wider, so at
 * the website's sizes the table would scroll sideways by its download button.
 */
export function BillingInvoicesCard({
  invoices,
  isLoading,
  onOpen,
  onDownload,
  className,
}: {
  invoices: BillingInvoiceRecord[]
  isLoading: boolean
  onOpen: (invoice: BillingInvoiceRecord) => void
  onDownload: (invoice: BillingInvoiceRecord) => void
  className?: string
}) {
  const { width, onLayout } = useContentWidth()
  const columns = { status: reaches(width, "md"), id: reaches(width, "xl") }

  return (
    <Card className={className} onLayout={onLayout}>
      <CardHeader>
        <CardTitle>Invoices</CardTitle>
        <CardDescription>Newest first</CardDescription>
      </CardHeader>
      {isLoading ? (
        <CardContent>
          <View
            accessible
            role="progressbar"
            aria-busy
            accessibilityLabel="Loading invoices"
          >
            <Skeleton className="h-60" />
          </View>
        </CardContent>
      ) : null}
      {!isLoading && invoices.length === 0 ? (
        <CardContent className="flex-1">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ReceiptTextIcon />
              </EmptyMedia>
              <EmptyTitle>No invoices yet</EmptyTitle>
              <EmptyDescription>
                The first one comes when the trial ends.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </CardContent>
      ) : null}
      {!isLoading && invoices.length > 0 ? (
        <CardContent className="-mb-(--density-8) px-(--density-8)">
          {width > 0 ? (
            // A new width starts the table over: its column widths only grow
            // and are kept by position, so a column added on rotation would
            // inherit its neighbour's.
            <Table key={`${Math.round(width)}`} accessibilityLabel="Invoices">
              <TableHeader>
                <TableRow>
                  <TableHead className="ps-(--density-8)">Date</TableHead>
                  {columns.id ? <TableHead>Invoice</TableHead> : null}
                  {columns.status ? <TableHead>Status</TableHead> : null}
                  <TableHead className="text-end">Amount</TableHead>
                  <TableHead accessibilityLabel="Download"> </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => {
                  const date = formatDay(invoice.date, SAMPLE_NOW)
                  return (
                    <TableRow key={invoice.id}>
                      <TableCell className="ps-(--density-8)">
                        <View className="items-start gap-(--density-4)">
                          <Button
                            variant="link"
                            className="h-auto px-0 py-(--density-4)"
                            accessibilityLabel={`${date}, invoice ${invoice.id}`}
                            onPress={() => onOpen(invoice)}
                          >
                            {date}
                          </Button>
                          {/* A narrow card moves the status under the date. */}
                          {columns.status ? null : (
                            <BillingInvoiceStatusBadge
                              status={invoice.status}
                            />
                          )}
                        </View>
                      </TableCell>
                      {columns.id ? (
                        <TableCell className="tabular-nums">
                          {invoice.id}
                        </TableCell>
                      ) : null}
                      {columns.status ? (
                        <TableCell>
                          <BillingInvoiceStatusBadge
                            status={invoice.status}
                            className="self-start"
                          />
                        </TableCell>
                      ) : null}
                      <TableCell className="text-end text-foreground tabular-nums">
                        {formatMoney(invoice.total)}
                      </TableCell>
                      <TableCell className="pe-(--density-4)">
                        <BillingIconButton
                          label={`Download ${invoice.id}`}
                          onPress={() => onDownload(invoice)}
                        >
                          <DownloadIcon />
                        </BillingIconButton>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          ) : null}
        </CardContent>
      ) : null}
    </Card>
  )
}
