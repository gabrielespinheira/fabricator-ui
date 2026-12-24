import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { getNewIconKeys } from "@/lib/release-badges"

import {
  collectNativeExplorerInputs,
  getNativeExplorerEntries,
  getNativeExplorerReferences,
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
        releases: [],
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
        releases: [],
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
        releases: [],
      })
    ).toEqual([
      {
        name: "data-table",
        title: "Data Table",
        exportName: "DataTableExample",
      },
    ])
  })

  it("badges a demo new or updated in a recent release, as the docs do", () => {
    const entries = getNativeExplorerEntries({
      examples: [
        { name: "button", exportName: "ButtonExample" },
        { name: "data-table", exportName: "DataTableExample" },
        { name: "slide-to-confirm", exportName: "SlideToConfirmExample" },
      ],
      deferrals: [{ item: "stepper", reason: "Follows.", date: "2026-11-26" }],
      documented: new Set(["stepper"]),
      titles,
      releases: [
        { title: "Unreleased", new: ["stepper"], updated: ["button"] },
        {
          title: "Version 0.2.0",
          date: "2026-11-01T00:00:00.000Z",
          new: ["data-table"],
          updated: ["stepper"],
        },
        {
          title: "Version 0.1.0",
          date: "2026-10-01T00:00:00.000Z",
          new: ["slide-to-confirm"],
          updated: [],
        },
      ],
    })
    expect(
      Object.fromEntries(entries.map(({ name, release }) => [name, release]))
    ).toEqual({
      button: "updated",
      "data-table": "new",
      "slide-to-confirm": undefined,
      stepper: "new",
    })
    const index = renderNativeExplorerIndex(
      entries,
      ["ui:bell", "brands:x"],
      {}
    )
    expect(index).toContain('  "button": "updated",')
    expect(index).toContain('  "stepper": "new",')
    expect(index).not.toContain('"slide-to-confirm": "new"')
    expect(index).toContain(
      'export const NATIVE_NEW_ICONS: string[] = [\n  "ui:bell",\n  "brands:x",\n]'
    )
  })

  it("nests the docs' reference pages under their component, with their badge", () => {
    const references = getNativeExplorerReferences(
      [
        {
          url: "/docs/app-shell/header",
          title: "Header",
          description: "The header row.",
        },
        {
          url: "/docs/app-shell/panel",
          title: "Right Panel",
          description: "The column beside the page.",
        },
        {
          url: "/docs/advanced/kanban/card",
          title: "Kanban card",
          description: "One card.",
        },
        {
          url: "/docs/advanced/missing/part",
          title: "Not a demo",
          description: "Its component has no demo.",
        },
      ],
      new Set(["app-shell", "kanban"]),
      [{ title: "Unreleased", new: ["/docs/app-shell/panel"], updated: [] }]
    )
    expect(references).toEqual({
      "app-shell": [
        {
          slug: "panel",
          title: "Right Panel",
          description: "The column beside the page.",
          url: "/docs/app-shell/panel",
          release: "new",
        },
        {
          slug: "header",
          title: "Header",
          description: "The header row.",
          url: "/docs/app-shell/header",
        },
      ],
      kanban: [
        {
          slug: "card",
          title: "Kanban card",
          description: "One card.",
          url: "/docs/advanced/kanban/card",
        },
      ],
    })
    const index = renderNativeExplorerIndex(
      getNativeExplorerEntries({
        examples: [],
        deferrals: [],
        documented: new Set(),
        titles,
        releases: [],
      }),
      [],
      references
    )
    expect(index).toContain(
      '  "kanban": [\n    { slug: "card", title: "Kanban card", description: "One card.", url: "/docs/advanced/kanban/card" },\n  ],'
    )
  })

  it("fails a demo without a docs title", () => {
    expect(() =>
      getNativeExplorerEntries({
        examples: [{ name: "mystery", exportName: "MysteryExample" }],
        deferrals: [],
        documented: new Set(),
        titles,
        releases: [],
      })
    ).toThrow(/mystery/)
  })

  it("is committed as the build writes it", async () => {
    const committed = readFileSync(
      path.join(ROOT, "examples/native/__index__.ts"),
      "utf8"
    )
    const inputs = await collectNativeExplorerInputs(ROOT)
    const entries = getNativeExplorerEntries(inputs)
    expect(committed, "Run `bun run registry:native` in apps/web").toBe(
      renderNativeExplorerIndex(
        entries,
        getNewIconKeys(inputs.releases),
        getNativeExplorerReferences(
          inputs.referencePages,
          new Set(entries.map((entry) => entry.name)),
          inputs.releases
        )
      )
    )
  })
})
