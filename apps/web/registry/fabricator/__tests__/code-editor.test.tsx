import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import {
  CodeEditor,
  CodeEditorContent,
  CodeEditorFind,
  CodeEditorMinimap,
  CodeEditorStatus,
} from "@/registry/fabricator/shared/ui/code-editor"

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg />,
}))

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

describe("CodeEditor", () => {
  it("is a labelled text area with the same text in colour under it", () => {
    const html = render(
      <CodeEditor defaultValue={"const a = 1\n\nlet b"} language="ts">
        <CodeEditorContent aria-label="main.ts" />
      </CodeEditor>
    )
    expect(html).toMatch(/<textarea[^>]*aria-label="main.ts"/)
    expect(html).toContain('data-token="keyword"')
    expect(html.match(/data-slot="code-editor-line"/g)).toHaveLength(3)
  })

  it("marks the lines that differ from the original", () => {
    const html = render(
      <CodeEditor defaultValue={"a\nB\nc\nd"} original={"a\nb\nc"} />
    )
    expect(html.match(/data-change="changed"/g)).toHaveLength(1)
    expect(html.match(/data-change="added"/g)).toHaveLength(1)
  })

  it("doesn't mark a line for its line ending", () => {
    const html = render(
      <CodeEditor defaultValue={"a\r\nB\r\nc"} original={"a\nb\nc"} />
    )
    expect(html.match(/data-change=/g)).toHaveLength(1)
    expect(html).not.toContain("\r")
  })

  it("says how to leave, unless Tab already does", () => {
    expect(render(<CodeEditor />)).toContain("Press Escape, then Tab")
    expect(render(<CodeEditor readOnly />)).not.toContain("Press Escape")
  })

  it("draws a long file's first screens only, with find closed", () => {
    const html = render(
      <CodeEditor defaultValue={"a\n".repeat(400)}>
        <CodeEditorContent>
          <CodeEditorFind />
          <CodeEditorMinimap />
        </CodeEditorContent>
        <CodeEditorStatus>Saved</CodeEditorStatus>
      </CodeEditor>
    )
    expect(html.match(/data-slot="code-editor-line"/g)).toHaveLength(80)
    expect(html).not.toContain('role="search"')
    expect(html).toContain("Ln 1, Col 1")
  })
})
