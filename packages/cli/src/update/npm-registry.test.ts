import { afterEach, describe, expect, it, vi } from "vitest"

import { fetchLatestVersions } from "./npm-registry"

describe("fetchLatestVersions", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("reads each package's latest tag from the project's registry", async () => {
    const fetch = vi.fn(async (url: URL) =>
      Response.json({
        version: url.pathname.includes("icons") ? "0.10.0" : "1.0.0",
      })
    )
    vi.stubGlobal("fetch", fetch)
    await expect(
      fetchLatestVersions(["@fabricator-ui/icons", "fabricator-ui"], {
        npm_config_registry: "https://mirror.example/npm/",
      })
    ).resolves.toEqual({
      "@fabricator-ui/icons": "0.10.0",
      "fabricator-ui": "1.0.0",
    })
    expect(fetch.mock.calls.map(([url]) => url.href)).toEqual([
      "https://mirror.example/npm/@fabricator-ui/icons/latest",
      "https://mirror.example/npm/fabricator-ui/latest",
    ])
  })

  it("names the package it couldn't find", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }))
    await expect(
      fetchLatestVersions(["@fabricator-ui/nope"], {})
    ).rejects.toThrow("@fabricator-ui/nope")
  })
})
