// What the website's Download gives, as text for the share sheet. A browser
// saves the invoice as a PDF; an app has no downloads folder, so the share
// sheet takes the invoice's lines instead, to Files, Mail, Notes or another
// app. Pure, so it is tested without the sheet.
import {
  type BillingInvoiceRecord,
  type BillingInvoiceStatus,
  SAMPLE_NOW,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  formatDay,
  formatMoney,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"

const STATUS_LABELS = {
  paid: "Paid",
  processing: "Processing",
  failed: "Failed",
  refunded: "Refunded",
} satisfies Record<BillingInvoiceStatus, string>

/** The full date, with the year a PDF would print. */
function formatFullDay(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date)
}

function formatLine(label: string, detail: string, amount: number) {
  return `${label}${detail ? ` (${detail})` : ""}: ${formatMoney(amount)}`
}

/** One invoice, line by line, as the PDF would have it. */
export function getInvoiceShare(invoice: BillingInvoiceRecord) {
  const title = `${invoice.id}.pdf`
  const message = [
    `Invoice ${invoice.id}, ${formatFullDay(invoice.date)}`,
    STATUS_LABELS[invoice.status],
    "",
    ...invoice.lines.map(({ label, detail, amount }) =>
      formatLine(label, detail, amount)
    ),
    formatLine("VAT", invoice.tax.detail, invoice.tax.amount),
    `Total: ${formatMoney(invoice.total)}`,
  ].join("\n")
  return { title, message }
}

/** Every invoice, one to a line, for the page menu's Download all. */
export function getInvoicesShare(invoices: readonly BillingInvoiceRecord[]) {
  const title = "invoices.zip"
  const message = [
    `Invoices, newest first`,
    "",
    ...invoices.map(
      (invoice) =>
        `${invoice.id}, ${formatDay(invoice.date, SAMPLE_NOW)}: ${formatMoney(invoice.total)}, ${STATUS_LABELS[invoice.status]}`
    ),
  ].join("\n")
  return { title, message }
}
