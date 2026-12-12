import { readdirSync } from "node:fs"
import path from "node:path"
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match"
import { describe, expect, it } from "vitest"

import { getComponentDocsRedirects } from "./component-docs-redirects.mjs"

const redirects = getComponentDocsRedirects()

function listPages(folder: string) {
  return readdirSync(path.join(process.cwd(), folder))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => file.replace(/\.mdx$/, ""))
}

const pages = new Set(listPages("content/docs/components"))
const reactNativeHalves = listPages("content/native-docs")

// Where Next sends a URL: the first redirect whose source matches, using
// the matcher and options Next builds redirects with.
function redirect(url: string) {
  for (const rule of redirects) {
    const params = getPathMatch(rule.source, {
      strict: true,
      removeUnnamedParams: true,
    })(url)
    if (!params) continue
    const destination = rule.destination.replace(
      /:([a-z]+)/g,
      (_, name: string) => String(params[name])
    )
    return { destination, permanent: rule.permanent }
  }
  return null
}

function isPage(url: string) {
  const pathname = url.replace(/[?#].*$/, "")
  if (pathname === "/docs" || pathname === "/docs.md") return true
  const name = /^\/docs\/components\/([^/]+?)(?:\.md)?$/.exec(pathname)?.[1]
  return name !== undefined && pages.has(name)
}

describe("component docs redirects", () => {
  it.each(["base", "radix", "aria"])(
    "sends every /docs/components/%s/<name> to its page in one 308",
    (prefix) => {
      for (const name of pages) {
        for (const suffix of ["", ".md"]) {
          const target = redirect(`/docs/components/${prefix}/${name}${suffix}`)
          expect(target?.permanent, name).toBe(true)
          expect(isPage(target?.destination ?? ""), name).toBe(true)
          expect(redirect(target?.destination ?? ""), name).toBeNull()
        }
      }
    }
  )

  it("sends every React Native page to its page, with the platform", () => {
    for (const name of reactNativeHalves) {
      expect(redirect(`/docs/components/native/${name}`)).toEqual({
        destination: `/docs/components/${name}?platform=react-native`,
        permanent: true,
      })
      expect(redirect(`/docs/components/native/${name}.md`)).toEqual({
        destination: `/docs/components/${name}.md`,
        permanent: true,
      })
    }
  })

  it("serves the one page itself", () => {
    for (const name of pages) {
      expect(redirect(`/docs/components/${name}`), name).toBeNull()
      expect(redirect(`/docs/components/${name}.md`), name).toBeNull()
    }
  })

  it.each([
    ["/docs/components/form", "/docs/components/field"],
    ["/docs/components/base/form", "/docs/components/field"],
    ["/docs/forms/react-hook-form", "/docs/components/field"],
    ["/docs/components/radix/search", "/docs/components/input#search"],
    [
      "/docs/components/native/search",
      "/docs/components/input?platform=react-native",
    ],
    ["/docs/components/aria/menubar", "/docs/components/dropdown-menu"],
    ["/docs/components/date-input", "/docs/components/date-picker"],
    [
      "/docs/components/base/month-input",
      "/docs/components/date-picker#month-and-year",
    ],
    ["/docs/components/base/native-select", "/docs/components/select"],
    ["/docs/components/base/chart", "/docs"],
    ["/docs/components/base/sonner", "/docs/components/toast"],
    ["/docs/components/radix/sonner.md", "/docs/components/toast.md"],
    ["/docs/components/base/direction", "/docs"],
  ])("sends the alias %s to %s in one hop", (from, to) => {
    const target = redirect(from)
    expect(target?.destination).toBe(to)
    expect(isPage(to)).toBe(true)
    expect(redirect(to.replace(/[?#].*$/, ""))).toBeNull()
  })

  it.each([
    ["sonner", "/docs/components/toast"],
    ["direction", "/docs"],
    ["time-wheel", "/docs/components/time-input"],
    ["fabricator-root", "/docs/installation/react-native"],
    ["text", "/docs/foundations/typography"],
    ["typography", "/docs/foundations/typography"],
  ])("moves %s and its Markdown to the owning guide", (name, destination) => {
    expect(pages.has(name)).toBe(false)
    for (const suffix of ["", ".md"]) {
      expect(redirect(`/docs/components/${name}${suffix}`)).toEqual({
        destination: destination + suffix,
        permanent: true,
      })
    }
    expect(redirect(`/docs/components/native/${name}`)?.destination).toBe(
      destination.startsWith("/docs/components/")
        ? destination + "?platform=react-native"
        : destination
    )
  })
})
