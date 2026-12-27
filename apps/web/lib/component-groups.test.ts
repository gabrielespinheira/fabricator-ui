import { readdirSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import {
  COMPONENT_GROUPS,
  getComponentGroup,
  groupComponentPages,
} from "@/lib/component-groups"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "..")

function getComponentSlugs() {
  return readdirSync(path.join(WEB, "content/docs/components"))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => file.replace(/\.mdx$/, ""))
}

describe("getComponentGroup", () => {
  it("uses the same seven groups in browse order", () => {
    expect(COMPONENT_GROUPS).toEqual([
      "Basics",
      "App Shell",
      "Layout",
      "Forms",
      "Charts",
      "AI",
      "Advanced",
    ])
  })

  it.each([
    ["Basics", ["dropdown-menu", "resizable", "scroll-area", "tabs", "text"]],
    [
      "App Shell",
      [
        "app-shell",
        "app-nav",
        "sidebar",
        "tab-strip",
        "theme-toggle",
        "user-menu",
        "workspace-switcher",
      ],
    ],
    ["Layout", ["card", "dialog", "toast", "empty", "skeleton", "toolbar"]],
    [
      "Forms",
      [
        "input",
        "radio-group",
        "slider",
        "switch",
        "textarea",
        "label",
        "button-group",
        "hold-button",
      ],
    ],
    ["Charts", ["area-chart", "delta", "segmented-meter"]],
    ["AI", ["attachment", "bot-face", "chat-input", "tool-call"]],
    [
      "Advanced",
      [
        "kanban",
        "properties",
        "record-view",
        "device",
        "folder",
        "blueprint",
        "text-motion",
        "data-table",
        "markdown",
      ],
    ],
  ] as const)("groups related pages in %s", (group, slugs) => {
    for (const slug of slugs) expect(getComponentGroup(slug), slug).toBe(group)
  })

  it("groups every component page", () => {
    for (const slug of getComponentSlugs()) {
      expect(COMPONENT_GROUPS).toContain(getComponentGroup(slug))
    }
  })

  it("throws for a component without a group", () => {
    expect(() => getComponentGroup("not-a-component")).toThrow(
      /not-a-component/
    )
  })
})

describe("groupComponentPages", () => {
  it("keeps the shell first and Record View immediately after Kanban", () => {
    const pages = [
      "app-nav",
      "app-shell",
      "kanban",
      "markdown",
      "record-view",
    ].map((slug) => ({ url: "/docs/components/" + slug }))
    expect(groupComponentPages(pages).flatMap((group) => group.pages)).toEqual([
      pages[1],
      pages[0],
      pages[2],
      pages[4],
      pages[3],
    ])
  })

  it("keeps Canvas's kits and panels under it, and a companion alone on its own", () => {
    const page = (slug: string) => ({ url: "/docs/components/" + slug })
    const pages = [
      "canvas",
      "canvas-agent",
      "canvas-automation",
      "canvas-live",
      "device",
    ].map(page)
    expect(groupComponentPages(pages).flatMap((group) => group.pages)).toEqual(
      [
        "canvas",
        "canvas-automation",
        "canvas-agent",
        "canvas-live",
        "device",
      ].map(page)
    )
    expect(
      groupComponentPages([page("canvas-live")]).flatMap((group) => group.pages)
    ).toEqual([page("canvas-live")])
  })

  it("returns groups in the fixed order, keeping page order inside each", () => {
    const pages = [
      { url: "/docs/components/message" },
      { url: "/docs/components/dialog" },
      { url: "/docs/components/button" },
      { url: "/docs/components/chat-input" },
    ]

    expect(groupComponentPages(pages)).toEqual([
      { group: "Basics", pages: [{ url: "/docs/components/button" }] },
      {
        group: "Layout",
        pages: [{ url: "/docs/components/dialog" }],
      },
      {
        group: "AI",
        pages: [
          { url: "/docs/components/message" },
          { url: "/docs/components/chat-input" },
        ],
      },
    ])
  })
})
