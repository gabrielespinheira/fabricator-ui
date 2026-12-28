import { existsSync, readdirSync, readFileSync } from "node:fs"
import { NATIVE_DEFERRED } from "@/examples/native/__index__"
import ts from "@typescript/typescript6"
import { describe, expect, it } from "vitest"
import { z } from "zod"

import { nativeItems } from "@/registry/native/_registry"
import { nativeGuidePaths } from "@/registry/native/items/shared"
import parityExceptions from "@/registry/native/parity-exceptions.json"

import { getExplorerNavGroups } from "./component-explorer"
import { COMPONENT_GROUPS, getComponentGroup } from "./component-groups"
import { getDocsExplorerGroups } from "./docs-explorer"

const examples = new URL("../examples/native/", import.meta.url)
const appShellDocs = new URL("../content/docs/app-shell/", import.meta.url)

describe("cross-platform explorer coverage", () => {
  it.each(["fabricator/shared", "native"])(
    "documents every %s App Shell component export on an App Shell page",
    (tree) => {
      const source = readFileSync(
        new URL(`../registry/${tree}/ui/app-shell.tsx`, import.meta.url),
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
        .filter(
          ({ isTypeOnly, name }) => !isTypeOnly && /^[A-Z]/.test(name.text)
        )
        .map(({ name }) => name.text)
        .filter((name) => name !== "AppShell")

      const pages = [
        new URL("../content/docs/components/app-shell.mdx", import.meta.url),
        ...readdirSync(appShellDocs)
          .filter((file) => file.endsWith(".mdx"))
          .map((file) => new URL(file, appShellDocs)),
      ].map((file) => readFileSync(file, "utf8"))
      expect(
        exports.filter(
          (name) =>
            !pages.some((page) => new RegExp(`\\b${name}\\b`).test(page))
        )
      ).toEqual([])
    }
  )

  it("lists every App Shell page under the component", () => {
    const urls = readdirSync(appShellDocs)
      .filter((file) => file.endsWith(".mdx"))
      .map((file) => `/docs/app-shell/${file.slice(0, -4)}`)
    const appShell = getDocsExplorerGroups([
      { url: "/docs/components/app-shell", title: "App Shell" },
      ...urls.map((url) => ({ url, title: url })),
    ])
      .find((group) => group.id === "components")
      ?.items.find((item) => item.id === "group-app-shell")
    expect(appShell?.children?.map((item) => item.href).sort()).toEqual(
      urls.sort()
    )
  })

  it("lists every component page in the page tree used by the command menu", () => {
    const directory = new URL("../content/docs/components/", import.meta.url)
    const metadata = z
      .object({ pages: z.array(z.string()) })
      .parse(JSON.parse(readFileSync(new URL("meta.json", directory), "utf8")))
    const missing = metadata.pages.includes("...")
      ? []
      : readdirSync(directory)
          .filter((name) => name.endsWith(".mdx"))
          .map((name) => name.replace(/\.mdx$/, ""))
          .filter((name) => !metadata.pages.includes(name))
    expect(missing).toEqual([])
  })
  it("uses the same component groups in the docs and the demos", () => {
    const names = readdirSync(
      new URL("../content/docs/components/", import.meta.url)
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
        url: `/docs/components/${component.slug}`,
        title: component.title,
      }))
    )
    const exampleGroups = getExplorerNavGroups(components, {
      overview: undefined,
      groups: {},
    })
    const groups = docsGroups.find((group) => group.id === "components")?.items
    expect(groups?.map((item) => item.label)).toEqual(COMPONENT_GROUPS)
    expect(
      groups
        ?.flatMap((group) => [
          group,
          ...(group.children ?? []).flatMap((item) => [
            item,
            ...(item.children ?? []),
          ]),
        ])
        .flatMap((item) => (item.href ? [item.href.split("/").at(-1)] : []))
        .sort()
    ).toEqual(names.sort())
    expect(
      groups?.map((group) => ({
        id: group.id,
        pages: group.children?.map((item) => item.id),
      }))
    ).toEqual(
      exampleGroups[1]?.items.map((item) => ({
        id: item.id,
        pages: item.children?.map((child) => child.id),
      }))
    )
    for (const name of names)
      expect(
        name in NATIVE_DEFERRED ||
          existsSync(new URL(`${name}-example.tsx`, examples)),
        name
      ).toBe(true)
  })
  it("has a native example or a recorded deferral for every documented web component", () => {
    const pages = readdirSync(
      new URL("../content/docs/components/", import.meta.url)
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
    const components = nativeItems.filter(
      (item) => item.type === "registry:ui" && !nativeGuidePaths.has(item.name)
    )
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
