import { describe, expect, it } from "vitest"

import {
  getComponentReferences,
  getDocsExplorerGroups,
  getDocsNeighbours,
  type ExplorerPage,
} from "./docs-explorer"
import { getDocsNavIcon } from "./explorer-icons"

describe("getComponentReferences", () => {
  it("lists App Shell's parts in docs order and other references by title, under their component", () => {
    const references = getComponentReferences([
      { url: "/docs/app-shell/header", title: "AppShellHeader" },
      { url: "/docs/app-shell/main", title: "AppShellMain" },
      { url: "/docs/advanced/kanban/toolbar", title: "Kanban toolbar" },
      { url: "/docs/advanced/kanban/card", title: "Kanban card" },
      { url: "/docs/components/kanban", title: "Kanban" },
    ])
    expect(
      Object.fromEntries(
        [...references].map(([slug, pages]) => [
          slug,
          pages.map((page) => page.url),
        ])
      )
    ).toEqual({
      kanban: ["/docs/advanced/kanban/card", "/docs/advanced/kanban/toolbar"],
      "app-shell": ["/docs/app-shell/main", "/docs/app-shell/header"],
    })
  })
})

describe("docs explorer", () => {
  it("nests Advanced references under their component", () => {
    const overview = "/docs/components/file-tree"
    const reference = "/docs/advanced/file-tree/selection"
    const pages = [
      { url: overview, title: "File Tree" },
      { url: reference, title: "File Tree selection" },
      { url: "/docs/advanced/data-table/rows", title: "Data Table rows" },
    ]

    const groups = getDocsExplorerGroups(pages)
    expect(groups.find(({ id }) => id === "components")?.items).toEqual([
      expect.objectContaining({
        id: "group-advanced",
        badge: 1,
        children: [
          expect.objectContaining({
            href: overview,
            children: [
              { id: reference, href: reference, label: "File Tree selection" },
            ],
          }),
        ],
      }),
    ])
    expect(groups.find(({ id }) => id === "guides")?.items).toEqual([])
    expect(getDocsNeighbours(pages, overview).next?.url).toBe(reference)
    expect(getDocsNeighbours(pages, reference).previous?.url).toBe(
      "/docs/components/file-tree"
    )
  })

  it("keeps guide links and lists each component once", () => {
    const groups = getDocsExplorerGroups([
      { url: "/docs", title: "Introduction" },
      { url: "/docs/components", title: "Components" },
      { url: "/docs/installation", title: "Installation" },
      { url: "/docs/javascript", title: "JavaScript" },
      { url: "/docs/components/button", title: "Button" },
    ])
    expect(groups[0]?.items.map((item) => item.label)).toEqual(["Overview"])
    expect(groups[1]).toMatchObject({
      label: "Components",
      items: [
        {
          label: "Basics",
          children: [{ href: "/docs/components/button" }],
        },
      ],
    })
    expect(
      groups[2]?.items.flatMap(
        (item) => item.children?.map((child) => child.href) ?? []
      )
    ).toEqual(["/docs/installation", "/docs/javascript"])
  })

  it("paginates Record View inside Kanban before the API references", () => {
    const pages = [
      { url: "/docs/components/kanban", title: "Kanban" },
      {
        url: "/docs/components/record-view",
        title: "Record View",
        release: "new",
      },
      { url: "/docs/advanced/kanban/card", title: "Kanban card" },
    ] satisfies ExplorerPage[]
    expect(getDocsExplorerGroups(pages)[1]?.items).toMatchObject([
      {
        label: "Advanced",
        badge: 2,
        children: [
          {
            id: "kanban",
            children: [
              { id: "record-view", href: pages[1]?.url, badge: "New" },
              { href: pages[2]?.url },
            ],
          },
        ],
      },
    ])
    expect(getDocsNeighbours(pages, "/docs/components/record-view")).toEqual({
      previous: pages[0],
      next: pages[2],
    })
  })

  it("lists Typography once in Basics and paginates App Shell and its children", () => {
    const pages = [
      { url: "/docs/foundations/typography", title: "Typography" },
      { url: "/docs/components/app-shell", title: "App Shell" },
      { url: "/docs/components/sidebar", title: "Sidebar" },
      { url: "/docs/app-shell/main", title: "AppShellMain" },
    ]
    expect(getDocsExplorerGroups(pages)).toMatchObject([
      { id: "explorer" },
      {
        id: "components",
        items: [
          { label: "Basics", children: [{ href: pages[0]?.url }] },
          {
            label: "App Shell",
            badge: 2,
            href: pages[1]?.url,
            children: [{ id: "sidebar" }, { href: pages[3]?.url }],
          },
        ],
      },
      { id: "guides", items: [] },
    ])
    expect(getDocsNeighbours(pages, "/docs/components/app-shell")).toEqual({
      previous: pages[0],
      next: pages[2],
    })
    expect(getDocsNeighbours(pages, "/docs/components/sidebar").next).toEqual(
      pages[3]
    )
  })
})

