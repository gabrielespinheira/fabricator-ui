import { describe, expect, it } from "vitest"

import { getSampleState } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  getInvoiceShare,
  getInvoicesShare,
} from "@/registry/native/blocks/billing-01/lib/billing-invoice-share"

const [latest] = getSampleState("active").invoices

describe("getInvoiceShare", () => {
  it("writes the invoice's lines, its VAT and its total", () => {
    if (!latest) throw new Error("The sample has no invoices")
    expect(getInvoiceShare(latest)).toEqual({
      title: "AC-1041.pdf",
      message: [
        "Invoice AC-1041, November 1, 2026",
        "Paid",
        "",
        "Team seats (15 × $16.00): $240.00",
        "Extra runs (1,900, $4 per 1,000): $7.60",
        "VAT (23%, Ireland): $56.95",
        "Total: $304.55",
      ].join("\n"),
    })
  })
})

describe("getInvoicesShare", () => {
  it("lists every invoice, newest first", () => {
    const { title, message } = getInvoicesShare(
      getSampleState("active").invoices
    )
    expect(title).toBe("invoices.zip")
    expect(message.split("\n").slice(0, 3)).toEqual([
      "Invoices, newest first",
      "",
      "AC-1041, November 1: $304.55, Paid",
    ])
  })
})
