import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import { AppNav as BaseAppNav } from "@/registry/bases/base/ui/app-nav"
import { SidebarProvider as BaseSidebarProvider } from "@/registry/bases/base/ui/sidebar"

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg />,
}))

const BASES = [["base", BaseAppNav, BaseSidebarProvider]] as const

describe.each(BASES)("%s navigation", (_, AppNav, SidebarProvider) => {
  it("checks the icon column once per list rather than once per row", () => {
    let reads = 0
    const items = Array.from({ length: 40 }, (_, index) => ({
      id: String(index),
      label: `Page ${index}`,
      href: `/page-${index}`,
      get icon() {
        reads += 1
        return undefined
      },
    }))
    const html = renderToStaticMarkup(
      <SidebarProvider persist={false} shortcut={null}>
        <AppNav groups={[{ id: "pages", items }]} />
      </SidebarProvider>
    )
    expect(html).toContain("Page 39")
    expect(reads).toBeLessThan(items.length * 20)
  })

  it("builds a row's menu when it opens, not with the row", () => {
    let reads = 0
    const actions = [
      {
        id: "rename",
        get label() {
          reads += 1
          return "Rename"
        },
        onSelect: () => {},
      },
    ]
    const items = Array.from({ length: 40 }, (_, index) => ({
      id: String(index),
      label: `Page ${index}`,
      href: `/page-${index}`,
      actions,
    }))
    const html = renderToStaticMarkup(
      <SidebarProvider persist={false} shortcut={null}>
        <AppNav
          groups={[{ id: "pages", reorderable: true, items }]}
          customizable
        />
      </SidebarProvider>
    )
    expect(html).toContain("Page 39 actions")
    expect(reads).toBe(0)
  })
})
