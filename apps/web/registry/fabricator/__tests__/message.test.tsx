import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageFooter,
  MessageMention,
  MessageText,
} from "@/registry/bases/base/ui/message"

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

function getAttribute(markup: string, slot: string, name: string) {
  return markup.match(
    new RegExp(`data-slot="${slot}"[^>]*?${name}="([^"]*)"`)
  )?.[1]
}

describe("MessageFooter reveal", () => {
  it("shows the footer by default", () => {
    const markup = render(
      <Message>
        <MessageContent>
          <MessageFooter>Delivered</MessageFooter>
        </MessageContent>
      </Message>
    )
    expect(getAttribute(markup, "message-footer", "data-reveal")).toBe("always")
  })

  it("marks a footer that waits for the pointer, the focus or a tap", () => {
    const markup = render(
      <Message>
        <MessageContent>
          <MessageBubble>
            <MessageBubbleContent>Ship it</MessageBubbleContent>
          </MessageBubble>
          <MessageFooter reveal="hover">
            <time dateTime="2026-12-13T09:41">9:41</time>
          </MessageFooter>
        </MessageContent>
      </Message>
    )
    expect(getAttribute(markup, "message-footer", "data-reveal")).toBe("hover")
  })
})

describe("Message reveal", () => {
  it("starts with its hover rows hidden until a tap reveals them", () => {
    const markup = render(
      <Message>
        <MessageContent>
          <MessageFooter reveal="hover">9:41</MessageFooter>
        </MessageContent>
      </Message>
    )
    expect(markup).toMatch(/data-slot="message"/)
    expect(markup).not.toContain("data-revealed")
  })

  it("keeps the props it's given", () => {
    const markup = render(
      <Message align="end" role="article" aria-label="You, 9:41">
        <MessageContent />
      </Message>
    )
    expect(getAttribute(markup, "message", "data-align")).toBe("end")
    expect(markup).toContain('aria-label="You, 9:41"')
  })
})

describe("Message size", () => {
  it("reads at the default size unless it's given one", () => {
    expect(getAttribute(render(<Message />), "message", "data-size")).toBe(
      "default"
    )
    expect(
      getAttribute(render(<Message size="sm" />), "message", "data-size")
    ).toBe("sm")
    expect(
      getAttribute(render(<Message size="lg" />), "message", "data-size")
    ).toBe("lg")
  })
})

describe("MessageText", () => {
  it("keeps the text and its line breaks", () => {
    const markup = render(
      <MessageText>{"First line\nSecond line"}</MessageText>
    )
    expect(markup).toContain('data-slot="message-text"')
    expect(markup).toContain("First line\nSecond line")
    expect(markup).not.toContain('data-slot="message-mention"')
  })

  it("folds a pasted log from the server's drawing on", () => {
    const log = Array.from({ length: 30 }, (_, line) => `Step ${line}`)
    expect(render(<MessageText>{log.join("\n")}</MessageText>)).toContain(
      "Show more"
    )
    expect(
      render(<MessageText>{log.slice(0, 3).join("\n")}</MessageText>)
    ).not.toContain("Show more")
  })

  it("draws the mentions its sigils find as chips", () => {
    const markup = render(
      <MessageText mentions={["@", "/"]}>
        Fix @checkout.ts with /review.
      </MessageText>
    )
    expect(markup.match(/data-slot="message-mention"/g)).toHaveLength(2)
    expect(getAttribute(markup, "message-mention", "data-tone")).toBe("info")
    expect(markup).toContain('data-tone="skill"')
    expect(markup).toContain("</span>.")
  })

  it("leaves names it doesn't know as text", () => {
    const markup = render(
      <MessageText mentions={["@"]} isKnownMention={() => false}>
        Ask @nobody
      </MessageText>
    )
    expect(markup).not.toContain('data-slot="message-mention"')
    expect(markup).toContain("Ask @nobody")
  })

  it("draws Chat Input's submitted parts", () => {
    const markup = render(
      <MessageText
        parts={[
          { type: "text", text: "Fix " },
          { type: "mention", kind: "file", id: "f1", label: "@checkout.ts" },
        ]}
      />
    )
    expect(getAttribute(markup, "message-mention", "data-kind")).toBe("file")
    expect(markup).toContain("@checkout.ts")
  })

  it("hands each mention to renderMention", () => {
    const markup = render(
      <MessageText
        mentions={["@"]}
        renderMention={(mention) => (
          <MessageMention
            key={mention.label}
            kind="file"
            render={<a href={`/files/${mention.name}`} />}
          >
            {mention.label}
          </MessageMention>
        )}
      >
        Open @checkout.ts
      </MessageText>
    )
    expect(markup).toMatch(/<a[^>]*href="\/files\/checkout.ts"/)
    expect(markup).toMatch(/<a[^>]*data-slot="message-mention"/)
  })

  it("folds after twelve lines unless told otherwise", () => {
    expect(
      getAttribute(
        render(<MessageText>Short</MessageText>),
        "message-text-body",
        "style"
      )
    ).toContain("--message-text-max-lines:12")
    expect(
      render(<MessageText maxLines={false}>Short</MessageText>)
    ).not.toContain("--message-text-max-lines")
  })
})

describe("MessageMention", () => {
  it("is text unless it's rendered as a link or button", () => {
    const markup = render(<MessageMention>@checkout.ts</MessageMention>)
    expect(markup).toMatch(/^<span[^>]*data-slot="message-mention"/)
    expect(getAttribute(markup, "message-mention", "data-tone")).toBe("info")
  })

  it("shows its icon in the sigil's place and keeps the sigil for copy and screen readers", () => {
    const markup = render(
      <MessageMention icon={<svg data-testid="icon" />}>
        @checkout.ts
      </MessageMention>
    )
    expect(markup).toContain('data-slot="message-mention-icon"')
    expect(markup).toMatch(/class="[^"]*sr-only[^"]*">@<\/span>/)
    expect(markup).toContain("checkout.ts")
  })

  it("takes its tint from its kind when its label has no sigil", () => {
    const markup = render(<MessageMention kind="skill">review</MessageMention>)
    expect(getAttribute(markup, "message-mention", "data-tone")).toBe("skill")
  })
})
