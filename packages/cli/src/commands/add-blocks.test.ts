import { afterEach, describe, expect, it, vi } from "vitest"

import { findBlocks } from "./add"

afterEach(() => vi.unstubAllGlobals())

describe("findBlocks", () => {
  it("names the blocks among unknown items, so a package app can explain them", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL) =>
        String(url).endsWith("/login-01.json")
          ? Response.json({ type: "registry:block" })
          : new Response("Not found", { status: 404 })
      )
    )
    expect(
      await findBlocks(["login-01", "buton"], "https://example.test")
    ).toEqual(["login-01"])
  })

  it("finds none offline", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed")
      })
    )
    expect(await findBlocks(["login-01"], "https://example.test")).toEqual([])
  })
})
