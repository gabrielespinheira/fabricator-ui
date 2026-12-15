import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerHistory,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/registry/bases/base/ui/message-scroller"

const render = (element: React.ReactElement) =>
  renderToStaticMarkup(
    <MessageScrollerProvider>
      <MessageScroller>
        <MessageScrollerViewport>
          {element}
          <MessageScrollerContent />
        </MessageScrollerViewport>
      </MessageScroller>
    </MessageScrollerProvider>
  )

describe("MessageScrollerButton unread count", () => {
  it("shows no count by default", () => {
    const markup = render(<MessageScrollerButton />)
    expect(markup).not.toContain('data-slot="message-scroller-button-count"')
    expect(markup).toContain("Scroll to end")
  })

  it("shows the count in a badge and names it", () => {
    const markup = render(<MessageScrollerButton unreadCount={3} />)
    expect(markup).toMatch(/data-slot="message-scroller-button-count"[^>]*>3</)
    expect(markup).toContain("Scroll to end, 3 new messages")
    expect(markup).toMatch(
      /data-slot="message-scroller-button"[^>]*data-unread=""/
    )
  })

  it("caps a long count", () => {
    const markup = render(<MessageScrollerButton unreadCount={240} />)
    expect(markup).toMatch(
      /data-slot="message-scroller-button-count"[^>]*>99\+</
    )
  })
})

describe("MessageScrollerHistory", () => {
  it("offers to load earlier messages", () => {
    const markup = render(<MessageScrollerHistory hasMore onLoad={() => {}} />)
    expect(markup).toContain('data-slot="message-scroller-history"')
    expect(markup).toContain("Load earlier messages")
    expect(markup).toMatch(/data-state="idle"/)
  })

  it("announces a load in progress", () => {
    const markup = render(<MessageScrollerHistory hasMore loading />)
    expect(markup).toMatch(/data-state="loading"/)
    expect(markup).toContain('role="status"')
    expect(markup).toContain("Loading earlier messages")
    // The button stays, so focus isn't lost while older messages load.
    expect(markup).toMatch(/<button[^>]*aria-disabled="true"/)
  })

  it("renders nothing once the history has ended", () => {
    const markup = render(<MessageScrollerHistory hasMore={false} />)
    expect(markup).not.toContain('data-slot="message-scroller-history"')
  })

  it("renders what comes before the first message once the history has ended", () => {
    const markup = render(
      <MessageScrollerHistory hasMore={false}>
        Start of the conversation
      </MessageScrollerHistory>
    )
    expect(markup).toMatch(/data-state="end"/)
    expect(markup).toContain("Start of the conversation")
  })
})
