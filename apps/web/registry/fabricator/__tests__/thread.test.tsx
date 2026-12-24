import * as React from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadViewport,
} from "@/registry/bases/base/ui/thread"

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: ({ lucide }: { lucide: string }) => (
    <svg data-icon-name={lucide} />
  ),
}))

const controller = {
  messages: [],
  status: "ready",
  send: () => {},
} as unknown as React.ComponentProps<typeof Thread>["controller"]

/** Where the server puts the composer of a thread with no messages. */
function getPlacement(children?: React.ReactNode) {
  const html = renderToString(
    <Thread controller={controller}>{children}</Thread>
  )
  return html.match(/data-slot="thread"[^>]*?data-empty="([^"]*)"/)?.[1]
}

describe("An empty Thread on the server", () => {
  it("centers the composer of a thread with the default parts", () => {
    expect(getPlacement()).toBe("center")
  })

  it("puts it where ThreadEmpty asks, however deep that is", () => {
    const parts = (placement?: "center" | "bottom") => (
      <>
        <ThreadViewport>
          <ThreadEmpty placement={placement} />
          <ThreadMessages />
        </ThreadViewport>
        <ThreadComposer />
      </>
    )
    expect(getPlacement(parts())).toBe("center")
    expect(getPlacement(parts("bottom"))).toBe("bottom")
  })

  it("keeps it at the bottom without a ThreadEmpty", () => {
    expect(getPlacement(<ThreadComposer />)).toBe("bottom")
  })
})
