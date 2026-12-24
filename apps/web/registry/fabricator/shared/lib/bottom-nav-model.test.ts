import { describe, expect, it } from "vitest"

import {
  type BottomNavScrollTracker,
  getBottomNavBadge,
  getBottomNavClearance,
  getBottomNavFit,
  getBottomNavPresence,
  mergeBottomNavPresence,
  stepBottomNavMode,
  trackBottomNavScroll,
} from "./bottom-nav-model"

describe("getBottomNavBadge", () => {
  it("shows nothing for no badge, false, zero or an empty string", () => {
    expect(getBottomNavBadge(undefined)).toBeUndefined()
    expect(getBottomNavBadge(false)).toBeUndefined()
    expect(getBottomNavBadge(0)).toBeUndefined()
    expect(getBottomNavBadge("")).toBeUndefined()
  })

  it("shows a dot for true", () => {
    expect(getBottomNavBadge(true)).toEqual({ kind: "dot" })
  })

  it("shows a count up to 99, then 99+", () => {
    expect(getBottomNavBadge(3)).toEqual({ kind: "count", text: "3" })
    expect(getBottomNavBadge(99)).toEqual({ kind: "count", text: "99" })
    expect(getBottomNavBadge(100)).toEqual({ kind: "count", text: "99+" })
  })

  it("ignores counts that aren't positive whole numbers", () => {
    expect(getBottomNavBadge(-2)).toBeUndefined()
    expect(getBottomNavBadge(Number.NaN)).toBeUndefined()
    expect(getBottomNavBadge(2.6)).toEqual({ kind: "count", text: "2" })
  })

  it("shows a string as it is", () => {
    expect(getBottomNavBadge("New")).toEqual({ kind: "count", text: "New" })
  })
})

describe("stepBottomNavMode", () => {
  it("minimizes only from expanded", () => {
    expect(stepBottomNavMode("expanded", { type: "minimize" })).toBe(
      "minimized"
    )
    expect(stepBottomNavMode("search", { type: "minimize" })).toBe("search")
  })

  it("expands from minimized but never closes search on a scroll", () => {
    expect(stepBottomNavMode("minimized", { type: "expand" })).toBe("expanded")
    expect(stepBottomNavMode("search", { type: "expand" })).toBe("search")
  })

  it("opens search from anywhere, and closes it to expanded", () => {
    expect(stepBottomNavMode("minimized", { type: "open-search" })).toBe(
      "search"
    )
    expect(stepBottomNavMode("search", { type: "close-search" })).toBe(
      "expanded"
    )
    expect(stepBottomNavMode("minimized", { type: "close-search" })).toBe(
      "minimized"
    )
  })

  it("resets on navigation, unless the next page starts in search", () => {
    expect(stepBottomNavMode("minimized", { type: "navigate" })).toBe(
      "expanded"
    )
    expect(stepBottomNavMode("search", { type: "navigate" })).toBe("expanded")
    expect(
      stepBottomNavMode("expanded", { type: "navigate", startsInSearch: true })
    ).toBe("search")
  })
})

describe("getBottomNavPresence", () => {
  it("steps aside for a claim before anything else", () => {
    expect(
      getBottomNavPresence({
        isClaimed: true,
        isEmpty: false,
        isKeyboardOpen: false,
        mode: "expanded",
      })
    ).toBe("claimed")
  })

  it("hides while the keyboard is up, except in search", () => {
    const base = { isClaimed: false, isEmpty: false, isKeyboardOpen: true }
    expect(getBottomNavPresence({ ...base, mode: "expanded" })).toBe("hidden")
    expect(getBottomNavPresence({ ...base, mode: "search" })).toBe("shown")
  })

  it("hides an empty bar", () => {
    expect(
      getBottomNavPresence({
        isClaimed: false,
        isEmpty: true,
        isKeyboardOpen: false,
        mode: "expanded",
      })
    ).toBe("hidden")
  })
})

