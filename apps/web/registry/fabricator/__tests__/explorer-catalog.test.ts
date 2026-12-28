import { expect, it } from "vitest"

import { collectExplorerItems } from "@/registry/fabricator/explorer-catalog"

it("lists a web family and block without requiring native preview ownership", () => {
  const webFamily = {
    name: "kanban",
    title: "Kanban",
    type: "registry:component",
    meta: { nativeLanguages: false },
  }
  const items = collectExplorerItems([
    { name: "kanban", type: "registry:ui" },
    webFamily,
    { name: "sonner", type: "registry:ui" },
    { name: "fabricator-root", type: "registry:ui" },
    { name: "auth-01", title: "Authentication", type: "registry:block" },
    { name: "utils", type: "registry:lib" },
  ])

  expect(items.map(({ name }) => name)).toEqual(["auth-01", "kanban"])
  expect(items[0]).toMatchObject({ group: "Blocks", title: "Authentication" })
  expect(items[1]).toMatchObject({
    name: "kanban",
    title: "Kanban",
    type: "registry:component",
  })
})
