import fs from "fs"
import path from "path"
import { describe, expect, it } from "vitest"

import { COMPONENT_GROUPS, getComponentGroup } from "./component-groups"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "..")

const DOCS_DIRECTORY = path.join(WEB, "content/docs")
const LLMS = fs.readFileSync(path.join(WEB, "public/llms.txt"), "utf8")
const DOCS_LINK =
  /https:\/\/fabricator\.sharphaw\.com\/(composite\/)?docs(\/[^)\s]*)?\.md/g

const linked = new Set(
  [...LLMS.matchAll(DOCS_LINK)].map(([, prefix, page]) =>
    ((prefix ? "composite" : "") + (page ?? "")).replace(/^\//, "")
  )
)

function hasDocsPage(page: string) {
  return [
    `${page}.mdx`,
    `${page}/index.mdx`,
    `(root)/${page || "index"}.mdx`,
  ].some((candidate) => fs.existsSync(path.join(DOCS_DIRECTORY, candidate)))
}

function readPages(folder: string) {
  const meta = JSON.parse(
    fs.readFileSync(path.join(DOCS_DIRECTORY, folder, "meta.json"), "utf8")
  ) as { pages: string[] }
  // `form` stays in the tree for upstream's redirect, with no page of its own.
  return meta.pages
    .map((page) => `${folder}/${page}`)
    .filter((page) => hasDocsPage(page))
}

function readFolder(folder: string) {
  return fs
    .readdirSync(path.join(DOCS_DIRECTORY, folder), { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => `${folder}/${file.replace(/\.mdx$/, "")}`)
}

// public/llms.txt is written by hand; these keep it in step with the docs.
describe("llms.txt", () => {
  it("lists each component under its explorer group", () => {
    const sections =
      LLMS.split("## Components\n")[1]
        ?.split("\n## ")[0]
        ?.split("\n### ")
        .slice(1) ?? []
    expect(sections.map((section) => section.split("\n")[0])).toEqual(
      COMPONENT_GROUPS
    )
    const listed = []
    for (const section of sections) {
      for (const [, slug] of section.matchAll(
        /^ *- \[.+?\]\(https:\/\/fabricator\.sharphaw\.com\/docs\/(?:components|foundations)\/([\w-]+)\.md\)/gm
      )) {
        if (!slug) continue
        expect(getComponentGroup(slug), slug).toBe(section.split("\n")[0])
        listed.push(slug)
      }
    }
    expect(listed.sort()).toEqual(
      [
        ...readFolder("components").map((path) =>
          path.slice("components/".length)
        ),
      ].sort()
    )
  })

  it("links only to docs pages that exist", () => {
    expect(LLMS).not.toContain("/docs/composite")
    expect([...linked].filter((page) => !hasDocsPage(page))).toEqual([])
  })

  it("lists every component, foundation and installation guide", () => {
    const pages = [
      ...readFolder("components"),
      ...readFolder("composite").map((page) => page.replace(/\/index$/, "")),
      ...readPages("foundations"),
      ...readPages("installation"),
      ...readFolder("advanced"),
      ...readFolder("app-shell"),
    ]
    expect(pages.filter((page) => !linked.has(page))).toEqual([])
  })
})
