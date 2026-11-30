import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import {
  collectNativeExplorerInputs,
  getNativeExplorerEntries,
  renderNativeExplorerIndex,
} from "./native-explorer-index"

const ROOT = path.resolve(import.meta.dirname, "..")

describe("the native explorer's catalog", () => {
  const titles = new Map([
    ["button", "Button"],
    ["slide-to-confirm", "Slide to Confirm"],
    ["stepper", "Stepper"],
    ["data-table", "Data Table"],
  ])

  it("lists every example under its docs title", () => {
    expect(
      getNativeExplorerEntries({
        examples: [
          { name: "slide-to-confirm", exportName: "SlideToConfirmExample" },
          { name: "button", exportName: "ButtonExample" },
        ],
        deferrals: [],
        documented: new Set(["button", "slide-to-confirm"]),
        titles,
      })
    ).toEqual([
      { name: "button", title: "Button", exportName: "ButtonExample" },
      {
        name: "slide-to-confirm",
        title: "Slide to Confirm",
        exportName: "SlideToConfirmExample",
      },
    ])
  })

  it("lists a deferred web component that has no example, with its reason", () => {
    expect(
      getNativeExplorerEntries({
        examples: [],
        deferrals: [
          { item: "stepper", reason: "Follows.", date: "2026-11-26" },
        ],
        documented: new Set(["stepper"]),
        titles,
      })
    ).toEqual([
      {
        name: "stepper",
        title: "Stepper",
        deferred: { reason: "Follows.", date: "2026-11-26" },
      },
    ])
  })

  it("prefers an example over a deferral, and leaves out undocumented deferrals such as blocks", () => {
    expect(
      getNativeExplorerEntries({
        examples: [{ name: "data-table", exportName: "DataTableExample" }],
        deferrals: [
          { item: "data-table", reason: "Later.", date: "2026-11-12" },
          { item: "mail-01", reason: "A block.", date: "2026-11-17" },
        ],
        documented: new Set(["data-table"]),
        titles,
      })
    ).toEqual([
      {
        name: "data-table",
        title: "Data Table",
        exportName: "DataTableExample",
      },
    ])
  })

  it("fails a demo without a docs title", () => {
    expect(() =>
      getNativeExplorerEntries({
        examples: [{ name: "mystery", exportName: "MysteryExample" }],
        deferrals: [],
        documented: new Set(),
        titles,
      })
    ).toThrow(/mystery/)
  })

  it("is committed as the build writes it", async () => {
    const committed = readFileSync(
      path.join(ROOT, "examples/native/__index__.ts"),
      "utf8"
    )
    const entries = getNativeExplorerEntries(
      await collectNativeExplorerInputs(ROOT)
    )
    expect(committed, "Run `bun run registry:native` in apps/web").toBe(
      renderNativeExplorerIndex(entries)
    )
  })
})
