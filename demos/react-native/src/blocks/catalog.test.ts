import { describe, expect, it } from "vitest"

import { BLOCK_TOPICS } from "../../../../apps/web/lib/block-gallery"
import { fabricatorBlocks } from "../../../../apps/web/registry/fabricator/blocks"
import {
  BLOCKS_HREF,
  DEMO_BLOCKS,
  getBlockLinkPath,
  getBlockName,
  getBlockSections,
  getBlockTitle,
} from "./catalog"

describe("the Blocks menu", () => {
  it("lists every Fabricator screen block but the web's landing pages", () => {
    expect(DEMO_BLOCKS.map(({ name }) => name).sort()).toEqual(
      fabricatorBlocks
        .filter(({ categories }) => !categories.includes("marketing"))
        .map(({ name }) => name)
        .sort()
    )
    expect(
      DEMO_BLOCKS.some(({ name }) => /^(sidebar|app-shell)-/.test(name))
    ).toBe(false)
  })

  it("keeps the gallery's sections and order", () => {
    const sections = getBlockSections()
    const order = BLOCK_TOPICS.map(({ id }) => id)
    expect(sections.map(({ id }) => order.indexOf(id))).toEqual(
      [...sections.map(({ id }) => order.indexOf(id))].sort((a, b) => a - b)
    )
    expect(sections[0]).toMatchObject({ id: "dashboard", title: "Dashboards" })
    expect(sections.at(-1)?.data.map(({ name }) => name)).toEqual(["auth-01"])
  })

  it("leaves out a section with no blocks", () => {
    expect(
      getBlockSections([
        {
          name: "mail-01",
          title: "Mail",
          summary: "",
          category: "mail",
        },
      ]).map(({ id }) => id)
    ).toEqual(["mail"])
  })

  it("gives each block the gallery's one-line summary", () => {
    const finance = DEMO_BLOCKS.find(({ name }) => name === "finance-01")
    expect(finance).toMatchObject({
      title: "Finance dashboard",
      summary: "Cash, runway and the payments waiting for approval.",
      category: "dashboard",
    })
  })
})

describe("block paths", () => {
  it("opens a block from its path", () => {
    expect(getBlockName("/blocks/mail-01")).toBe("mail-01")
    expect(getBlockName(BLOCKS_HREF)).toBeNull()
    expect(getBlockName("/blocks/sidebar-01")).toBeNull()
    expect(getBlockName("/components/mail-01")).toBeNull()
  })

  it("sends a link to the block it names, or the menu", () => {
    expect(getBlockLinkPath(["board-01"])).toBe("/blocks/board-01")
    expect(getBlockLinkPath([])).toBe(BLOCKS_HREF)
    expect(getBlockLinkPath(["nope"])).toBe(BLOCKS_HREF)
    expect(getBlockLinkPath(["board-01", "extra"])).toBe(BLOCKS_HREF)
  })

  it("names a block by its gallery title", () => {
    expect(getBlockTitle("assistant-01")).toBe("AI assistant")
    expect(getBlockTitle("nope")).toBe("nope")
  })
})
