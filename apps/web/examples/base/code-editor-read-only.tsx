import { CodeEditor } from "@/styles/base-fabricator/ui/code-editor"

export function CodeEditorReadOnly() {
  return (
    <CodeEditor
      readOnly
      language="sql"
      defaultValue={`select account, sum(total) as billed\nfrom invoices\nwhere paid_at is null\ngroup by account\norder by billed desc`}
      className="w-full max-w-xl"
    />
  )
}
