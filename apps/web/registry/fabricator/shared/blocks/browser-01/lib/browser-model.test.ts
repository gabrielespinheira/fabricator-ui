import { describe, expect, it } from "bun:test"

import {
  getFileName,
  getFullAddress,
  getHost,
  getSearchAddress,
  getSearchQuery,
  readDestination,
} from "@/registry/fabricator/shared/blocks/browser-01/lib/browser-address-model"
import {
  addSpace,
  type BrowserState,
  clearOpen,
  closeTab,
  describePage,
  findTabs,
  getAwakeIds,
  getNeighborSpace,
  getPage,
  getPlace,
  getRows,
  getShownIds,
  getSpace,
  getTabIds,
  goToSpace,
  MAX_PINNED,
  moveRow,
  nudgeRow,
  openTab,
  pairTab,
  placeTab,
  removeFolder,
  removeSpace,
  reopenTab,
  selectTab,
  step,
  visit,
} from "@/registry/fabricator/shared/blocks/browser-01/lib/browser-model"

const page = (name: string) => ({
  address: `https://${name}.example.com/`,
  title: name,
})

const createState = (): BrowserState => {
  const ids = ["mail", "wiki", "plan", "film", "news", "shop", "home"]
  return {
    spaceId: "work",
    closed: [],
    tabs: Object.fromEntries(
      ids.map((id) => [id, { id, trail: [page(id)], at: 0 }])
    ),
    spaces: [
      {
        id: "work",
        name: "Work",
        color: "#5b6cff",
        pinned: ["mail"],
        kept: [
          {
            kind: "folder",
            id: "launch",
            name: "Launch",
            isOpen: true,
            tabIds: ["plan", "film"],
          },
          { kind: "tab", id: "wiki" },
        ],
        open: ["news", "shop"],
        activeId: "news",
        pair: null,
      },
      {
        id: "me",
        name: "Personal",
        color: "#ff7a59",
        pinned: [],
        kept: [],
        open: ["home"],
        activeId: "home",
        pair: null,
      },
    ],
  }
}

/** A space's list as text: "Launch > plan film | news". */
const read = (state: BrowserState) =>
  getRows(getSpace(state))
    .map((row) =>
      row.kind === "line"
        ? "|"
        : row.kind === "folder"
          ? `${row.id}:`
          : row.folderId
            ? `(${row.id})`
            : row.id
    )
    .join(" ")

describe("addresses", () => {
  it("opens what reads as an address and searches for the rest", () => {
    expect(readDestination("  acme.com/plans ")).toEqual({
      kind: "address",
      address: "https://acme.com/plans",
    })
    expect(readDestination("localhost:3000")).toEqual({
      kind: "address",
      address: "http://localhost:3000",
    })
    expect(readDestination("http://acme.com")).toEqual({
      kind: "address",
      address: "http://acme.com",
    })
    expect(readDestination("what is acme.com")).toEqual({
      kind: "search",
      query: "what is acme.com",
    })
    expect(readDestination("launch")).toEqual({
      kind: "search",
      query: "launch",
    })
    expect(readDestination("   ")).toBeNull()
  })

  it("never opens an address that runs code or reads the disk", () => {
    for (const typed of [
      "javascript:alert(1)",
      "data:text/html,<p>",
      "file:///etc/hosts",
      "JavaScript:void(0)",
    ]) {
      expect(readDestination(typed)?.kind).toBe("search")
    }
  })

  it("reads an address back", () => {
    expect(getHost("https://www.acme.com/a?b")).toBe("acme.com")
    expect(getFileName("https://acme.com/a/Launch%20film.mp4?x=1")).toBe(
      "Launch film.mp4"
    )
    expect(getFileName("https://acme.com/a")).toBeNull()
    const search = getSearchAddress("50% off & more")
    expect(getSearchQuery(search)).toBe("50% off & more")
    expect(getFullAddress(search)).toBe("50% off & more")
  })
})

