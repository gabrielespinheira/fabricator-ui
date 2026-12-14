import { describe, expect, it } from "vitest"

import {
  closeCommandPage,
  getCommandHints,
  getCommandKeyAction,
  openCommandPage,
  type CommandKeyInput,
} from "./command-model"

const key = (input: Partial<CommandKeyInput>): CommandKeyInput => ({
  key: "",
  search: "",
  caretAtEnd: true,
  depth: 0,
  ...input,
})

describe("getCommandKeyAction", () => {
  it("opens the highlighted item's page on Tab", () => {
    expect(
      getCommandKeyAction(key({ key: "Tab", selectedPage: "theme" }))
    ).toEqual({ type: "open", page: "theme" })
  })

  it("leaves Tab alone when the highlighted item has no page", () => {
    expect(getCommandKeyAction(key({ key: "Tab" }))).toBeNull()
  })

  it("leaves Shift+Tab to move focus", () => {
    expect(
      getCommandKeyAction(
        key({ key: "Tab", shiftKey: true, selectedPage: "theme" })
      )
    ).toBeNull()
  })

  it("opens on Right arrow only with the caret at the end of the search", () => {
    expect(
      getCommandKeyAction(
        key({ key: "ArrowRight", selectedPage: "theme", search: "th" })
      )
    ).toEqual({ type: "open", page: "theme" })
    expect(
      getCommandKeyAction(
        key({
          key: "ArrowRight",
          selectedPage: "theme",
          search: "th",
          caretAtEnd: false,
        })
      )
    ).toBeNull()
  })

  it("goes back on Escape inside a page", () => {
    expect(getCommandKeyAction(key({ key: "Escape", depth: 1 }))).toEqual({
      type: "back",
    })
  })

  it("leaves Escape at the root to close the dialog", () => {
    expect(getCommandKeyAction(key({ key: "Escape", depth: 0 }))).toBeNull()
  })

  it("goes back on Backspace only when the search is empty", () => {
    expect(getCommandKeyAction(key({ key: "Backspace", depth: 2 }))).toEqual({
      type: "back",
    })
    expect(
      getCommandKeyAction(key({ key: "Backspace", depth: 2, search: "a" }))
    ).toBeNull()
    expect(getCommandKeyAction(key({ key: "Backspace", depth: 0 }))).toBeNull()
  })

  it("ignores keys while an input method composes", () => {
    expect(
      getCommandKeyAction(key({ key: "Escape", depth: 1, isComposing: true }))
    ).toBeNull()
  })

  it("ignores modified keys", () => {
    expect(
      getCommandKeyAction(key({ key: "Backspace", depth: 1, metaKey: true }))
    ).toBeNull()
    expect(
      getCommandKeyAction(
        key({ key: "ArrowRight", selectedPage: "theme", altKey: true })
      )
    ).toBeNull()
  })
})

describe("page stack", () => {
  it("remembers the opener and search of each level", () => {
    const one = openCommandPage([], {
      page: "theme",
      value: "Change theme",
      search: "the",
    })
    const two = openCommandPage(one, {
      page: "accent",
      value: "Accent",
      search: "",
    })
    expect(two.map((entry) => entry.page)).toEqual(["theme", "accent"])

    const back = closeCommandPage(two)
    expect(back.stack.map((entry) => entry.page)).toEqual(["theme"])
    expect(back.restored).toEqual({
      page: "accent",
      value: "Accent",
      search: "",
    })

    const root = closeCommandPage(back.stack)
    expect(root.stack).toEqual([])
    expect(root.restored?.search).toBe("the")
  })

  it("does nothing at the root", () => {
    expect(closeCommandPage([])).toEqual({ stack: [], restored: undefined })
  })

  it("never opens the page it is already on", () => {
    const one = openCommandPage([], { page: "theme", value: "a", search: "" })
    expect(
      openCommandPage(one, { page: "theme", value: "a", search: "" })
    ).toBe(one)
  })
})

describe("getCommandHints", () => {
  it("offers close at the root of a dialog", () => {
    expect(getCommandHints({ depth: 0, inDialog: true })).toEqual([
      "navigate",
      "select",
      "close",
    ])
  })

  it("adds open when the highlighted item has a page", () => {
    expect(
      getCommandHints({ depth: 0, inDialog: true, selectedHasPage: true })
    ).toEqual(["navigate", "select", "open", "close"])
  })

  it("offers back inside a page, inline or in a dialog", () => {
    expect(getCommandHints({ depth: 1, inDialog: false })).toEqual([
      "navigate",
      "select",
      "back",
    ])
  })

  it("has nothing to close inline at the root", () => {
    expect(getCommandHints({ depth: 0, inDialog: false })).toEqual([
      "navigate",
      "select",
    ])
  })
})
