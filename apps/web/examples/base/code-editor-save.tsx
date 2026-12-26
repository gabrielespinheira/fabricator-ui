"use client"

import * as React from "react"

import {
  CodeEditor,
  CodeEditorContent,
  CodeEditorStatus,
} from "@/styles/base-fabricator/ui/code-editor"

export function CodeEditorSave() {
  const [saved, setSaved] = React.useState(
    `{\n  "region": "eu-west",\n  "retries": 3\n}\n`
  )
  const [draft, setDraft] = React.useState(saved)
  const isSaved = draft === saved

  return (
    <CodeEditor
      value={draft}
      onValueChange={setDraft}
      original={saved}
      onSave={setSaved}
      filename="export.json"
      className="h-48 w-full max-w-xl"
    >
      <CodeEditorContent aria-label="export.json" />
      <CodeEditorStatus>
        <span role="status">
          {isSaved ? "Saved" : "Edited, press ⌘S to save"}
        </span>
      </CodeEditorStatus>
    </CodeEditor>
  )
}
