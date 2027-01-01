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

describe("Approving a call by its arguments", () => {
  const draw = (kind: string, input: unknown) =>
    drawReply({
      run: {
        status: "running",
        steps: [
          {
            id: "call",
            type: "tool",
            name: "create_note",
            kind,
            status: "pending",
            approval: "requested",
            input,
          },
        ],
      },
    })

  it("puts what doesn't fit behind Show details, and never drops it", () => {
    const html = draw("mcp", {
      project: "site",
      kind: "text",
      title: "Launch",
      draft: true,
      brief: "Keep it short",
      labels: { area: "web" },
    })
    const details = html.indexOf('data-slot="tool-approval-details"')
    expect(html.indexOf("Launch")).toBeLessThan(details)
    expect(html.indexOf("Keep it short")).toBeGreaterThan(details)
    expect(html).toContain("{&quot;area&quot;:&quot;web&quot;}")
  })

  it("has no details when everything shows", () => {
    expect(draw("mcp", { title: "Launch" })).not.toContain("Show details")
    expect(draw("terminal", { command: "ls" })).not.toContain("Show details")
  })
})

describe("Approving an edit", () => {
  const draw = (diffs: unknown[]) =>
    drawReply({
      run: {
        status: "running",
        steps: [
          {
            id: "edit",
            type: "tool",
            name: "Edit",
            kind: "edit",
            status: "pending",
            approval: "requested",
            input: { file_path: "src/limits.ts" },
            diffs,
          },
        ],
      },
    })
  const request = (html: string) =>
    html.slice(html.indexOf('data-slot="tool-approval"'))
  // A path is drawn in two parts, so its folder can shorten and its name can't.
  const words = (html: string) => html.replace(/<[^>]+>/g, "")

  it("shows every file's change under its path", () => {
    const html = request(
      draw([
        { path: "src/limits.ts", oldText: "size = 5", newText: "size = 20" },
        { path: "src/copy.ts", oldText: "", newText: "limit" },
      ])
    )
    expect(html).toContain("Make this change?")
    expect(words(html)).toContain("src/limits.ts")
    expect(words(html)).toContain("src/copy.ts")
    expect(html.split('data-slot="file-diff-content"').length - 1).toBe(2)
  })

  it("names an emptied file, which has no lines to show", () => {
    const html = request(
      draw([{ path: "src/limits.ts", oldText: "", newText: "" }])
    )
    expect(words(html)).toContain("src/limits.ts")
  })

  it("names the file when the change didn't come with it", () => {
    const html = request(draw([{ path: "src/limits.ts" }]))
    expect(words(html)).toContain("limits.ts")
    expect(html).not.toContain('data-slot="file-diff-content"')
  })
})

describe("Calls the app draws itself", () => {
  const call = (id: string) => ({
    id,
    type: "tool",
    name: "get_issue",
    kind: "custom",
    status: "success",
  })
  const draw = (isMergeable?: boolean) =>
    drawReply(
      { run: { status: "running", steps: [call("one"), call("two")] } },
      {
        tools: { get_issue: { view: () => null, isMergeable } },
      }
    )

  it("keep a line each, or share one when the view allows it", () => {
    expect(draw()).not.toContain("×2")
    expect(draw(true)).toContain("×2")
  })
})

describe("The line over the composer", () => {
  const section = { id: "agents", title: "Agents", content: null }
  const draw = (label?: string) => {
    const html = renderToString(
      <Thread controller={controller}>
        <ThreadComposer
          activity={[{ ...section, label, summary: "2 working" }]}
        />
      </Thread>
    )
    const says = (part: string) =>
      html.match(new RegExp(`cn-thread-activity-${part} [^>]*>([^<]*)<`))?.[1]
    return [says("label"), says("summary")]
  }

  it("says a section's few words when there's no step to name", () => {
    expect(draw("Ship the limits")).toEqual(["Ship the limits", "2 working"])
    expect(draw()).toEqual(["2 working", undefined])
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
