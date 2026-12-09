import { describe, expect, it, vi } from "vitest"

import { createOpenStore, readActions } from "./model"

function attributes(values: Record<string, string>) {
  return (name: string) => values[name] ?? null
}

describe("readActions", () => {
  it("closes before it opens, so one button can swap dialogs", () => {
    expect(
      readActions(attributes({ "wf-open": "next", "wf-close": "current" }))
    ).toEqual([
      { type: "close", target: "current" },
      { type: "open", target: "next" },
    ])
  })

  it("reads several targets and a typed toast", () => {
    expect(
      readActions(
        attributes({
          "wf-toggle": "a  b",
          "wf-toast": "Saved",
          "wf-toast-type": "success",
        })
      )
    ).toEqual([
      { type: "toggle", target: "a" },
      { type: "toggle", target: "b" },
      { type: "toast", message: "Saved", toastType: "success" },
    ])
  })

  it("falls back to a default toast for an unknown type", () => {
    expect(
      readActions(attributes({ "wf-toast": "Hi", "wf-toast-type": "loud" }))
    ).toEqual([{ type: "toast", message: "Hi", toastType: "default" }])
  })
})

describe("createOpenStore", () => {
  it("applies actions and notifies only the addressed id", () => {
    const store = createOpenStore()
    const invite = vi.fn()
    const other = vi.fn()
    store.register("invite", false)
    store.subscribe("invite", invite)
    store.subscribe("other", other)

    store.apply({ type: "open", target: "invite" })
    store.apply({ type: "toggle", target: "invite" })
    store.apply({ type: "close", target: "invite" })

    expect(store.get("invite")).toBe(false)
    expect(invite).toHaveBeenCalledTimes(2)
    expect(other).not.toHaveBeenCalled()
  })

  it("keeps the first registered state", () => {
    const store = createOpenStore()
    store.register("a", true)
    store.register("a", false)
    expect(store.get("a")).toBe(true)
  })
})
