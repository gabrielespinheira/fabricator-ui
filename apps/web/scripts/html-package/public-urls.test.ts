import { describe, expect, it } from "vitest"

import { resolvePublicUrls } from "./public-urls"

describe("resolvePublicUrls", () => {
  const site = "https://fabricator.sharphaw.com"

  it("points the website's public files at the website, in attributes and JSON", () => {
    const html = `<img src="/media/a.webp"><fab-player tracks='[{"src":"/media/a.vtt"}]'></fab-player>`
    expect(resolvePublicUrls(html, site, ["media"])).toBe(
      `<img src="https://fabricator.sharphaw.com/media/a.webp"><fab-player tracks='[{"src":"https://fabricator.sharphaw.com/media/a.vtt"}]'></fab-player>`
    )
  })

  it("leaves other root paths alone", () => {
    const html = `<a href="/docs/button">Docs</a>`
    expect(resolvePublicUrls(html, site, ["media"])).toBe(html)
  })
})
