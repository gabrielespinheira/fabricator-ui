import { describe, expect, it } from "vitest"

import { getDocsExplorerGroups } from "./docs-explorer"
import {
  countComponentPages,
  getDocsOverview,
  getDocsOverviewGroups,
  getLatestRelease,
  MissingGroupSummaryError,
} from "./docs-overview"

const pages = [
  { url: "/docs", title: "Introduction" },
  { url: "/docs/components/button", title: "Button" },
  { url: "/docs/components/badge", title: "Badge" },
  { url: "/docs/components/select", title: "Select" },
  { url: "/docs/components/app-shell", title: "App Shell" },
  { url: "/docs/components/sidebar", title: "Sidebar" },
  { url: "/docs/app-shell/header", title: "Header" },
]

function getComponentItems() {
  return (
    getDocsExplorerGroups(pages).find(({ id }) => id === "components")?.items ??
    []
  )
}

describe("docs overview", () => {
  it("links each component group to its first page with a summary and count", () => {
    expect(getDocsOverviewGroups(getComponentItems())).toEqual([
      expect.objectContaining({
        id: "group-basics",
        label: "Basics",
        href: "/docs/components/badge",
        count: "2 components",
        description: expect.any(String),
      }),
      expect.objectContaining({
        id: "group-app-shell",
        label: "App Shell",
        href: "/docs/components/app-shell",
        count: "2 components",
      }),
      expect.objectContaining({
        id: "group-forms",
        href: "/docs/components/select",
        count: "1 component",
      }),
    ])
  })

  it("fails loudly when a new group has no summary", () => {
    expect(() =>
      getDocsOverviewGroups([
        { id: "group-new", label: "New", href: "/docs/components/new" },
      ])
    ).toThrow(MissingGroupSummaryError)
  })

  it("names the newest dated release and skips unreleased changes", () => {
    expect(
      getLatestRelease([
        { url: "/docs/changelog", title: "Changelog" },
        { url: "/docs/changelog/unreleased", title: "Unreleased" },
        {
          url: "/docs/changelog/v0-8-0",
          title: "Version 0.8.0",
          date: "2026-10-01",
        },
        {
          url: "/docs/changelog/v0-9-0",
          title: "Version 0.9.0",
          date: "2026-11-10",
        },
        { url: "/docs/button", title: "Button", date: "2026-12-01" },
      ])
    ).toEqual({ url: "/docs/changelog/v0-9-0", title: "Version 0.9.0" })
  })

  it("has no release before the first one ships", () => {
    expect(
      getLatestRelease([
        { url: "/docs/changelog/unreleased", title: "Unreleased" },
      ])
    ).toBeUndefined()
  })

  it("counts nested components but skips topic references", () => {
    const overview = getDocsOverview([
      { url: "/docs/components/kanban", title: "Kanban" },
      { url: "/docs/components/record-view", title: "Record View" },
      { url: "/docs/advanced/kanban/card", title: "Kanban card" },
    ])
    expect(overview.groups[0]?.count).toBe("2 components")
    expect(overview.pageCount).toBe(2)
  })

  it("counts components without their references", () => {
    expect(countComponentPages(getComponentItems())).toBe(5)
  })

  it("builds the overview from the docs pages for the default base", () => {
    const overview = getDocsOverview([
      ...pages,
      {
        url: "/docs/changelog/v0-9-0",
        title: "Version 0.9.0",
        date: "2026-11-10",
      },
    ])
    expect(overview.pageCount).toBe(5)
    expect(overview.groups.map(({ id }) => id)).toEqual([
      "group-basics",
      "group-app-shell",
      "group-forms",
    ])
    expect(overview.latestRelease).toEqual({
      url: "/docs/changelog/v0-9-0",
      title: "Version 0.9.0",
    })
  })
})
