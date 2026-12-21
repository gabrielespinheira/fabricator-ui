import * as React from "react"
import { prerender } from "react-dom/static"
import { describe, expect, it } from "vitest"

import {
  type ChatCallStep,
  defineChatComponent,
} from "@/registry/fabricator/shared/lib/chat-component-model"
import {
  ChatComponents,
  ChatComponentStep,
} from "@/registry/fabricator/shared/ui/chat-component"

// A static export (Next.js prerender, an SSG build) fails on any error thrown
// while rendering, and error boundaries don't run on the server. An app's
// component that throws must still leave its page buildable.

const chart = defineChatComponent({
  name: "draw_chart",
  title: "Chart",
  size: () => ({ aspectRatio: "4 / 3" }),
  text: () => "Revenue by month",
})

const step: ChatCallStep = {
  id: "chart",
  type: "tool",
  name: "draw_chart",
  output: {},
  status: "success",
}

async function prerenderStep(renderer: () => React.ReactNode) {
  const errors: unknown[] = []
  const { prelude } = await prerender(
    <ChatComponents components={[chart.render(renderer)]}>
      <ChatComponentStep step={step} where="pinned" />
    </ChatComponents>,
    { onError: (error) => void errors.push(error) }
  )
  return { html: await new Response(prelude).text(), errors }
}

describe("ChatComponent on the server", () => {
  it("never runs an app's component, so one that throws can't fail a build", async () => {
    const { html, errors } = await prerenderStep(() => {
      throw new Error("The chart library failed to load")
    })
    expect(errors).toEqual([])
    expect(html).toContain('data-slot="chat-component-loading"')
  })

  it("draws the loading block at the call's size, so hydrating shifts nothing", async () => {
    const { html } = await prerenderStep(() => <p>Revenue</p>)
    expect(html).not.toContain("Revenue")
    expect(html).toMatch(
      /data-slot="chat-component-loading"[^>]*aspect-ratio:4 \/ 3/
    )
  })
})
