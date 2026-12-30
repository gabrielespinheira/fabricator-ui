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
  it("sends the first lines as text, with no engine and no highlighter", () => {
    const html = render(
      <CodeEditor defaultValue={'const a = "b"\n\nlet c'} language="ts">
        <CodeEditorContent aria-label="main.ts" />
      </CodeEditor>
    )
    expect(html).toContain('data-slot="code-editor"')
    expect(html).toContain("main.ts")
    expect(getText(html)).toContain('const a = "b"\n\nlet c')
    expect(html).not.toContain("data-token")
    expect(html).not.toContain("cm-editor")
  })

  it("sends as few elements for a tall file as for a short one", () => {
    const count = (lines: number, wordWrap?: "on") =>
      render(
        <CodeEditor
          defaultValue={"let a\n".repeat(lines)}
          settings={{ wordWrap }}
        />
      ).split("<").length
    expect(count(70)).toBe(count(2))
    // Wrapped lines differ in height, so each keeps its number beside it.
    expect(count(70, "on")).toBeGreaterThan(count(2, "on") + 68 * 3)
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
    expect(html).toContain("No problems")
  })

  it("says the language alone, until asked for more", () => {
    const read = (items?: ("caret" | "indent" | "lineEnding" | "language")[]) =>
      getText(
        render(
          <CodeEditor defaultValue="a" filename="a.ts">
            <CodeEditorStatus items={items}>Saved</CodeEditorStatus>
          </CodeEditor>
        )
      )
    expect(read()).toBe("SavedTypeScript")
    expect(read(["language", "lineEnding", "caret"])).toBe(
      "SavedTypeScriptLFLn 1, Col 1"
    )
  })

  it("has a minimap when the settings ask for one, not beside a diff", () => {
    const has = (content: React.ReactElement, minimap?: boolean) =>
      render(
        <CodeEditor defaultValue="b" original="a" settings={{ minimap }}>
          {content}
        </CodeEditor>
      ).includes('data-slot="code-editor-minimap"')
    expect(has(<CodeEditorContent />)).toBe(false)
    expect(has(<CodeEditorContent />, true)).toBe(true)
    expect(has(<CodeEditorDiff />, true)).toBe(false)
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