describe("docs explorer get started", () => {
  const pages = [
    { url: "/docs/components-json", title: "components.json" },
    { url: "/docs/monorepo", title: "Monorepo" },
    { url: "/docs/package-imports", title: "Package Imports" },
    { url: "/docs/dark-mode/vite", title: "Vite" },
    { url: "/docs/dark-mode", title: "Dark Mode" },
    { url: "/docs/dark-mode/astro", title: "Astro" },
    { url: "/docs/installation/astro", title: "Astro" },
    { url: "/docs/installation", title: "Installation" },
    { url: "/docs/installation/next", title: "Next.js", release: "new" },
  ] satisfies ExplorerPage[]

  it("nests framework guides under the page they belong to", () => {
    const getStarted = getDocsExplorerGroups(pages)
      .flatMap((group) => group.items)
      .find((item) => item.id === "Get started")
    expect(getStarted?.children).toEqual([
      {
        id: "/docs/installation",
        label: "Installation",
        href: "/docs/installation",
        children: [
          {
            id: "/docs/installation/astro",
            label: "Astro",
            href: "/docs/installation/astro",
          },
          {
            id: "/docs/installation/next",
            label: "Next.js",
            href: "/docs/installation/next",
            badge: "New",
          },
        ],
      },
      {
        id: "/docs/dark-mode",
        label: "Dark Mode",
        href: "/docs/dark-mode",
        children: [
          {
            id: "/docs/dark-mode/astro",
            label: "Astro",
            href: "/docs/dark-mode/astro",
          },
          {
            id: "/docs/dark-mode/vite",
            label: "Vite",
            href: "/docs/dark-mode/vite",
          },
        ],
      },
      expect.objectContaining({ href: "/docs/components-json" }),
      expect.objectContaining({ href: "/docs/package-imports" }),
      expect.objectContaining({ href: "/docs/monorepo" }),
    ])
  })

  it("paginates from a guide through its framework pages", () => {
    expect(getDocsNeighbours(pages, "/docs/installation").next?.url).toBe(
      "/docs/installation/astro"
    )
    expect(getDocsNeighbours(pages, "/docs/installation/next").next?.url).toBe(
      "/docs/dark-mode"
    )
  })
})

describe("docs explorer changelog", () => {
  it("lists unreleased changes, then releases newest first with their day", () => {
    const groups = getDocsExplorerGroups([
      { url: "/docs/changelog", title: "Changelog" },
      {
        url: "/docs/changelog/v0-4-0",
        title: "Version 0.4.0",
        date: "2026-10-28",
      },
      { url: "/docs/changelog/unreleased", title: "Unreleased" },
      {
        url: "/docs/changelog/v0-8-0",
        title: "Version 0.8.0",
        date: "2026-11-13",
      },
    ])
    const changelog = groups
      .flatMap((group) => group.items)
      .find((item) => item.id === "Changelog")
    expect(
      changelog?.children?.map((child) => [child.label, child.badge])
    ).toEqual([
      ["All releases", undefined],
      ["Unreleased", undefined],
      ["Version 0.8.0", "Nov 13"],
      ["Version 0.4.0", "Oct 28"],
    ])
  })
})

