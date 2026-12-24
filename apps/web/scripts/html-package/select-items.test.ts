import { describe, expect, it } from "vitest"

import { type Exceptions, selectItems } from "./select-items"

const entries = [
  { name: "button", type: "registry:ui" },
  { name: "chat", type: "registry:component" },
  { name: "login-01", type: "registry:block" },
  { name: "use-mobile", type: "registry:hook" },
  { name: "canvas", type: "registry:ui" },
]

const none: Exceptions = { excluded: [], withoutExamples: [] }
const today = new Date("2026-12-08")

describe("selectItems", () => {
  it("bundles components and blocks, never hooks or libs", () => {
    expect(selectItems(entries, none, today)).toEqual({
      components: ["button", "canvas", "chat"],
      blocks: ["login-01"],
      problems: [],
    })
  })

  it("bundles the providers the runtime loads, whatever their type", () => {
    const withProviders = [
      ...entries,
      { name: "density", type: "registry:lib" },
      { name: "direction", type: "registry:ui" },
    ]
    expect(selectItems(withProviders, none, today).components).toEqual([
      "button",
      "canvas",
      "chat",
      "density",
      "direction",
    ])
  })

  it("leaves excluded items out", () => {
    const exceptions: Exceptions = {
      excluded: [
        {
          name: "canvas",
          reason: "Needs node renderers as functions.",
          reviewed: "2026-12-01",
        },
      ],
      withoutExamples: [],
    }
    expect(selectItems(entries, exceptions, today).components).toEqual([
      "button",
      "chat",
    ])
  })

  it("reports exceptions for missing items and stale reviews", () => {
    const exceptions: Exceptions = {
      excluded: [
        {
          name: "removed",
          reason: "Was removed from the registry.",
          reviewed: "2026-12-01",
        },
      ],
      withoutExamples: [
        {
          name: "button",
          reason: "Examples use state for now.",
          reviewed: "2026-01-01",
        },
      ],
    }
    const { problems } = selectItems(entries, exceptions, today)
    expect(problems).toHaveLength(2)
    expect(problems[0]).toContain('"removed"')
    expect(problems[1]).toContain("2026-01-01")
  })
})
