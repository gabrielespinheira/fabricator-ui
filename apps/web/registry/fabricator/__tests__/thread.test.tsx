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

/** A Thread on the server around one reply. */
function drawReply(
  reply: Record<string, unknown>,
  props: Partial<React.ComponentProps<typeof Thread>> = {}
) {
  const branch = { index: 0, count: 1 }
  const messages = [
    { id: "u", role: "user", text: "Go", status: "sent", parentId: null },
    { id: "a", role: "assistant", parentId: "u", ...reply },
  ].map((message) => ({ ...message, branch }))
  return renderToString(
    <Thread
      controller={
        {
          messages,
          status: "ready",
          send: () => {},
          respond: () => {},
        } as unknown as React.ComponentProps<typeof Thread>["controller"]
      }
      {...props}
    />
  ).replaceAll("<!-- -->", "")
}

describe("Allowing several calls at once", () => {
  const call = (id: string, request?: Record<string, unknown>) => ({
    id,
    type: "tool",
    name: id,
    kind: "custom",
    status: "pending",
    approval: "requested",
    request,
  })
  const draw = (...steps: unknown[]) =>
    drawReply({ run: { status: "running", steps } })

  it("covers every call by default", () => {
    expect(draw(call("one"), call("two"))).toContain("Allow all 2")
  })

  it("leaves out a risky call and one the app holds back", () => {
    const html = draw(
      call("one"),
      call("two"),
      call("three", { risk: "high" }),
      call("four", { allowsTogether: false })
    )
    expect(html).toContain("Allow 2 safe")
    expect(html).not.toContain("Allow all")
  })

  it("isn't offered when only one may go", () => {
    const html = draw(call("one"), call("two", { allowsTogether: false }))
    expect(html).not.toMatch(/Allow (all|\d)/)
  })
})

describe("A settled reply", () => {
  const run = {
    status: "success",
    steps: [
      { id: "m", type: "message", status: "success", text: "See @limits.ts" },
    ],
  }

  it("shows the app's own count of what it changed", () => {
    const html = drawReply({
      run,
      changes: { files: 12, added: 340, removed: 9 },
    })
    expect(html).toContain("12 files")
    expect(html).toContain("340")
  })

  it("draws the mentions the app knows as chips", () => {
    const chips = (isKnownMention: () => boolean) =>
      drawReply({ run }, { mentions: ["@"], isKnownMention }).split(
        'data-slot="message-mention"'
      ).length - 1
    expect(chips(() => true)).toBe(1)
    expect(chips(() => false)).toBe(0)
  })
})
