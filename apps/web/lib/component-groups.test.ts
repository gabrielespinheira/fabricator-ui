import { readdirSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import {
  COMPONENT_GROUPS,
  getComponentGroup,
  groupComponentPages,
} from "@/lib/component-groups"

function getComponentSlugs() {
  return readdirSync(path.join(process.cwd(), "content/docs/components"))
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
    [
      "Basics",
      ["dropdown-menu", "resizable", "scroll-area", "tabs", "typography"],
    ],
    [
      "App Shell",
      [
        "app-shell",
        "app-nav",
        "sidebar",
        "tab-strip",
        "user-menu",
        "workspace-switcher",
      ],
    ],
    ["Layout", ["card", "dialog", "toast", "empty", "skeleton"]],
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
        "theme-toggle",
        "hold-button",
        "toolbar",
      ],
    ],
    ["Charts", ["area-chart", "delta", "segmented-meter"]],
    ["AI", ["attachment", "bot-face", "chat-input", "tool-call"]],
    [
      "Advanced",
      [
        "kanban",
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

  it("returns groups in the fixed order, keeping page order inside each", () => {
    const pages = [
      { url: "/docs/components/message" },
      { url: "/docs/components/dialog" },
      { url: "/docs/components/button" },
      { url: "/docs/components/bubble" },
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
          { url: "/docs/components/bubble" },
        ],
      },
    ])
  })
})
