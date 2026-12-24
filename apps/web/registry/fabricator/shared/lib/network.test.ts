import { afterEach, describe, expect, it, vi } from "vitest"

import { getNetwork, isConnectionLite, subscribeToNetwork } from "./network"

const scope = globalThis as Record<string, unknown>
const originals = ["document", "navigator", "MutationObserver"].map(
  (name) => [name, Object.getOwnPropertyDescriptor(scope, name)] as const
)

function createPage(connection?: {
  saveData?: boolean
  effectiveType?: string
}) {
  const changes = new Set<() => void>()
  const attributes = new Map<string, string>()
  const observed = new Set<() => void>()
  const page = {
    connection: connection && {
      ...connection,
      addEventListener: (_: string, run: () => void) => changes.add(run),
      removeEventListener: (_: string, run: () => void) => changes.delete(run),
    },
    changes,
    change(next: { saveData?: boolean; effectiveType?: string }) {
      Object.assign(page.connection!, next)
      for (const run of [...changes]) run()
    },
    setMode(mode: string | null) {
      if (mode === null) attributes.delete("data-network")
      else attributes.set("data-network", mode)
      for (const run of [...observed]) run()
    },
  }
  const define = (name: string, value: unknown) =>
    Object.defineProperty(scope, name, { value, configurable: true })
  define("navigator", { connection: page.connection })
  define("document", {
    documentElement: {
      getAttribute: (name: string) => attributes.get(name) ?? null,
    },
  })
  define(
    "MutationObserver",
    class {
      constructor(private run: () => void) {}
      observe() {
        observed.add(this.run)
      }
      disconnect() {
        observed.delete(this.run)
      }
    }
  )
  return page
}

afterEach(() => {
  for (const [name, descriptor] of originals) {
    if (descriptor) Object.defineProperty(scope, name, descriptor)
    else delete scope[name]
  }
})

describe("network policy", () => {
  it("spares a slow connection and a data saver", () => {
    expect(isConnectionLite(undefined)).toBe(false)
    expect(isConnectionLite({ effectiveType: "4g" })).toBe(false)
    expect(isConnectionLite({ effectiveType: "3g" })).toBe(true)
    expect(isConnectionLite({ effectiveType: "4g", saveData: true })).toBe(true)
  })

  it("stays full where the browser says nothing", () => {
    createPage()
    expect(getNetwork().lite).toBe(false)
  })

  it("lets the page overrule the connection", () => {
    const page = createPage({ effectiveType: "3g" })
    expect(getNetwork().lite).toBe(true)
    page.setMode("full")
    expect(getNetwork().lite).toBe(false)
  })

  it("calls back on a change and stops listening with the last subscriber", () => {
    const page = createPage({ effectiveType: "4g" })
    const listener = vi.fn()
    const stop = subscribeToNetwork(listener)
    page.change({ effectiveType: "4g" })
    expect(listener).not.toHaveBeenCalled()
    page.change({ effectiveType: "2g" })
    expect(listener).toHaveBeenCalledTimes(1)
    expect(getNetwork().lite).toBe(true)
    page.setMode("full")
    expect(listener).toHaveBeenCalledTimes(2)
    stop()
    expect(page.changes.size).toBe(0)
  })
})