describe("closing", () => {
  it("removes an open tab, shows its neighbour, and brings it back whole", () => {
    let state = visit(createState(), "news", page("story"))
    state = closeTab(state, "news")
    expect(read(state)).toBe("launch: (plan) (film) wiki | shop")
    expect(getSpace(state).activeId).toBe("shop")
    state = reopenTab(goToSpace(state, "me"))
    expect(read(state)).toBe("launch: (plan) (film) wiki | news shop")
    expect(getSpace(state).activeId).toBe("news")
    expect(getPage(step(state, "news", -1).tabs.news!).title).toBe("news")
  })

  it("puts a kept tab back on its page instead of removing it", () => {
    let state = placeTab(createState(), "wiki", "kept")
    state = visit(selectTab(state, "wiki"), "wiki", page("elsewhere"))
    state = closeTab(state, "wiki")
    expect(getTabIds(getSpace(state))).toContain("wiki")
    expect(getPage(state.tabs.wiki!).title).toBe("wiki")
    expect(getSpace(state).activeId).toBeNull()
    expect(state.closed).toEqual([])
  })

  it("closes everything below the line, and nothing above it", () => {
    let state = clearOpen(createState())
    expect(read(state)).toBe("launch: (plan) (film) wiki |")
    state = reopenTab(reopenTab(state))
    expect(read(state)).toBe("launch: (plan) (film) wiki | news shop")
  })
})

describe("a trail", () => {
  it("forgets what was ahead when it goes somewhere new", () => {
    let state = visit(createState(), "news", page("a"))
    state = visit(state, "news", page("b"))
    state = step(step(step(state, "news", -1), "news", -1), "news", -1)
    expect(getPage(state.tabs.news!).title).toBe("news")
    state = visit(state, "news", page("c"))
    expect(state.tabs.news!.trail.map(({ title }) => title)).toEqual([
      "news",
      "c",
    ])
    expect(getPage(step(state, "news", 1).tabs.news!).title).toBe("c")
  })
})

describe("what a page says it is", () => {
  const from = "http://news.example.com"
  const opened = openTab(createState(), "new", {
    address: from,
    title: "news.example.com",
  })

  it("follows a redirect in place, so Back never lands on it again", () => {
    const to = "https://news.example.com/today"
    const state = describePage(opened, "new", from, { address: to })
    const tab = state.tabs["new"]!
    expect(getPage(tab).address).toBe(to)
    expect(tab.trail).toHaveLength(1)
  })

  it("takes the page's own title, and each one after it", () => {
    const first = describePage(opened, "new", from, { title: "The news" })
    expect(getPage(first.tabs["new"]!).title).toBe("The news")
    const second = describePage(first, "new", from, { title: "(2) The news" })
    expect(getPage(second.tabs["new"]!).title).toBe("(2) The news")
  })

  it("leaves the name of a page the app knows", () => {
    const known = { address: from, title: "News", icon: "page" }
    const state = openTab(createState(), "new", known)
    const same = describePage(state, "new", from, { title: "news-01" })
    expect(getPage(same.tabs["new"]!)).toEqual(known)
  })

  it("says nothing about a page the tab has left", () => {
    const gone = visit(opened, "new", page("shop"))
    expect(
      describePage(gone, "new", from, { title: "The news" }).tabs["new"]
    ).toEqual(gone.tabs["new"]!)
  })
})

describe("moving a row", () => {
  // launch: (plan) (film) wiki | news shop
  it("keeps what lands above the line and opens what lands below it", () => {
    let state = moveRow(createState(), "news", 3)
    expect(read(state)).toBe("launch: (plan) (film) news wiki | shop")
    expect(state.tabs.news!.home?.title).toBe("news")
    state = moveRow(state, "wiki", 5)
    expect(read(state)).toBe("launch: (plan) (film) news | wiki shop")
    expect(state.tabs.wiki!.home).toBeUndefined()
  })

  it("puts what lands between a folder's tabs in the folder", () => {
    expect(read(moveRow(createState(), "news", 1))).toBe(
      "launch: (news) (plan) (film) wiki | shop"
    )
    expect(read(moveRow(createState(), "news", 2))).toBe(
      "launch: (plan) (news) (film) wiki | shop"
    )
    expect(read(moveRow(createState(), "plan", 2))).toBe(
      "launch: (film) (plan) wiki | news shop"
    )
  })

  it("moves a folder whole, and never below the line", () => {
    // Dropped among its own tabs, it hasn't moved.
    for (const index of [0, 1, 2]) {
      expect(read(moveRow(createState(), "launch", index))).toBe(
        "launch: (plan) (film) wiki | news shop"
      )
    }
    expect(read(moveRow(createState(), "launch", 3))).toBe(
      "wiki launch: (plan) (film) | news shop"
    )
    expect(read(moveRow(createState(), "launch", 9))).toBe(
      "wiki launch: (plan) (film) | news shop"
    )
  })

  it("steps one row at a time from the keyboard", () => {
    let state = nudgeRow(createState(), "wiki", -1)
    expect(read(state)).toBe("launch: (plan) (wiki) (film) | news shop")
    state = nudgeRow(createState(), "launch", 1)
    expect(read(state)).toBe("wiki launch: (plan) (film) | news shop")
    expect(read(nudgeRow(state, "launch", -1))).toBe(
      "launch: (plan) (film) wiki | news shop"
    )
    expect(read(nudgeRow(createState(), "news", -1))).toBe(
      "launch: (plan) (film) wiki news | shop"
    )
  })

  it("leaves every tab in one place, wherever it's dropped", () => {
    const start = createState()
    const ids = getTabIds(getSpace(start)).toSorted()
    for (const row of getRows(getSpace(start))) {
      for (let index = 0; index < 8; index++) {
        const moved = moveRow(start, row.id, index)
        expect(getTabIds(getSpace(moved)).toSorted()).toEqual(ids)
      }
    }
  })
})

