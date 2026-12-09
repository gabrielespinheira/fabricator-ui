import { describe, expect, it } from "vitest"

import { getHtmlBaseUrl, isItemName, renderStarterPage } from "./html"

describe("getHtmlBaseUrl", () => {
  it("serves the CLI's own version from the npm CDN", () => {
    expect(getHtmlBaseUrl("0.11.0", {})).toBe(
      "https://cdn.jsdelivr.net/npm/@fabricator-ui/html@0.11.0/dist"
    )
  })

  it("takes a local build from FABRICATOR_HTML_URL", () => {
    expect(
      getHtmlBaseUrl("0.11.0", {
        FABRICATOR_HTML_URL: "http://localhost:4720/packages/html/dist/",
      })
    ).toBe("http://localhost:4720/packages/html/dist")
  })

  it("refuses a value that isn't a URL", () => {
    expect(() =>
      getHtmlBaseUrl("0.11.0", { FABRICATOR_HTML_URL: "dist" })
    ).toThrow(/FABRICATOR_HTML_URL/)
  })
})

describe("renderStarterPage", () => {
  it("loads the runtime and starts from the sample screen", () => {
    const page = renderStarterPage({
      scriptUrl: "https://cdn/x/fabricator.js",
      title: "Home <draft>",
    })
    expect(page).toContain(
      '<script type="module" src="https://cdn/x/fabricator.js"></script>'
    )
    expect(page).toContain("<title>Home &lt;draft&gt;</title>")
    expect(page).toContain('<fab-dialog id="create">')
    expect(page).toContain("Fabricator UI didn't load")
  })

  it("starts from a block when asked", () => {
    const page = renderStarterPage({
      scriptUrl: "s.js",
      title: "Login",
      block: "login-01",
    })
    expect(page).toContain('<fab-block name="login-01"></fab-block>')
    expect(page).not.toContain("fab-sidebar")
  })
})

describe("isItemName", () => {
  it("accepts registry names and refuses markup", () => {
    expect(isItemName("login-01")).toBe(true)
    expect(isItemName('x"><script>')).toBe(false)
  })
})
