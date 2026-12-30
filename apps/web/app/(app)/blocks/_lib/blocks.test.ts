import { describe, expect, it } from "vitest"

import { BLOCKS as GALLERY_BLOCKS } from "./block-list"
import { blockPreviews } from "./block-previews"
import {
  ALL_BLOCKS,
  filterBlocks,
  getAddCommand,
  getBlockFilters,
  getBlockNeighbours,
  getBlockSummary,
  getCliCommand,
  getComponentLinks,
  getHashHref,
  isBlockFilter,
  orderBlocks,
} from "./blocks"

const block = (name: string, categories: string[]) => ({ name, categories })

const BLOCKS = [
  block("auth-01", ["authentication"]),
  block("finance-01", ["dashboard"]),
  block("settings-01", ["settings"]),
  block("mail-01", ["mail"]),
  block("assistant-01", ["chat"]),
  block("landing-01", ["marketing"]),
]

const namesOf = (blocks: ReadonlyArray<{ name: string }>) =>
  blocks.map(({ name }) => name)

describe("orderBlocks", () => {
  it("puts blocks in the gallery's order of topics, landing pages last", () => {
    expect(namesOf(orderBlocks(BLOCKS))).toEqual([
      "finance-01",
      "assistant-01",
      "mail-01",
      "settings-01",
      "auth-01",
      "landing-01",
    ])
  })

  it("goes by the first topic, leaving out App Shell starters and unknown ones", () => {
    const ordered = orderBlocks([
      block("app-shell-01", ["app-shell", "dashboard"]),
      block("odd-01", ["unknown"]),
      block("none-01", []),
      block("finance-01", ["dashboard"]),
    ])
    expect(namesOf(ordered)).toEqual(["finance-01"])
  })
})

describe("getBlockFilters", () => {
  it("offers everything, then each category that has a block", () => {
    expect(getBlockFilters(BLOCKS)).toEqual([
      { id: "all", title: "All" },
      { id: "dashboards", title: "Dashboards" },
      { id: "applications", title: "Applications" },
      { id: "marketing", title: "Marketing" },
    ])
    expect(
      getBlockFilters([block("mail-01", ["mail"])]).map(({ id }) => id)
    ).toEqual(["all", "applications"])
  })
})

describe("isBlockFilter", () => {
  it("knows the categories and the filter for all of them", () => {
    expect(isBlockFilter(ALL_BLOCKS)).toBe(true)
    expect(isBlockFilter("dashboards")).toBe(true)
    expect(isBlockFilter("applications")).toBe(true)
    expect(isBlockFilter("marketing")).toBe(true)
    expect(isBlockFilter("chat")).toBe(false)
    expect(isBlockFilter("app-shell")).toBe(false)
    expect(isBlockFilter(null)).toBe(false)
  })
})

describe("filterBlocks", () => {
  it("parts dashboards, whole apps and landing pages, or keeps all", () => {
    expect(namesOf(filterBlocks(BLOCKS, "marketing"))).toEqual(["landing-01"])
    expect(namesOf(filterBlocks(BLOCKS, "dashboards"))).toEqual([
      "auth-01",
      "finance-01",
      "settings-01",
    ])
    expect(namesOf(filterBlocks(BLOCKS, "applications"))).toEqual([
      "mail-01",
      "assistant-01",
    ])
    expect(filterBlocks(BLOCKS, ALL_BLOCKS)).toEqual(BLOCKS)
  })
})

