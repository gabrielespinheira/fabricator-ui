"use client"

import * as React from "react"

import type { CodeDocument } from "@/styles/base-fabricator/lib/code-document"
import {
  CodeEditor,
  CodeEditorContent,
  CodeEditorStatus,
} from "@/styles/base-fabricator/ui/code-editor"
import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"

const files = {
  "invoice.ts": `export type Invoice = {
  id: string
  total: number
  paidAt: Date | null
}

export const isPaid = ({ paidAt }: Invoice) => paidAt !== null
`,
  "invoice.css": `.invoice {
  display: grid;
  gap: 0.5rem;

  &[data-paid] {
    color: var(--muted-foreground);
  }
}
`,
}

type Filename = keyof typeof files

/** The open files, each with its own text and undo. Loads with the first one. */
function useDocuments() {
  const [documents, setDocuments] = React.useState<Record<
    Filename,
    CodeDocument
  > | null>(null)
  React.useEffect(() => {
    let isOn = true
    void import("@/styles/base-fabricator/lib/code-document").then(
      ({ createCodeDocument }) => {
        if (!isOn) return
        const open = (filename: Filename) =>
          createCodeDocument({ text: files[filename], filename })
        setDocuments({
          "invoice.ts": open("invoice.ts"),
          "invoice.css": open("invoice.css"),
        })
      }
    )
    return () => {
      isOn = false
    }
  }, [])
  return documents
}

export function CodeEditorTabs() {
  const documents = useDocuments()
  const [open, setOpen] = React.useState<Filename>("invoice.ts")

  return (
    <div className="grid w-full max-w-xl gap-(--density-gap-8)">
      <Tabs value={open} onValueChange={setOpen}>
        <TabsList>
          <TabsTrigger value="invoice.ts">invoice.ts</TabsTrigger>
          <TabsTrigger value="invoice.css">invoice.css</TabsTrigger>
        </TabsList>
      </Tabs>
      <CodeEditor
        document={documents?.[open]}
        defaultValue={files[open]}
        filename={open}
        className="h-64"
      >
        <CodeEditorContent aria-label={open} />
        <CodeEditorStatus />
      </CodeEditor>
    </div>
  )
}
