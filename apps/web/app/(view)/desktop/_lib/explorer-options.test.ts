import { createLoader } from "nuqs"
import { describe, expect, it } from "vitest"

import { countChangedOptions } from "../../app-shell/_lib/options"
import {
  DEFAULT_EXPLORER_OPTIONS,
  DESKTOP_EXPLORER_PARTS,
  DOCS_EXPLORER_PARTS,
  explorerParsers,
  getDocsExplorerOptions,
  getHiddenExplorerOptions,
} from "./explorer-options"

const load = (query: string) =>
  createLoader(explorerParsers)(new URLSearchParams(query))

describe("explorer options", () => {
  it("keeps documentation free of tabs and panels, including old URLs", () => {
    const options = getDocsExplorerOptions(load("tabs=main&panel=true"))
    expect(options).toMatchObject({ tabs: "none" })
    expect(options).not.toHaveProperty("panel")
    expect(DOCS_EXPLORER_PARTS).toEqual({ panel: false, status: true })
    expect(DEFAULT_EXPLORER_OPTIONS).toMatchObject({ tabs: "main" })
  })

  it("starts from the window the explorer has always been", () => {
    expect(DEFAULT_EXPLORER_OPTIONS).toEqual({
      collapse: "offcanvas",
      peek: "none",
      switcher: "none",
      account: "none",
      tabs: "main",
      window: "web",
      fullscreen: false,
      glass: true,
    })
    expect(DESKTOP_EXPLORER_PARTS).toEqual({ panel: true, status: true })
    expect(
      countChangedOptions(DEFAULT_EXPLORER_OPTIONS, DEFAULT_EXPLORER_OPTIONS)
    ).toBe(0)
  })

  it("reads changes from the URL, and nothing older links chose", () => {
    expect(load("collapse=icon&breadcrumb=true")).toEqual({
      ...DEFAULT_EXPLORER_OPTIONS,
      collapse: "icon",
    })
  })

  it("hides the runtime choices the window makes", () => {
    const hidden = getHiddenExplorerOptions({ hasGlass: true })
    expect([...hidden].sort()).toEqual(["fullscreen", "window"])
  })

  it("hides glass where the window has none", () => {
    expect(getHiddenExplorerOptions({ hasGlass: false }).has("glass")).toBe(
      true
    )
  })
})
