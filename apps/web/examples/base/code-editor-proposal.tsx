"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  CodeEditor,
  CodeEditorContent,
  CodeEditorProposal,
} from "@/styles/base-fabricator/ui/code-editor"

const code = `export async function charge(invoice: Invoice) {
  const response = await stripe.charge(invoice)
  return response.id
}

export async function refund(id: string) {
  return stripe.refund(id)
}
`

const proposed = `export async function charge(invoice: Invoice) {
  const key = \`charge-\${invoice.id}\`
  const response = await retry(() =>
    stripe.charge(invoice, { idempotencyKey: key })
  )
  return response.id
}

export async function refund(id: string) {
  return retry(() => stripe.refund(id))
}
`

export function CodeEditorProposalExample() {
  const [value, setValue] = React.useState(code)
  const [isPending, setIsPending] = React.useState(true)

  return (
    <div className="grid w-full max-w-xl justify-items-start gap-(--density-gap-12)">
      <CodeEditor
        value={value}
        onValueChange={setValue}
        filename="payments.ts"
        className="w-full"
      >
        <CodeEditorContent aria-label="payments.ts">
          {isPending ? (
            <CodeEditorProposal
              text={proposed}
              author="Claude"
              onSettle={() => setIsPending(false)}
            />
          ) : null}
        </CodeEditorContent>
      </CodeEditor>
      <Button
        size="sm"
        variant="outline"
        disabled={isPending}
        onClick={() => {
          setValue(code)
          setIsPending(true)
        }}
      >
        Start again
      </Button>
    </div>
  )
}
