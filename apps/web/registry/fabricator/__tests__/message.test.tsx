import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageFooter,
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
