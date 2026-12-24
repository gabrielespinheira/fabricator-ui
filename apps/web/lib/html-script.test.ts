import { describe, expect, it } from "vitest"

import htmlPackage from "../../../packages/html/package.json"
import { GET as getModule } from "../app/html.js/route"
import { GET as getStandalone } from "../app/html.standalone.js/route"

describe("the kit's short script URLs", () => {
  it.each([
    ["/html.js", getModule, "fabricator.js"],
    ["/html.standalone.js", getStandalone, "fabricator.standalone.js"],
  ])("%s redirects to the documented version", (_, get, file) => {
    const response = get()

    expect(response.status).toBe(307)
    expect(response.headers.get("location")).toBe(
      `https://cdn.jsdelivr.net/npm/@fabricator-ui/html@${htmlPackage.version}/dist/${file}`
    )
  })

  // A module script on another origin follows the redirect with CORS.
  it.each([getModule, getStandalone])(
    "lets any origin follow the redirect",
    (get) => {
      expect(get().headers.get("access-control-allow-origin")).toBe("*")
    }
  )
})
