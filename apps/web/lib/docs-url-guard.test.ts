import { execFileSync } from "node:child_process"
import { describe, expect, it } from "vitest"

// A component's docs page is /docs/components/<name>: no base and no platform
// in the path (lib/component-page.ts). Only the redirect table names the old
// URLs, so it can answer them.
const PREFIXED_URL = "/docs/components/(base|radix|aria|native|ui-sdk)/"
const ALLOWED = [
  "apps/web/lib/component-docs-redirects.mjs",
  "apps/web/lib/component-docs-redirects.test.ts",
  "apps/web/lib/docs-url-guard.test.ts",
  // Plans and changelogs record the URLs they replaced.
  "docs/plans/",
  "apps/web/content/docs/changelog/",
]

describe("docs URLs", () => {
  it("never put a base or a platform between /docs/components and the name", () => {
    const files = execFileSync(
      "git",
      ["grep", "--full-name", "-l", "-E", PREFIXED_URL, "--", ":/"],
      { cwd: process.cwd(), encoding: "utf8" }
    )
      .split("\n")
      .filter(Boolean)
      .filter((file) => !ALLOWED.some((allowed) => file.includes(allowed)))
    expect(files).toEqual([])
  })
})