describe("trackBottomNavScroll", () => {
  const page = { contentHeight: 3000, viewportHeight: 800, threshold: 24 }
  const start: BottomNavScrollTracker = { offset: 0, anchor: 0, direction: 0 }

  function scrollThrough(offsets: number[], options = page) {
    let tracker = start
    const intents: (string | null)[] = []
    for (const offset of offsets) {
      const result = trackBottomNavScroll(tracker, { ...options, offset })
      tracker = result.tracker
      intents.push(result.intent)
    }
    return intents
  }

  it("minimizes once a scroll down passes the threshold", () => {
    expect(scrollThrough([10, 20, 30])).toEqual([null, null, "minimize"])
  })

  it("expands on a shorter scroll back up, measured from the turn", () => {
    expect(scrollThrough([100, 200, 190, 185, 170])).toEqual([
      "minimize",
      "minimize",
      null,
      null,
      "expand",
    ])
  })

  it("expands at the top", () => {
    expect(scrollThrough([200, 0])).toEqual(["minimize", "expand"])
  })

  it("ignores overscroll past either end", () => {
    expect(scrollThrough([-40])).toEqual(["expand"])
    expect(scrollThrough([2200, 2300, 2250])).toEqual(["minimize", null, null])
  })

  it("never minimizes a page too short to need it", () => {
    expect(scrollThrough([20, 60], { ...page, contentHeight: 840 })).toEqual([
      null,
      null,
    ])
  })
})

describe("getBottomNavFit", () => {
  const geometry = { item: 44, gap: 8, padding: 6, innerGap: 4 }

  it("fits four tabs, search and two actions on a large phone", () => {
    expect(
      getBottomNavFit({
        ...geometry,
        width: 398,
        tabCount: 4,
        actionCount: 0,
        hasSearch: true,
      })
    ).toEqual({
      foldedActions: 0,
      isSearchFolded: false,
      areTabsCollapsed: false,
    })
  })

  it("folds actions past the second into a menu first", () => {
    expect(
      getBottomNavFit({
        ...geometry,
        width: 320,
        tabCount: 3,
        actionCount: 4,
        hasSearch: false,
      })
    ).toEqual({
      foldedActions: 2,
      isSearchFolded: false,
      areTabsCollapsed: false,
    })
  })

  it("then folds search into More", () => {
    expect(
      getBottomNavFit({
        ...geometry,
        width: 288,
        tabCount: 5,
        actionCount: 0,
        hasSearch: true,
      })
    ).toEqual({
      foldedActions: 0,
      isSearchFolded: true,
      areTabsCollapsed: false,
    })
  })

  it("collapses the tabs last", () => {
    expect(
      getBottomNavFit({
        ...geometry,
        width: 160,
        tabCount: 5,
        actionCount: 2,
        hasSearch: true,
      })
    ).toEqual({
      foldedActions: 0,
      isSearchFolded: true,
      areTabsCollapsed: true,
    })
  })
})

describe("mergeBottomNavPresence", () => {
  const entry = (key: string) => ({ key, value: key })

  it("keeps a leaving entry where it was", () => {
    const previous = mergeBottomNavPresence([], ["a", "b", "c"].map(entry))
    const next = mergeBottomNavPresence(previous, ["a", "c"].map(entry))
    expect(next.map((e) => [e.key, e.isLeaving])).toEqual([
      ["a", false],
      ["b", true],
      ["c", false],
    ])
  })

  it("brings back an entry that returns while leaving", () => {
    const first = mergeBottomNavPresence([], ["a", "b"].map(entry))
    const leaving = mergeBottomNavPresence(first, [entry("a")])
    const back = mergeBottomNavPresence(leaving, ["a", "b"].map(entry))
    expect(back.map((e) => [e.key, e.isLeaving])).toEqual([
      ["a", false],
      ["b", false],
    ])
  })

  it("places new entries in their order and leaving ones before them", () => {
    const first = mergeBottomNavPresence([], ["tabs", "search"].map(entry))
    const next = mergeBottomNavPresence(first, ["back", "actions"].map(entry))
    expect(next.map((e) => [e.key, e.isLeaving])).toEqual([
      ["tabs", true],
      ["search", true],
      ["back", false],
      ["actions", false],
    ])
  })

  it("keeps the latest value of a leaving entry", () => {
    const first = mergeBottomNavPresence([], [{ key: "a", value: 1 }])
    const next = mergeBottomNavPresence(first, [])
    expect(next).toEqual([{ key: "a", value: 1, isLeaving: true }])
  })
})

describe("getBottomNavClearance", () => {
  it("reaches from the screen's edge to the top of the bar", () => {
    expect(getBottomNavClearance({ bottom: 20, barHeight: 56 })).toBe(76)
  })

  it("adds an accessory and its gap", () => {
    expect(
      getBottomNavClearance({
        bottom: 20,
        barHeight: 56,
        accessoryHeight: 48,
        gap: 8,
      })
    ).toBe(132)
  })
})
