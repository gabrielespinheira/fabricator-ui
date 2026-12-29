"use client"

import {
  CodeEditor,
  CodeEditorCommands,
  CodeEditorContent,
  CodeEditorFind,
  CodeEditorMinimap,
  CodeEditorStatus,
} from "@/styles/base-fabricator/ui/code-editor"

const saved = `import { toCsv } from "./csv"
import type { Invoice } from "./types"

const PAGE_SIZE = 500

/** Streams an account's invoices as CSV, a page at a time. */
export async function exportInvoices(account: string) {
  const rows: Invoice[] = []
  let cursor: string | null = null

  do {
    const page = await fetchInvoices(account, { cursor, limit: PAGE_SIZE })
    rows.push(...page.items)
    cursor = page.next
  } while (cursor)

  return toCsv(rows)
}

async function fetchInvoices(
  account: string,
  options: { cursor: string | null; limit: number }
) {
  const params = new URLSearchParams({ limit: String(options.limit) })
  if (options.cursor) params.set("cursor", options.cursor)
  const response = await fetch(\`/api/accounts/\${account}/invoices?\${params}\`)
  if (!response.ok) throw new Error("Couldn't load the invoices.")
  return response.json()
}
`

const edited = saved
  .replace("const PAGE_SIZE = 500", "const PAGE_SIZE = 200")
  .replace(
    "    cursor = page.next\n",
    "    cursor = page.next\n    onProgress?.(rows.length)\n"
  )
  .replace(
    "exportInvoices(account: string) {",
    "exportInvoices(\n  account: string,\n  onProgress?: (count: number) => void\n) {"
  )

export function CodeEditorDemo() {
  return (
    <CodeEditor
      defaultValue={edited}
      original={saved}
      filename="export-invoices.ts"
      className="h-96 w-full max-w-3xl"
    >
      <CodeEditorContent aria-label="export-invoices.ts">
        <CodeEditorFind />
        <CodeEditorMinimap className="max-sm:hidden" />
        <CodeEditorCommands />
      </CodeEditorContent>
      <CodeEditorStatus />
    </CodeEditor>
  )
}
