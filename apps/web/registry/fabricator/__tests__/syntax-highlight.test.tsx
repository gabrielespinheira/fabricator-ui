import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightLanguage,
  SyntaxHighlightTitle,
} from "@/registry/fabricator/shared/ui/syntax-highlight"

// The site's icon placeholder reads its settings from the URL (nuqs); the CLI
// replaces it with the project's icon library at install time.
vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg />,
}))

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

/** The opening tags of every element with this data-slot, in order. */
function tags(markup: string, slot: string) {
  return (
    markup.match(new RegExp(`<[a-z]+[^>]*data-slot="${slot}"[^>]*>`, "g")) ?? []
  )
}

/** The text inside each element with this data-slot that holds only text. */
function texts(markup: string, slot: string) {
  return [
    ...markup.matchAll(new RegExp(`data-slot="${slot}"[^>]*>([^<]*)<`, "g")),
  ].map((match) => match[1])
}

const code = 'const greeting = "hi"\n\n// done'

describe("SyntaxHighlight", () => {
  it("uses supplied tokens for the current source", () => {
    const markup = render(
      <SyntaxHighlight
        code="hello"
        tokenizedLines={[
          {
            diff: null,
            tokens: [
              {
                content: "hello",
                kind: "keyword",
                isStrong: false,
                isEmphasis: false,
              },
            ],
          },
        ]}
      />
    )
    expect(markup).toContain('data-token="keyword"')
  })

  it("renders just the code when it has no parts", () => {
    const markup = render(<SyntaxHighlight code={code} language="ts" />)
    expect(tags(markup, "syntax-highlight-line")).toHaveLength(3)
    expect(tags(markup, "syntax-highlight-content")[0]).toContain(
      'tabindex="0"'
    )
    expect(markup).toContain("greeting")
  })

  it("renders a bounded first viewport of a large file on the server", () => {
    const source = Array.from({ length: 500 }, (_, index) =>
      String(index)
    ).join("\n")
    const markup = render(
      <SyntaxHighlight code={source}>
        <SyntaxHighlightContent viewport={{ height: 100 }} />
      </SyntaxHighlight>
    )
    const mounted = tags(markup, "syntax-highlight-line").length
    // Enough to fill 100px at Compact's 24px line, and the overscan.
    expect(mounted).toBeGreaterThanOrEqual(5)
    expect(mounted).toBeLessThan(30)
    expect(markup).toContain(">0</span>")
    // Rows and the room for the others are lines of the drawn code.
    expect(markup).toContain("height:1lh")
    expect(markup).toContain(`padding-block-end:calc(${500 - mounted} * 1lh)`)
  })

  it("sets the text's line with a row height of its own", () => {
    const markup = render(
      <SyntaxHighlight code={code}>
        <SyntaxHighlightContent viewport={{ height: 100, lineHeight: 20 }} />
      </SyntaxHighlight>
    )
    expect(tags(markup, "syntax-highlight-content")[0]).toContain(
      "line-height:20px"
    )
  })

  it("reads the language from the file name and shows it in the header", () => {
    const markup = render(
      <SyntaxHighlight code="{}" filename="package.json">
        <SyntaxHighlightHeader>
          <SyntaxHighlightTitle />
          <SyntaxHighlightLanguage />
          <SyntaxHighlightCopy />
        </SyntaxHighlightHeader>
        <SyntaxHighlightContent />
      </SyntaxHighlight>
    )
    expect(tags(markup, "syntax-highlight")[0]).toContain(
      'data-language="json"'
    )
    expect(texts(markup, "syntax-highlight-title")).toEqual(["package.json"])
    expect(texts(markup, "syntax-highlight-language")).toEqual(["JSON"])
    expect(tags(markup, "syntax-highlight-copy")[0]).toContain(
      'aria-label="Copy code"'
    )
  })

  it("names each token's kind", () => {
    const markup = render(<SyntaxHighlight code={code} language="ts" />)
    for (const kind of ["keyword", "string", "comment"]) {
      expect(markup).toContain(`data-token="${kind}"`)
    }
  })

  it("numbers lines out of reading and selection, from startLine", () => {
    const markup = render(
      <SyntaxHighlight code={code} language="ts">
        <SyntaxHighlightContent showLineNumbers startLine={9} />
      </SyntaxHighlight>
    )
    expect(texts(markup, "syntax-highlight-line-number")).toEqual([
      "9",
      "10",
      "11",
    ])
    const [number] = tags(markup, "syntax-highlight-line-number")
    expect(number).toContain('aria-hidden="true"')
    expect(number).toContain("select-none")
  })

  it("marks highlighted, added and removed lines by their numbers", () => {
    const markup = render(
      <SyntaxHighlight code={code} language="ts">
        <SyntaxHighlightContent
          highlightLines={[1]}
          insertedLines={[2]}
          deletedLines={[3]}
        />
      </SyntaxHighlight>
    )
    const lines = tags(markup, "syntax-highlight-line")
    expect(lines[0]).toContain("data-highlighted")
    expect(lines[1]).toContain('data-diff="inserted"')
    expect(lines[2]).toContain('data-diff="deleted"')
  })

  it("marks a diff's lines on its own and sets data-wrap", () => {
    const markup = render(
      <SyntaxHighlight code={"-old\n+new"} language="diff">
        <SyntaxHighlightContent wrap />
      </SyntaxHighlight>
    )
    const lines = tags(markup, "syntax-highlight-line")
    expect(lines[0]).toContain('data-diff="deleted"')
    expect(lines[1]).toContain('data-diff="inserted"')
    expect(tags(markup, "syntax-highlight-content")[0]).toContain("data-wrap")
  })

  it("keeps a blank line's height", () => {
    const markup = render(<SyntaxHighlight code={"a\n\nb"} language="text" />)
    expect(texts(markup, "syntax-highlight-line-content")).toEqual([
      "a",
      "\n",
      "b",
    ])
  })

  it("draws a raised panel by default and a well on request", () => {
    expect(
      tags(render(<SyntaxHighlight code="a" />), "syntax-highlight")[0]
    ).toContain('data-variant="default"')
    expect(
      tags(
        render(<SyntaxHighlight variant="well" code="a" />),
        "syntax-highlight"
      )[0]
    ).toContain('data-variant="well"')
  })

  it("puts the streaming caret at the end of the last line only", () => {
    const markup = render(
      <SyntaxHighlight code={"a\nb"} language="text">
        <SyntaxHighlightContent streaming />
      </SyntaxHighlight>
    )
    expect(tags(markup, "syntax-highlight-content")[0]).toContain(
      "data-streaming"
    )
    expect(tags(markup, "syntax-highlight-caret")).toHaveLength(1)
    const lines = markup.split('data-slot="syntax-highlight-line"').slice(1)
    expect(lines[0]).not.toContain("syntax-highlight-caret")
    expect(lines[1]).toContain("syntax-highlight-caret")
  })

  it("holds an empty last line's place with the caret, not a newline", () => {
    const markup = render(
      <SyntaxHighlight code={"a\n"} language="text">
        <SyntaxHighlightContent streaming />
      </SyntaxHighlight>
    )
    const last = markup.split('data-slot="syntax-highlight-line"').at(-1)
    expect(last).toContain("syntax-highlight-caret")
    expect(last).not.toContain("\n")
  })

  it("shows no caret once the code has arrived", () => {
    const markup = render(
      <SyntaxHighlight code="a" language="text">
        <SyntaxHighlightContent />
      </SyntaxHighlight>
    )
    expect(markup).not.toContain("data-streaming")
    expect(tags(markup, "syntax-highlight-caret")).toHaveLength(0)
  })
})
