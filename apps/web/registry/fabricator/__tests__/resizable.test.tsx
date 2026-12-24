import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  ResizablePanel,
  ResizablePanelGroup,
} from "@/registry/fabricator/shared/ui/resizable"

function renderGroup(props: React.ComponentProps<typeof ResizablePanelGroup>) {
  const markup = renderToStaticMarkup(
    <ResizablePanelGroup {...props}>
      <ResizablePanel>Inbox</ResizablePanel>
    </ResizablePanelGroup>
  )
  return markup.slice(0, markup.indexOf(">"))
}

// react-resizable-panels sizes its group inline, which no class can override.
describe("the resizable group's size", () => {
  it("comes from className", () => {
    const group = renderGroup({ className: "h-60 w-80" })
    expect(group).toMatch(/class="[^"]*\bh-60\b/)
    expect(group).not.toMatch(/\bh-full\b|\bw-full\b/)
    expect(group).not.toMatch(/[";](?:height|width):/)
  })

  it("fills the parent by default and still takes a style", () => {
    expect(renderGroup({})).toMatch(/class="[^"]*\bh-full w-full\b/)
    expect(renderGroup({ style: { height: 240 } })).toContain("height:240px")
  })
})
