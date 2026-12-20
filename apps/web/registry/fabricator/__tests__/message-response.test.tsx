import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import { Message, MessageContent } from "@/registry/bases/base/ui/message"
import { MessageResponse } from "@/registry/fabricator/shared/ui/message-response"

// The site's icon placeholder reads its settings from the URL (nuqs); the CLI
// replaces it with the project's icon library at install time.
vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg />,
}))

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

function getAttribute(markup: string, slot: string, name: string) {
  return markup.match(
    new RegExp(`data-slot="${slot}"[^>]*?${name}="([^"]*)"`)
  )?.[1]
}

describe("MessageResponse", () => {
  it("draws its Markdown with no frame", () => {
    const markup = render(
      <MessageResponse>{"Hello **there**"}</MessageResponse>
    )
    expect(getAttribute(markup, "message-response", "data-state")).toBe("text")
    expect(markup).toContain('data-slot="markdown"')
    expect(markup).toContain("<strong")
  })

  it("says it's thinking while it streams with nothing yet", () => {
    const markup = render(<MessageResponse streaming>{""}</MessageResponse>)
    expect(getAttribute(markup, "message-response", "data-state")).toBe(
      "thinking"
    )
    expect(markup).toMatch(/role="status"[^>]*>Thinking…</)
    expect(
      render(
        <MessageResponse streaming placeholder="Searching the docs…">
          {""}
        </MessageResponse>
      )
    ).toContain("Searching the docs…")
  })

  it("says so when a finished reply has no text", () => {
    const markup = render(<MessageResponse>{"  "}</MessageResponse>)
    expect(getAttribute(markup, "message-response", "data-state")).toBe("empty")
    expect(markup).toContain("No response")
    expect(markup).not.toContain('role="status"')
  })

  it("marks the reply busy while it streams", () => {
    const markup = render(
      <MessageResponse streaming>{"Checking the"}</MessageResponse>
    )
    expect(markup).toContain('aria-busy="true"')
    expect(markup).toContain('data-slot="markdown-caret"')
  })

  it("follows the message's reading size", () => {
    const markup = render(
      <Message size="sm">
        <MessageContent>
          <MessageResponse>{"Hi"}</MessageResponse>
        </MessageContent>
      </Message>
    )
    expect(getAttribute(markup, "message-response", "data-size")).toBe("sm")
    expect(getAttribute(markup, "markdown", "data-size")).toBe("sm")
    expect(
      getAttribute(
        render(<MessageResponse size="lg">{"Hi"}</MessageResponse>),
        "markdown",
        "data-size"
      )
    ).toBe("lg")
  })

  it("draws known mentions as Message's chips", () => {
    const markup = render(
      <MessageResponse
        mentions={["@", "/"]}
        isKnownMention={(mention) =>
          ["@checkout.ts", "/review", "src/app.tsx"].includes(mention)
        }
      >
        {"Fixed @checkout.ts with /review, and `src/app.tsx` too."}
      </MessageResponse>
    )
    expect(markup.match(/data-slot="message-mention"/g)).toHaveLength(3)
    expect(markup).toContain('data-tone="skill"')
    expect(markup).toMatch(
      /data-tone="info"[^>]*data-kind="file"|data-kind="file"[^>]*data-tone="info"/
    )
  })

  it("hands mentions to renderMention", () => {
    const markup = render(
      <MessageResponse
        mentions={["@"]}
        renderMention={(mention) => (
          <a href={`/files/${mention.name}`}>{mention.label}</a>
        )}
      >
        {"Open @checkout.ts now"}
      </MessageResponse>
    )
    expect(markup).toContain('<a href="/files/checkout.ts">@checkout.ts</a>')
  })

  it("passes citation markers to components.cite", () => {
    const markup = render(
      <MessageResponse
        components={{
          cite: ({ indexes }) => <sup>{indexes.join(",")}</sup>,
        }}
      >
        {"Revenue grew 8% [1][2]."}
      </MessageResponse>
    )
    expect(markup).toContain("<sup>1,2</sup>")
  })
})
