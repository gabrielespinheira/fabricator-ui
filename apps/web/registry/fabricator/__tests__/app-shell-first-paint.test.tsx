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
import {
  Sidebar,
  SidebarProvider,
  useSidebar,
} from "@/registry/bases/base/ui/sidebar"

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

  it("lays out around an inset sidebar, whatever variant it's given", () => {
    const html = renderToStaticMarkup(
      <AppShell storage={null}>
        <Sidebar variant="floating" />
        <AppShellMain />
      </AppShell>
    )
    expect(html).toMatch(/data-variant="inset"[^>]*data-slot="sidebar"/)
    expect(html).not.toContain('data-variant="floating"')
    const standalone = renderToStaticMarkup(
      <SidebarProvider>
        <Sidebar variant="floating" />
      </SidebarProvider>
    )
    expect(standalone).toMatch(
      /data-variant="floating"[^>]*data-slot="sidebar"/
    )
  })

  it("reveals the phone's sidebar from its side, with or without the bottom bar", () => {
    function MobileSidebar() {
      return <output>{useSidebar().mobileSidebar}</output>
    }
    for (const mobileNav of ["bottom", "sidebar"] as const) {
      const html = renderToStaticMarkup(
        <AppShell storage={null} mobileNav={mobileNav}>
          <AppShellMain>
            <MobileSidebar />
          </AppShellMain>
        </AppShell>
      )
      expect(html).toContain("<output>reveal</output>")
    }
  })
})
