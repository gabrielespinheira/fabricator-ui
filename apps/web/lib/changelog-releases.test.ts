import fs from "fs"
import path from "path"
import { describe, expect, it } from "vitest"

import { getChangelogReleases } from "./changelog-releases"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "..")

const DOCS_DIRECTORY = path.join(WEB, "content/docs")

function hasDocsPage(entry: string) {
  if (entry === "/composite/docs" || entry.startsWith("/composite/docs/")) {
    const file = entry.slice("/composite/docs/".length) || "index"
    return fs.existsSync(path.join(DOCS_DIRECTORY, "composite", file + ".mdx"))
  }
  if (entry.startsWith("/docs/")) {
    const file = entry.slice("/docs/".length)
    // `(root)` is a route group: its pages sit at /docs/<name>.
    return [`${file}.mdx`, `${file}/index.mdx`, `(root)/${file}.mdx`].some(
      (candidate) => fs.existsSync(path.join(DOCS_DIRECTORY, candidate))
    )
  }
  return fs.existsSync(path.join(DOCS_DIRECTORY, "components", `${entry}.mdx`))
}

describe("changelog releases", () => {
  const releases = getChangelogReleases(path.join(DOCS_DIRECTORY, "changelog"))

  it("reads unreleased changes and dated releases", () => {
    // unreleased.mdx exists only while changes wait for the next release.
    expect(
      releases.filter((release) => !release.date).length
    ).toBeLessThanOrEqual(1)
    expect(
      releases.find((release) => release.title === "Version 0.8.0")
    ).toMatchObject({
      date: "2026-11-13T00:00:00.000Z",
      new: expect.arrayContaining(["data-table"]),
    })
  })

  it("lists only components and docs pages that exist", () => {
    const missing = releases.flatMap((release) =>
      [...release.new, ...release.updated]
        .filter((entry) => !hasDocsPage(entry))
        .map((entry) => `${release.title}: ${entry}`)
    )
    expect(missing).toEqual([])
  })
})
