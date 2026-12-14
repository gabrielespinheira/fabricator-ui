import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  BottomNav,
  BottomNavAction,
  BottomNavGroup,
  BottomNavItem,
  BottomNavLink,
  BottomNavSearch,
  useBottomNav,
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

describe("BottomNav clusters", () => {
  it("puts tabs placed straight in the bar into one tabs capsule", () => {
    const markup = render(
      <BottomNav aria-label="Main">
        <BottomNavItem label="Home" icon={<svg />} active />
        <BottomNavItem label="Inbox" icon={<svg />} />
      </BottomNav>
    )
    expect(markup.match(/data-slot="bottom-nav-tabs"/g)).toHaveLength(1)
    expect(markup.match(/data-slot="bottom-nav-cluster"/g)).toHaveLength(1)
    expect(markup).toContain('data-layout="single"')
    expect(markup).toContain('data-key="tabs-0"')
  })

  it("spreads tabs and search, keyed by part or by the key given", () => {
    const markup = render(
      <BottomNav>
        <BottomNavItem label="Home" icon={<svg />} active />
        <BottomNavSearch key="find" />
      </BottomNav>
    )
    expect(markup).toContain('data-layout="spread"')
    expect(markup).toContain('data-key="tabs-0"')
    expect(markup).toContain('data-key="find"')
    expect(markup).toContain('role="search"')
  })

  it("gives a lone action a capsule, tinted when prominent", () => {
    const markup = render(
      <BottomNav>
        <BottomNavAction label="New task" icon={<svg />} prominent />
      </BottomNav>
    )
    expect(markup).toMatch(
      /data-slot="bottom-nav-group"[^>]*data-prominent=""|data-prominent=""[^>]*data-slot="bottom-nav-group"/
    )
    expect(markup).toContain('aria-label="New task"')
    expect(markup).toMatch(/data-slot="bottom-nav-action"/)
  })

  it("keeps an explicit group as one capsule of actions", () => {
    const markup = render(
      <BottomNav>
        <BottomNavGroup aria-label="Item">
          <BottomNavAction label="Like" icon={<svg />} />
          <BottomNavAction label="Share" icon={<svg />} />
        </BottomNavGroup>
      </BottomNav>
    )
    expect(markup.match(/data-slot="bottom-nav-group"/g)).toHaveLength(1)
    expect(markup.match(/data-slot="bottom-nav-action"/g)).toHaveLength(2)
  })

  it("folds the tabs into the current one while minimized", () => {
    const markup = render(
      <BottomNav minimized>
        <BottomNavItem label="Home" icon={<svg />} active />
        <BottomNavItem label="Inbox" icon={<svg />} />
      </BottomNav>
    )
    expect(markup).toContain('data-mode="minimized"')
    expect(markup).toMatch(/data-slot="bottom-nav-tabs" data-collapsed=""/)
  })

  it("names only the current tab unless asked for every name or none", () => {
    expect(render(<BottomNav />)).toContain('data-labels="active"')
    expect(render(<BottomNav labels="always" />)).toContain(
      'data-labels="always"'
    )
    expect(render(<BottomNav labels="never" />)).toContain(
      'data-labels="never"'
    )
  })

  it("sorts a component that declares its part as that part", () => {
    function CartActions() {
      return (
        <BottomNavGroup>
          <BottomNavAction label="Basket" icon={<svg />} />
        </BottomNavGroup>
      )
    }
    CartActions.bottomNavPart = "group" as const
    function Wrapped() {
      return <BottomNavGroup />
    }
    const clusters = (markup: string) =>
      [
        ...markup.matchAll(
          /data-slot="bottom-nav-cluster"[^>]*data-part="(\w+)"/g
        ),
      ].map((match) => match[1])
    expect(
      clusters(
        render(
          <BottomNav>
            <BottomNavItem label="Home" icon={<svg />} active />
            <CartActions />
          </BottomNav>
        )
      )
    ).toEqual(["tabs", "group"])
    // Undeclared, it is read as a tab.
    expect(
      clusters(
        render(
          <BottomNav>
            <BottomNavItem label="Home" icon={<svg />} active />
            <Wrapped />
          </BottomNav>
        )
      )
    ).toEqual(["tabs"])
  })

  it("tells a part of its own which names show", () => {
    function Probe() {
      const { labels, mode } = useBottomNav()
      return <span data-probe={`${labels} ${mode}`} />
    }
    expect(
      render(
        <BottomNav labels="always">
          <Probe />
        </BottomNav>
      )
    ).toContain('data-probe="always expanded"')
  })
})

describe("BottomNavAction", () => {
  it("shows its label as a text button", () => {
    const markup = render(<BottomNavAction label="Continue" showLabel />)
    expect(markup).toContain("data-label")
    expect(markup).toContain(">Continue</span>")
    expect(markup).not.toContain('aria-label="Continue"')
  })

  it("waits on a spinner and takes no presses while pending", () => {
    const markup = render(
      <BottomNavAction label="Save" icon={<svg />} pending />
    )
    expect(markup).toContain('aria-busy="true"')
    expect(markup).toContain("disabled")
    expect(markup).toContain("data-pending")
  })

  it("names an icon action with its count, so the name holds what shows", () => {
    expect(
      render(<BottomNavAction label="Basket" icon={<svg />} badge={3} />)
    ).toContain('aria-label="Basket 3"')
    expect(
      render(<BottomNavAction label="Basket" icon={<svg />} badge />)
    ).toContain('aria-label="Basket"')
  })
})

describe("BottomNavSearch", () => {
  it("starts closed, its field out of the tab order", () => {
    const markup = render(<BottomNavSearch label="Search files" />)
    expect(markup).toContain('aria-expanded="false"')
    expect(markup).toMatch(/<input[^>]*tabindex="-1"/i)
    expect(markup).toContain('placeholder="Search files"')
  })

  it("is a search landmark named by its label", () => {
    expect(render(<BottomNavSearch label="Search files" />)).toMatch(
      /role="search" aria-label="Search files"/
    )
  })

  it("opens with defaultOpen", () => {
    const markup = render(<BottomNavSearch defaultOpen />)
    expect(markup).toContain('data-open=""')
    expect(markup).toContain('aria-expanded="true"')
  })
})
