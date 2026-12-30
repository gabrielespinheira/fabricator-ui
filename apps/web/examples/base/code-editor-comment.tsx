"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  CodeEditor,
  CodeEditorContent,
  CodeEditorMark,
  CodeEditorWidget,
} from "@/styles/base-fabricator/ui/code-editor"

const code = `export async function charge(invoice: Invoice) {
  const response = await stripe.charge(invoice)
  await db.invoices.update(invoice.id, { paid: true })
  return response.id
}
`

export function CodeEditorComment() {
  const [isOpen, setIsOpen] = React.useState(true)

  return (
    <CodeEditor
      defaultValue={code}
      filename="charge.ts"
      className="w-full max-w-xl"
    >
      <CodeEditorContent aria-label="charge.ts">
        {isOpen ? (
          <>
            <CodeEditorMark lines={[2, 3]} tone="warning" />
            <CodeEditorWidget line={3}>
              <div className="grid justify-items-start gap-(--density-gap-8) rounded-lg bg-surface-4 p-(--density-12) type-sm">
                <div>
                  <p className="font-medium">Ada</p>
                  <p>
                    If this update fails, the customer is charged and the
                    invoice stays open.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsOpen(false)}
                >
                  Resolve
                </Button>
              </div>
            </CodeEditorWidget>
          </>
        ) : null}
      </CodeEditorContent>
    </CodeEditor>
  )
}
