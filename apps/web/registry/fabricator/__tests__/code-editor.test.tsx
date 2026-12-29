import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import {
  CodeEditor,
  CodeEditorCommands,
  CodeEditorContent,
  CodeEditorDiff,
  CodeEditorFind,
  CodeEditorMinimap,
  CodeEditorProblems,
  CodeEditorStatus,
} from "@/registry/fabricator/shared/ui/code-editor"

// What the server sends, before the engine is there. What the engine does is
// in code-editor.browser.mjs, in a real browser.

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg />,
}))

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

const getText = (html: string) =>
  html
    .replace(/<style[^>]*>[^<]*<\/style>/g, "")
    .replace(/<[^>]+>/g, "")
    .replaceAll("&quot;", '"')

describe("CodeEditor on the server", () => {
  it("sends the first lines in colour, with no engine", () => {
    const html = render(
      <CodeEditor defaultValue={'const a = "b"\n\nlet c'} language="ts">
        <CodeEditorContent aria-label="main.ts" />
      </CodeEditor>
    )
    expect(html).toContain('data-slot="code-editor"')
    expect(html).toContain("main.ts")
    expect(html).toContain('data-token="keyword"')
    expect(getText(html)).toContain('const a = "b"')
    expect(html).not.toContain("cm-editor")
  })

  it("sends a long file's first lines only", () => {
    const html = render(
      <CodeEditor
        defaultValue={Array.from({ length: 5000 }, (_, i) => `row${i}`).join(
          "\n"
        )}
      />
    )
    expect(getText(html)).toContain("row20")
    expect(getText(html)).not.toContain("row1000")
  })

  it("sends no carriage returns", () => {
    expect(render(<CodeEditor defaultValue={"a\r\nb"} />)).not.toContain("\r")
  })

  it("says how to leave, unless Tab already does", () => {
    expect(render(<CodeEditor />)).toContain("Press Escape, then Tab")
    expect(render(<CodeEditor readOnly />)).not.toContain("Press Escape")
  })

  it("keeps closed what opens over the code", () => {
    const html = render(
      <CodeEditor defaultValue="a">
        <CodeEditorContent>
          <CodeEditorFind />
          <CodeEditorMinimap />
          <CodeEditorCommands />
        </CodeEditorContent>
        <CodeEditorProblems />
        <CodeEditorStatus>Saved</CodeEditorStatus>
      </CodeEditor>
    )
    expect(html).not.toContain('role="search"')
    expect(html).not.toContain('role="dialog"')
    expect(html).toContain("Ln 1, Col 1")
    expect(html).toContain("No problems")
  })

  it("draws a diff without its engine", () => {
    const html = render(
      <CodeEditor defaultValue="b" original="a">
        <CodeEditorDiff aria-label="a.ts" />
      </CodeEditor>
    )
    expect(html).toContain('data-slot="code-editor-content"')
    expect(html).not.toContain("cm-mergeView")
  })
})
