import { describe, expect, it } from "vitest"

import { getDemoName, getPathFromUrl } from "./component-model"
import {
  getExplorerReferences,
  getReference,
  getReferenceUrl,
} from "./reference-model"

describe("the docs' reference pages in the demo", () => {
  it("nests App Shell's parts under App Shell in the docs' order", () => {
    const parts = getExplorerReferences().get("app-shell") ?? []
    expect(parts.slice(0, 3).map((item) => item.label)).toEqual([
      "AppShellMain",
      "AppShellHeader",
      "AppShellBreadcrumb",
    ])
    expect(parts[0]?.href).toBe("/components/app-shell/main")
  })

  it("nests the Advanced references under their component", () => {
    expect(
      getExplorerReferences()
        .get("data-table")
        ?.map((item) => item.href)
    ).toContain("/components/data-table/columns")
  })

  it("opens a reference at its component's path, not as a demo", () => {
    expect(getReference("/components/app-shell/main")).toMatchObject({
      component: "app-shell",
      title: "AppShellMain",
      url: "/docs/app-shell/main",
    })
    expect(getDemoName("/components/app-shell/main")).toBeNull()
    expect(getReference("/components/app-shell")).toBeNull()
    expect(getReference("/components/app-shell/missing")).toBeNull()
  })

  it("links a reference to its page on the website", () => {
    expect(getReferenceUrl("/docs/app-shell/main")).toBe(
      "https://fabricator.sharphaw.com/docs/app-shell/main"
    )
  })

  it("opens a reference from its deep link", () => {
    expect(getPathFromUrl("fabricator-ui://components/app-shell/main")).toBe(
      "/components/app-shell/main"
    )
  })
})
