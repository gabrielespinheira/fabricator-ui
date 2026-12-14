import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import {
  AppShell,
  AppShellHeader,
  AppShellMain,
  AppShellPanel,
  AppShellPanelTrigger,
} from "@/registry/bases/base/ui/app-shell"

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg />,
}))

function renderFrame(
  defaultLayout?: React.ComponentProps<typeof AppShell>["defaultLayout"]
) {
  return renderToStaticMarkup(
    <AppShell defaultLayout={defaultLayout} storage={null}>
      <AppShellMain>
        <AppShellHeader>
          <AppShellPanelTrigger panel="inspector" />
        </AppShellHeader>
      </AppShellMain>
      <>
        <AppShellPanel
          id="inspector"
          label="Details"
          defaultOpen
          defaultWidth={384}
          maxWidth={420}
        />
      </>
    </AppShell>
  )
}

describe("the server-rendered App Shell", () => {
  it("lays out an open panel and its earlier trigger before effects", () => {
    const html = renderFrame()
    expect(html).toMatch(/<aside[^>]*data-state="open"/)
    expect(html).toContain("--app-shell-panel-width:384px")
    expect(html).toContain("--app-shell-panel-trigger-shift:384px")
    expect(html).toContain('aria-label="Details"')
    expect(html).toContain('aria-expanded="true"')
  })

  it("respects a saved close and clamps the saved width for both parts", () => {
    const saved = { open: false, width: 800, view: null }
    const closed = renderFrame({ panels: { inspector: saved } })
    expect(closed).toMatch(/<aside[^>]*data-state="closed"[^>]*inert/)
    expect(closed).toContain("--app-shell-panel-trigger-shift:0px")
    const open = renderFrame({
      panels: { inspector: { ...saved, open: true } },
    })
    expect(open).toContain("--app-shell-panel-width:420px")
    expect(open).toContain("--app-shell-panel-trigger-shift:420px")
  })

  it("includes the automatic phone toggle without overriding never", () => {
    expect(renderFrame()).toContain('data-slot="sidebar-trigger"')
    const html = renderToStaticMarkup(
      <AppShell storage={null}>
        <AppShellMain>
          <AppShellHeader trigger="never" />
        </AppShellMain>
      </AppShell>
    )
    expect(html).not.toContain('data-slot="sidebar-trigger"')
  })

  it("reserves the panel width even when a component supplies it", () => {
    function Details() {
      return (
        <AppShellPanel
          id="details"
          label="Details"
          defaultOpen
          defaultWidth={360}
        />
      )
    }
    const html = renderToStaticMarkup(
      <AppShell storage={null}>
        <AppShellMain />
        <Details />
      </AppShell>
    )
    expect(html).toMatch(/<aside[^>]*data-state="open"/)
    expect(html).toContain("--app-shell-panel-width:360px")
  })
})