describe("getHashHref", () => {
  it("sends an old block link to the block's page", () => {
    expect(getHashHref("#finance-01", BLOCKS)).toBe("/blocks/finance-01")
  })

  it("sends an old topic link to its category's filter", () => {
    expect(getHashHref("#authentication", BLOCKS)).toBe(
      "/blocks?category=dashboards"
    )
    expect(getHashHref("#chat", BLOCKS)).toBe("/blocks?category=applications")
    expect(getHashHref("#marketing", BLOCKS)).toBe("/blocks?category=marketing")
  })

  it("leaves every other hash alone", () => {
    expect(getHashHref("", BLOCKS)).toBeNull()
    expect(getHashHref("#", BLOCKS)).toBeNull()
    expect(getHashHref("#app-shell-01", BLOCKS)).toBeNull()
    expect(getHashHref("#all", BLOCKS)).toBeNull()
    expect(getHashHref("#../docs", BLOCKS)).toBeNull()
  })
})

describe("getBlockNeighbours", () => {
  it("gives the blocks before and after, with nothing past either end", () => {
    const [auth, finance, settings] = BLOCKS
    expect(getBlockNeighbours(BLOCKS, "finance-01")).toEqual({
      previous: auth,
      next: settings,
    })
    expect(getBlockNeighbours(BLOCKS, "auth-01")).toEqual({
      previous: null,
      next: finance,
    })
    expect(getBlockNeighbours(BLOCKS, "landing-01").next).toBeNull()
  })

  it("has none for an unknown block", () => {
    expect(getBlockNeighbours(BLOCKS, "odd-01")).toEqual({
      previous: null,
      next: null,
    })
  })
})

describe("getComponentLinks", () => {
  const titles: Record<string, string> = {
    button: "Button",
    "app-shell": "App Shell",
    card: "Card",
  }
  const getTitle = (slug: string) => titles[slug]

  it("links the dependencies that have a docs page, by title", () => {
    expect(
      getComponentLinks(
        ["card", "fluid-hover", "button", "app-shell"],
        getTitle
      )
    ).toEqual([
      { title: "App Shell", href: "/docs/components/app-shell" },
      { title: "Button", href: "/docs/components/button" },
      { title: "Card", href: "/docs/components/card" },
    ])
  })

  it("lists a component once", () => {
    expect(getComponentLinks(["card", "card"], getTitle)).toHaveLength(1)
  })
})

describe("getBlockSummary", () => {
  it("says in one line what a block on the gallery is for", () => {
    expect(getBlockSummary("finance-01", "Anything.")).toBe(
      "Cash, runway and the payments waiting for approval."
    )
  })

  it("falls back to the opening of a new block's description", () => {
    expect(
      getBlockSummary("new-01", "A help desk: tickets, replies and macros.")
    ).toBe("A help desk.")
    expect(getBlockSummary("new-01", "A help desk.")).toBe("A help desk.")
  })
})

describe("getAddCommand", () => {
  it("runs the CLI with the reader's package manager", () => {
    expect(getAddCommand("npm", "auth-01")).toBe(
      "npx fabcli@latest add auth-01"
    )
    expect(getAddCommand("bun", "auth-01")).toBe(
      "bunx --bun fabcli@latest add auth-01"
    )
    expect(getAddCommand("pnpm", "auth-01")).toBe(
      "pnpm dlx fabcli@latest add auth-01"
    )
    expect(getAddCommand("yarn", "auth-01")).toBe(
      "yarn dlx fabcli@latest add auth-01"
    )
  })
})

describe("getCliCommand", () => {
  it("runs any CLI command with the reader's package manager", () => {
    expect(getCliCommand("npm", "create my-app")).toBe(
      "npx fabcli@latest create my-app"
    )
    expect(getCliCommand("bun", "create my-app")).toBe(
      "bunx --bun fabcli@latest create my-app"
    )
  })
})

describe("blockPreviews", () => {
  // The gallery page throws on a block without pictures: capture them with
  // `bun run blocks:capture <name>` and import them in block-previews.ts.
  it("has a light and a dark picture for every block in the gallery", () => {
    const missing = GALLERY_BLOCKS.filter(
      ({ name }) => !blockPreviews[name]?.light || !blockPreviews[name]?.dark
    ).map(({ name }) => name)
    expect(missing).toEqual([])
  })
})
