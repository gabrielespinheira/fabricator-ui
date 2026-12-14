import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  BottomNav,
  BottomNavItem,
  BottomNavLink,
} from "@/registry/fabricator/shared/ui/bottom-nav"

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

function getBadge(markup: string) {
  return markup.match(/data-slot="bottom-nav-badge"[^>]*>(.*?)<\/span>/)?.[1]
}

describe("BottomNav badges", () => {
  it("draws a count on the icon and reads it after the name", () => {
    const markup = render(
      <BottomNav aria-label="Main">
        <BottomNavItem label="Activity" icon={<svg />} badge={3} />
      </BottomNav>
    )
    expect(getBadge(markup)).toBe("3")
    expect(markup).toMatch(/data-slot="bottom-nav-badge"[^>]*aria-hidden/)
    expect(markup).toMatch(
      /Activity<\/span><\/span><span class="sr-only">3<\/span>/
    )
  })

  it("caps a count at 99+", () => {
    const markup = render(
      <BottomNavLink href="/inbox" label="Inbox" icon={<svg />} badge={120} />
    )
    expect(getBadge(markup)).toBe("99+")
  })

  it("draws a dot for true, with nothing extra to read", () => {
    const markup = render(<BottomNavItem label="Home" icon={<svg />} badge />)
    expect(markup).toContain('data-badge="dot"')
    expect(getBadge(markup)).toBe("")
    expect(markup).not.toContain("sr-only")
  })

  it("draws no badge for zero", () => {
    const markup = render(
      <BottomNavItem label="Home" icon={<svg />} badge={0} />
    )
    expect(markup).not.toContain("bottom-nav-badge")
  })
})
