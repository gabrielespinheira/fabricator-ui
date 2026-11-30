import { existsSync, readdirSync, readFileSync } from "node:fs"
import { NATIVE_DEFERRED } from "@/examples/native/__index__"
import ts from "typescript"
import { describe, expect, it } from "vitest"
import { z } from "zod"

import { nativeItems } from "@/registry/native/_registry"
import parityExceptions from "@/registry/native/parity-exceptions.json"

import { getExplorerNavGroups } from "./component-explorer"
import { COMPONENT_GROUPS, getComponentGroup } from "./component-groups"
import { getDocsExplorerGroups } from "./docs-explorer"

const examples = new URL("../examples/native/", import.meta.url)
const appShellDocs = new URL("../content/docs/app-shell/", import.meta.url)

describe("cross-platform explorer coverage", () => {
  it("lists a reference for every App Shell component export", () => {
    const source = readFileSync(
      new URL("../registry/fabricator/base/ui/app-shell.tsx", import.meta.url),
      "utf8"
    )
    const shell = ts.createSourceFile(
      "app-shell.tsx",
      source,
      ts.ScriptTarget.Latest
    )
    const exports = shell.statements
      .filter(ts.isExportDeclaration)
      .flatMap(({ exportClause }) =>
        exportClause && ts.isNamedExports(exportClause)
          ? exportClause.elements
          : []
      )
      .filter(({ isTypeOnly, name }) => !isTypeOnly && /^[A-Z]/.test(name.text))
      .map(({ name }) => name.text)
      .filter((name) => name !== "AppShell")

    const pages = readdirSync(appShellDocs)
      .filter((file) => file.endsWith(".mdx"))
      .map((file) => ({
        url: `/docs/app-shell/${file.slice(0, -4)}`,
        title:
          /^title: (.+)$/m.exec(
            readFileSync(new URL(file, appShellDocs), "utf8")
          )?.[1] ?? "",
      }))
    const appShell = getDocsExplorerGroups(
      [
        { url: "/docs/components/base/app-shell", title: "App Shell" },
        ...pages,
      ],
      "base"
    )
      .find((group) => group.id === "components")
      ?.items.find((item) => item.id === "group-app-shell")
    expect(appShell?.children?.map((item) => item.label).sort()).toEqual(
      exports.sort()
    )
    expect(appShell?.children?.map((item) => item.href).sort()).toEqual(
      pages.map((page) => page.url).sort()
    )
  })

  it.each(["base", "radix", "aria", "native"])(
    "lists every %s component in the page tree used by the command menu",
    (base) => {
      const directory = new URL(
        `../content/docs/components/${base}/`,
        import.meta.url
      )
      const metadata = z
        .object({ pages: z.array(z.string()) })
        .parse(
          JSON.parse(readFileSync(new URL("meta.json", directory), "utf8"))
        )
      const missing = readdirSync(directory)
        .filter((name) => name.endsWith(".mdx"))
        .map((name) => name.replace(/\.mdx$/, ""))
        .filter((name) => !metadata.pages.includes(name))
      expect(missing).toEqual([])
    }
  )
  it.each(["base", "radix", "aria", "native"])(
    "keeps the %s component taxonomy and gives App Shell its own docs group",
    (base) => {
      const names = readdirSync(
        new URL(`../content/docs/components/${base}/`, import.meta.url)
      )
        .filter((name) => name.endsWith(".mdx"))
        .map((name) => name.replace(".mdx", ""))
      const components = names.map((slug) => ({
        slug,
        title: slug,
        group: getComponentGroup(slug),
      }))
      const docsGroups = getDocsExplorerGroups(
        components.map((component) => ({
          url: `/docs/components/${base}/${component.slug}`,
          title: component.title,
        })),
        base
      )
      const exampleGroups = getExplorerNavGroups(components, {
        overview: undefined,
        groups: {},
      })
      const groups = docsGroups.find(
        (group) => group.id === "components"
      )?.items
      const appShell = groups?.find((item) => item.id === "group-app-shell")
      expect(appShell?.href).toBe(`/docs/components/${base}/app-shell`)
      expect(appShell?.children?.map((item) => item.href)).toEqual(
        [
          "sidebar",
          "app-nav",
          "tab-strip",
          "workspace-switcher",
          "user-menu",
        ].map((name) => `/docs/components/${base}/${name}`)
      )
      const shellPages = new Set([
        appShell?.href,
        ...(appShell?.children?.map((item) => item.href) ?? []),
      ])
      const standardGroups = groups?.filter((item) => item !== appShell)
      expect(standardGroups?.map((item) => item.label)).toEqual(
        COMPONENT_GROUPS
      )
      expect(
        standardGroups?.map((group) => ({
          id: group.id,
          pages: group.children?.map((item) => item.href),
        }))
      ).toEqual(
        exampleGroups[1]?.items.map((item) => ({
          id: item.id,
          pages: item.children
            ?.map((child) => `/docs/components/${base}/${child.id}`)
            .filter((url) => !shellPages.has(url)),
        }))
      )
      for (const name of names)
        expect(
          name in NATIVE_DEFERRED ||
            existsSync(new URL(`${name}-example.tsx`, examples)),
          name
        ).toBe(true)
    }
  )
  it("has a native example or a recorded deferral for every documented web component", () => {
    const pages = readdirSync(
      new URL("../content/docs/components/base/", import.meta.url)
    )
      .filter((name) => name.endsWith(".mdx"))
      .map((name) => name.replace(/\.mdx$/, ""))
    const deferred = new Set(Object.keys(NATIVE_DEFERRED))
    expect(
      pages.filter(
        (page) =>
          !deferred.has(page) &&
          !existsSync(new URL(`${page}-example.tsx`, examples))
      )
    ).toEqual([])
  })
  it("drops a component's deferral once its native port lands", () => {
    const ported = new Set(nativeItems.map((item) => item.name))
    expect(
      parityExceptions
        .filter(
          (exception) =>
            exception.kind === "component" && ported.has(exception.item)
        )
        .map((exception) => exception.item)
    ).toEqual([])
  })
  it("makes every published native component browsable in a known group", () => {
    const components = nativeItems.filter((item) => item.type === "registry:ui")
    expect(
      components
        .filter(
          (item) => !existsSync(new URL(`${item.name}-example.tsx`, examples))
        )
        .map((item) => item.name)
    ).toEqual([])
    for (const item of components)
      expect(() => getComponentGroup(item.name)).not.toThrow()
  })
})
