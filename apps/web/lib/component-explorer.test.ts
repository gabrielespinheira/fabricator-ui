import { describe, expect, it } from "vitest"

import {
  COMPONENT_PATH,
  filterExplorerComponents,
  getExplorerInstallNames,
  getExplorerNavGroups,
  getExplorerTabId,
  getGroupNavId,
  getNewTabId,
  isNewTab,
} from "./component-explorer"

describe("getExplorerTabId", () => {
  it("reads the tab a link opens", () => {
    expect(getExplorerTabId("/")).toBe("overview")
    expect(getExplorerTabId("/icons")).toBe("icons")
    expect(getExplorerTabId(`${COMPONENT_PATH}button`)).toBe("button")
  })

  it("has no tab for anything else", () => {
    expect(getExplorerTabId(undefined)).toBeNull()
    expect(getExplorerTabId("/docs")).toBeNull()
    expect(getExplorerTabId("/components")).toBeNull()
  })
})

describe("filterExplorerComponents", () => {
  it("searches names and titles without changing the inventory", () => {
    const components = [
      { slug: "switch", title: "Switch", group: "Forms" as const },
      { slug: "editor", title: "Rich Text Editor", group: "Advanced" as const },
    ]
    expect(
      filterExplorerComponents(components, " RICH ").map((item) => item.slug)
    ).toEqual(["editor"])
    expect(filterExplorerComponents(components, "missing")).toEqual([])
    expect(components[0]?.slug).toBe("switch")
  })
})

describe("getNewTabId", () => {
  it("numbers new tabs from one", () => {
    expect(getNewTabId([])).toBe("new-1")
    expect(getNewTabId(["overview", "button"])).toBe("new-1")
  })

  it("takes the first number nothing uses", () => {
    expect(getNewTabId(["new-1", "button", "new-3"])).toBe("new-2")
  })

  it("is a new tab, and component tabs are not", () => {
    expect(isNewTab(getNewTabId([]))).toBe(true)
    expect(isNewTab("button")).toBe(false)
    expect(isNewTab("overview")).toBe(false)
    expect(isNewTab(null)).toBe(false)
  })
})

describe("composed example installation", () => {
  it("installs Data Table directly", () => {
    expect(getExplorerInstallNames("data-table")).toEqual(["data-table"])
  })
})

describe("getExplorerNavGroups", () => {
  const icons = {
    overview: "home",
    groups: { Basics: "box", Layout: "layers" },
  }

  it("lists an overview, then one row per component group holding its components", () => {
    const groups = getExplorerNavGroups(
      [
        { slug: "tooltip", title: "Tooltip", group: "Layout" },
        { slug: "button", title: "Button", group: "Basics" },
        { slug: "dialog", title: "Dialog", group: "Layout" },
      ],
      icons
    )
    expect(groups.map((group) => group.label)).toEqual([
      undefined,
      "Components",
    ])
    expect(groups[0]?.items).toEqual([
      {
        id: "overview",
        label: "Overview",
        href: "/",
        icon: "home",
        mobile: "tab",
      },
    ])
    expect(
      groups[1]?.items.map((item) => [
        item.label,
        item.icon,
        item.badge,
        item.children?.map((child) => child.href),
      ])
    ).toEqual([
      ["Basics", "box", 1, ["/components/button"]],
      ["Layout", "layers", 2, ["/components/dialog", "/components/tooltip"]],
    ])
  })

  it("puts an app's own pages after the overview", () => {
    const blocks = { id: "blocks", label: "Blocks", href: "/blocks" }
    const groups = getExplorerNavGroups([], icons, { pages: [blocks] })
    expect(groups[0]?.items.map((item) => item.id)).toEqual([
      "overview",
      "blocks",
    ])
  })

  it("links App Shell above its companions and counts only components", () => {
    const groups = getExplorerNavGroups(
      [
        { slug: "sidebar", title: "Sidebar", group: "App Shell" },
        { slug: "app-shell", title: "App Shell", group: "App Shell" },
        { slug: "app-nav", title: "App Nav", group: "App Shell" },
      ],
      icons,
      {
        referencesByComponent: new Map([
          [
            "app-shell",
            [
              { id: "/docs/app-shell/panel", label: "Right Panel" },
              { id: "/docs/app-shell/main", label: "Main Column" },
            ],
          ],
        ]),
      }
    )
    expect(groups[1].items).toMatchObject([
      {
        id: "group-app-shell",
        label: "App Shell",
        href: "/components/app-shell",
        badge: 3,
        children: [
          { id: "sidebar" },
          { id: "/docs/app-shell/panel" },
          { id: "/docs/app-shell/main" },
          { id: "app-nav" },
        ],
      },
    ])
  })

  it("keeps filtered children reachable when the parent is missing", () => {
    const [, groups] = getExplorerNavGroups(
      [
        { slug: "sidebar", title: "Sidebar", group: "App Shell" },
        { slug: "record-view", title: "Record View", group: "Advanced" },
      ],
      icons
    )
    expect(
      groups.items.map((item) => [item.href, item.children?.[0]?.href])
    ).toEqual([
      [undefined, "/components/sidebar"],
      [undefined, "/components/record-view"],
    ])
  })

  it("keeps docs routes while using the same groups and ordering", () => {
    const groups = getExplorerNavGroups(
      [
        {
          slug: "button",
          title: "Button",
          group: "Basics",
          href: "/docs/components/button",
        },
      ],
      icons,
      { overviewHref: "/docs" }
    )
    expect(groups[0]?.items[0]?.href).toBe("/docs")
    expect(groups[1]?.items[0]?.children?.[0]?.href).toBe(
      "/docs/components/button"
    )
  })

  it("badges a component new or updated in a recent release, as the docs sidebar does", () => {
    const groups = getExplorerNavGroups(
      [
        { slug: "button", title: "Button", group: "Basics", release: "new" },
        { slug: "badge", title: "Badge", group: "Basics", release: "updated" },
        { slug: "kbd", title: "Kbd", group: "Basics" },
      ],
      icons
    )
    expect(
      groups[1]?.items[0]?.children?.map((child) => [child.id, child.badge])
    ).toEqual([
      ["badge", "Updated"],
      ["button", "New"],
      ["kbd", undefined],
    ])
  })

  it("lets the components be dragged into a new order when asked", () => {
    expect(getExplorerNavGroups([], icons)[1]?.reorderable).toBe(false)
    expect(
      getExplorerNavGroups([], icons, { reorderable: true })[1]?.reorderable
    ).toBe(true)
  })
})

describe("getGroupNavId", () => {
  it.each([
    ["Basics", "group-basics"],
    ["App Shell", "group-app-shell"],
    ["Forms", "group-forms"],
    ["Layout", "group-navigation-layout"],
    ["Charts", "group-charts"],
    ["AI", "group-ai-chat"],
    ["Advanced", "group-advanced"],
  ] as const)("preserves the saved navigation identity of %s", (group, id) => {
    expect(getGroupNavId(group)).toBe(id)
  })
})
