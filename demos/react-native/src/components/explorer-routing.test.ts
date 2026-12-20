import { describe, expect, it } from "vitest"

import {
  getComponentDocsUrl,
  getComponentInstallCommand,
  getPathFromUrl,
} from "./component-model"

describe("native explorer routes", () => {
  it("opens a block from its link, and the Blocks menu otherwise", () => {
    expect(getPathFromUrl("fabricator-ui://blocks")).toBe("/blocks")
    expect(getPathFromUrl("fabricator-ui://blocks/finance-01")).toBe(
      "/blocks/finance-01"
    )
    // Not a Fabricator screen block, or not one at all: the menu.
    expect(getPathFromUrl("fabricator-ui://blocks/login-01")).toBe("/blocks")
    expect(getPathFromUrl("fabricator-ui://blocks/nope")).toBe("/blocks")
    expect(getPathFromUrl("fabricator-ui://blocks/finance-01/extra")).toBe(
      "/blocks"
    )
  })
  it("opens component list links in the Components directory", () => {
    expect(getPathFromUrl("fabricator-ui://components")).toBe("/components")
    expect(getPathFromUrl("fabricator-ui://components/?theme=dark")).toBe(
      "/components"
    )
  })
  it("opens Icons and components without accepting nonexistent icon routes", () => {
    expect(getPathFromUrl("fabricator-ui://icons")).toBe("/icons")
    expect(getPathFromUrl("fabricator-ui://components/color-picker")).toBe(
      "/components/color-picker"
    )
    expect(getPathFromUrl("fabricator-ui://icons/missing")).toBeNull()
  })
  it("gives composed examples valid installation and documentation targets", () => {
    expect(getComponentInstallCommand("data-table")).toBe(
      "npx fabricator-ui@latest add data-table"
    )
    expect(getComponentInstallCommand("text")).toBe(
      "npx fabricator-ui@latest add text"
    )
    expect(getComponentDocsUrl("data-table")).toBe(
      "https://fabricator.sharphaw.com/docs/components/data-table"
    )
  })
})