describe("places", () => {
  it("fills the pinned row and then takes no more", () => {
    let state = createState()
    for (let index = 0; index < MAX_PINNED + 2; index++) {
      state = openTab(state, `t${index}`, page(`t${index}`))
      state = placeTab(state, `t${index}`, "pinned")
    }
    expect(getSpace(state).pinned).toHaveLength(MAX_PINNED)
    expect(getPlace(getSpace(state), "t9")).toBe("open")
  })

  it("moves a tab to another space and stays here", () => {
    const state = placeTab(createState(), "news", "open", "me")
    expect(state.spaceId).toBe("work")
    expect(getSpace(state).activeId).toBe("shop")
    expect(getSpace(state, "me").open).toEqual(["news", "home"])
  })

  it("keeps a folder's tabs when the folder goes", () => {
    expect(read(removeFolder(createState(), "launch"))).toBe(
      "plan film wiki | news shop"
    )
  })
})

describe("two pages", () => {
  it("shows a pair from either of its tabs, and one when either closes", () => {
    let state = pairTab(createState(), "wiki")
    expect(getShownIds(getSpace(state))).toEqual(["news", "wiki"])
    state = selectTab(state, "shop")
    expect(getShownIds(getSpace(state))).toEqual(["shop"])
    state = selectTab(state, "news")
    expect(getShownIds(getSpace(state))).toEqual(["news", "wiki"])
    state = closeTab(state, "news")
    expect(getShownIds(getSpace(state))).toEqual(["wiki"])
  })

  it("keeps the pages on screen awake, then the last ones used", () => {
    expect(getAwakeIds(["b"], ["b", "a", "c", "d"], 3)).toEqual(["b", "a", "c"])
    expect(getAwakeIds(["a", "b"], ["c"], 1)).toEqual(["a", "b"])
  })
})

describe("spaces", () => {
  it("goes round from the last to the first", () => {
    const state = createState()
    expect(getNeighborSpace(state, 1)).toBe("me")
    expect(getNeighborSpace(goToSpace(state, "me"), 1)).toBe("work")
    expect(getNeighborSpace(state, -1)).toBe("me")
  })

  it("removes a space with its tabs, but never the last one", () => {
    let state = addSpace(createState(), {
      id: "new",
      name: "New",
      color: "#0a0",
    })
    expect(state.spaceId).toBe("new")
    state = removeSpace(removeSpace(state, "new"), "me")
    expect(state.spaceId).toBe("work")
    expect(state.tabs.home).toBeUndefined()
    expect(removeSpace(state, "work")).toBe(state)
    // A tab closed in a space that's gone opens in this one.
    const orphan = removeSpace(closeTab(createState(), "home"), "me")
    expect(getSpace(reopenTab(orphan)).open).toContain("home")
  })

  it("finds a tab in any space by its name or its site", () => {
    const find = (text: string) =>
      findTabs(createState(), text, getHost).map(({ tab }) => tab.id)
    expect(find("HOME")).toEqual(["home"])
    expect(find("shop.example")).toEqual(["shop"])
    expect(find("")).toHaveLength(7)
  })
})
