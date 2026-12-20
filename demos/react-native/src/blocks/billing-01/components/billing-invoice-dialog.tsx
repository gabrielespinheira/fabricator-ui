import * as React from "react"
import { DownloadIcon } from "@fabricator-ui/icons-react-native"

import {
  SAMPLE_NOW,
  type BillingInvoiceRecord,
  type BillingInvoiceStatus,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import { formatDay } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import { Button } from "@/registry/native/ui/button"

import { BillingDialog } from "./billing-controls"
import { BillingInvoiceLines } from "./billing-invoice-lines"

const SENTENCES = {
  paid: "Paid",
  processing: "The bank is still confirming it. From",
  failed: "The bank declined it. From",
  refunded: "Paid and refunded in full. From",
} satisfies Record<BillingInvoiceStatus, string>

/** One invoice, as the same sum as the next one. */
export function BillingInvoiceDialog({
  invoice,
  isOpen,
  onOpenChange,
  onDownload,
}: {
  invoice: BillingInvoiceRecord | null
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onDownload: (invoice: BillingInvoiceRecord) => void
}) {
  if (!invoice) return null
  return (
    <BillingDialog
      open={isOpen}
      onOpenChange={onOpenChange}
      title={`Invoice ${invoice.id}`}
      description={`${SENTENCES[invoice.status]} ${formatDay(invoice.date, SAMPLE_NOW)}.`}
      className="sm:max-w-xl"
      footer={
        <>
          <Button variant="outline" onPress={() => onOpenChange(false)}>
            Close
          </Button>
          <Button onPress={() => onDownload(invoice)}>
            <DownloadIcon />
            Download PDF
          </Button>
        </>
      }
    >
      <BillingInvoiceLines label={`Invoice ${invoice.id}`} invoice={invoice} />
    </BillingDialog>
  )
}