describe("docs pagination", () => {
  const components = [
    { slug: "badge", title: "Badge" },
    { slug: "bot-face", title: "BotFace" },
    { slug: "breadcrumb", title: "Breadcrumb" },
    { slug: "chat-input", title: "Chat Input" },
    { slug: "attachment", title: "Attachment" },
    { slug: "button", title: "Button" },
  ]
  const pages = [
    { url: "/docs/cli", title: "CLI" },
    { url: "/docs", title: "Introduction" },
    { url: "/docs/javascript", title: "JavaScript" },
    { url: "/docs/installation", title: "Installation" },
    { url: "/docs/foundations/colors", title: "Colors" },
    ...components.map(({ slug, title }) => ({
      url: `/docs/components/${slug}`,
      title,
    })),
  ]

  it("follows the sidebar's alphabetical order within a category", () => {
    expect(getDocsNeighbours(pages, "/docs/components/bot-face")).toEqual({
      previous: { url: "/docs/components/attachment", title: "Attachment" },
      next: { url: "/docs/components/chat-input", title: "Chat Input" },
    })
  })

  it("follows category order when crossing category boundaries", () => {
    expect(getDocsNeighbours(pages, "/docs/components/breadcrumb")).toEqual({
      previous: { url: "/docs/components/button", title: "Button" },
      next: { url: "/docs/components/attachment", title: "Attachment" },
    })
  })

  it("starts at Overview and follows the sidebar into the guides", () => {
    expect(getDocsNeighbours(pages, "/docs")).toEqual({
      previous: undefined,
      next: { url: "/docs/components/badge", title: "Badge" },
    })
    expect(getDocsNeighbours(pages, "/docs/components/chat-input")).toEqual({
      previous: { url: "/docs/components/bot-face", title: "BotFace" },
      next: { url: "/docs/installation", title: "Installation" },
    })
  })

  it("follows guide section order and stops at the last sidebar page", () => {
    expect(getDocsNeighbours(pages, "/docs/foundations/colors")).toEqual({
      previous: { url: "/docs/installation", title: "Installation" },
      next: { url: "/docs/cli", title: "CLI" },
    })
    expect(getDocsNeighbours(pages, "/docs/javascript")).toEqual({
      previous: { url: "/docs/cli", title: "CLI" },
      next: undefined,
    })
  })

  it.each(["/docs/components", "/docs/new", "/docs/rtl"])(
    "does not paginate %s when it is absent from the sidebar",
    (url) => {
      expect(
        getDocsNeighbours([...pages, { url, title: "Hidden" }], url)
      ).toEqual({ previous: undefined, next: undefined })
    }
  )

  it("badges pages that are new or updated in a recent release", () => {
    const groups = getDocsExplorerGroups([
      {
        url: "/docs/components/folder",
        title: "Folder",
        release: "new",
      },
      { url: "/docs/components/button", title: "Button" },
      {
        url: "/docs/foundations/motion",
        title: "Motion",
        release: "updated",
      },
    ])
    const items = groups.flatMap((group) =>
      group.items.flatMap((item) => item.children ?? [])
    )
    expect(items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: "Folder", badge: "New" }),
        expect.objectContaining({ label: "Motion", badge: "Updated" }),
      ])
    )
    expect(items.find((item) => item.label === "Button")).not.toHaveProperty(
      "badge"
    )
  })

  it("returns no neighbours for an unknown page", () => {
    expect(getDocsNeighbours(pages, "/docs/missing")).toEqual({
      previous: undefined,
      next: undefined,
    })
  })
})

describe("the two documentation sections", () => {
  const pages = [
    "/docs",
    "/docs/components/card",
    "/composite/docs",
    "/composite/docs/primitives/group",
    "/composite/docs/primitives/surface",
    "/composite/docs/traits/float",
    "/composite/docs/examples",
    "/composite/docs/examples/card",
    "/docs/installation",
  ].map((url) => ({ url, title: url.split("/").pop() ?? "Docs" }))

  it("keeps Composite out of the component sidebar and reading order", () => {
    const groups = getDocsExplorerGroups(pages)
    expect(groups.map((group) => group.label).slice(1)).toEqual([
      "Components",
      "Documentation",
    ])
    expect(JSON.stringify(groups)).not.toContain("/composite/docs")
    expect(getDocsNeighbours(pages, "/docs/components/card").next?.url).toBe(
      "/docs/installation"
    )
  })

  it("gives Composite its own Overview and expandable references", () => {
    const groups = getDocsExplorerGroups(pages, "composite")
    const items = groups.flatMap((group) => group.items)
    expect(items.map(({ label, href, badge }) => [label, href, badge])).toEqual(
      [
        ["Overview", "/composite/docs", undefined],
        ["Primitives", undefined, "2"],
        ["Traits", undefined, "1"],
        ["Examples", "/composite/docs/examples", "1"],
      ]
    )
    for (const item of items) {
      expect(getDocsNavIcon(item.id), item.label).toBeDefined()
    }
  })

  it("stops at the first and last Composite pages in teaching order", () => {
    const order = [
      "/composite/docs",
      "/composite/docs/primitives/surface",
      "/composite/docs/primitives/group",
      "/composite/docs/traits/float",
      "/composite/docs/examples",
      "/composite/docs/examples/card",
    ]
    for (const [index, url] of order.entries()) {
      const { previous, next } = getDocsNeighbours(pages, url)
      expect(previous?.url).toBe(order[index - 1])
      expect(next?.url).toBe(order[index + 1])
    }
  })
})
