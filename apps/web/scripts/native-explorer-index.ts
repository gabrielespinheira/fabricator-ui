// The React Native demo's catalog, generated into examples/native/__index__.ts:
// every example (Metro can't resolve dynamic paths, so each is a static
// require), the web components not on React Native yet with the reason from
// parity-exceptions.json, every demo's title as its docs page writes it, the
// changelog's New and Updated badges (the app can't read the changelog), and
// the reference pages the docs sidebar nests under a component.
// The demo's list and groups come only from here, so a new or changed
// component reaches it with the native build.

import { promises as fs } from "node:fs"
import path from "node:path"
import fm from "front-matter"
import { z } from "zod"

import { getChangelogReleases } from "@/lib/changelog-releases"
import {
  ADVANCED_REFERENCE_PATH,
  APP_SHELL_REFERENCE_PATH,
  getComponentReferences,
} from "@/lib/docs-explorer"
import {
  type ChangelogRelease,
  getPageReleaseBadge,
  getReleaseBadges,
  type ReleaseBadge,
} from "@/lib/release-badges"
import { nativeGuidePaths } from "@/registry/native/items/shared"

export type NativeExplorerExample = { name: string; exportName: string }

export type NativeExplorerDeferral = {
  item: string
  reason: string
  date: string
}

export type NativeExplorerEntry = {
  name: string
  title: string
  exportName?: string
  deferred?: { reason: string; date: string }
  release?: ReleaseBadge
}

export type ReferencePage = { url: string; title: string; description: string }

export type NativeExplorerReference = ReferencePage & {
  /** The page's last path segment: `main` for AppShellMain. */
  slug: string
  release?: ReleaseBadge
}

export type NativeExplorerInputs = {
  examples: NativeExplorerExample[]
  deferrals: NativeExplorerDeferral[]
  /** The website's component pages: a deferral elsewhere (a block) isn't one. */
  documented: ReadonlySet<string>
  titles: ReadonlyMap<string, string>
  releases: ChangelogRelease[]
  /** App Shell's parts and the Advanced references, from their docs pages. */
  referencePages: ReferencePage[]
}

export class UntitledDemoError extends Error {
  constructor(name: string) {
    super(
      `The native demo "${name}" has no docs page to take its title from. Add content/docs/components/${name}.mdx.`
    )
    this.name = "UntitledDemoError"
  }
}

export function getNativeExplorerEntries({
  examples,
  deferrals,
  documented,
  titles,
  releases,
}: Omit<NativeExplorerInputs, "referencePages">): NativeExplorerEntry[] {
  const badges = getReleaseBadges(releases)
  const getTitle = (name: string) => {
    const title = titles.get(name)
    if (!title) throw new UntitledDemoError(name)
    return title
  }
  const withExample = new Set(examples.map((example) => example.name))
  const entries: NativeExplorerEntry[] = [
    ...examples.map(({ name, exportName }) => ({
      name,
      title: getTitle(name),
      exportName,
    })),
    ...deferrals
      .filter(({ item }) => documented.has(item) && !withExample.has(item))
      .map(({ item, reason, date }) => ({
        name: item,
        title: getTitle(item),
        deferred: { reason, date },
      })),
  ]
  return entries
    .map((entry) => {
      const release = badges.get(entry.name)
      return release ? { ...entry, release } : entry
    })
    .sort((first, second) => first.name.localeCompare(second.name))
}

/** Component slug → its reference pages, as the docs sidebar nests them. */
export function getNativeExplorerReferences(
  pages: ReferencePage[],
  demos: ReadonlySet<string>,
  releases: ChangelogRelease[]
): Record<string, NativeExplorerReference[]> {
  const badges = getReleaseBadges(releases)
  return Object.fromEntries(
    [...getComponentReferences(pages)]
      .filter(
        ([component, references]) => demos.has(component) && references.length
      )
      .map(([component, references]) => [
        component,
        references.map((page) => {
          const release = getPageReleaseBadge(badges, page.url)
          return {
            slug: page.url.slice(page.url.lastIndexOf("/") + 1),
            ...page,
            ...(release && { release }),
          }
        }),
      ])
  )
}

const quote = (value: string) => JSON.stringify(value)

export function renderNativeExplorerIndex(
  entries: NativeExplorerEntry[],
  newIcons: string[],
  references: Record<string, NativeExplorerReference[]>
) {
  const examples = entries.flatMap(({ name, exportName }) =>
    exportName
      ? [
          `  ${quote(name)}: () => require("@/examples/native/${name}-example").${exportName},`,
        ]
      : []
  )
  const deferred = entries.flatMap(({ name, deferred }) =>
    deferred
      ? [
          `  ${quote(name)}: { date: ${quote(deferred.date)}, reason: ${quote(deferred.reason)} },`,
        ]
      : []
  )
  const titles = entries.map(
    ({ name, title }) => `  ${quote(name)}: ${quote(title)},`
  )
  const releases = entries.flatMap(({ name, release }) =>
    release ? [`  ${quote(name)}: ${quote(release)},`] : []
  )
  return [
    "// Generated by scripts/build-native-registry.mts. Do not edit.",
    'import type * as React from "react"',
    "",
    "export const NATIVE_EXAMPLES: Record<string, () => React.ComponentType> = {",
    ...examples,
    "}",
    "",
    "/** Web components not on React Native yet, from parity-exceptions.json. */",
    "export const NATIVE_DEFERRED: Record<string, { date: string; reason: string }> = {",
    ...deferred,
    "}",
    "",
    "/** Every demo's title, as its docs page writes it. */",
    "export const NATIVE_TITLES: Record<string, string> = {",
    ...titles,
    "}",
    "",
    "/** Demos new or updated in a recent release: the docs sidebar's badges. */",
    'export const NATIVE_RELEASES: Record<string, "new" | "updated"> = {',
    ...releases,
    "}",
    "",
    "/** Icons new in a recent release, as `ui:`, `brands:` or `files:` keys. */",
    "export const NATIVE_NEW_ICONS: string[] = [",
    ...newIcons.map((key) => `  ${quote(key)},`),
    "]",
    "",
    "/** The docs pages the sidebar nests under a component: App Shell's parts, Advanced references. */",
    'export const NATIVE_REFERENCES: Record<string, { slug: string; title: string; description: string; url: string; release?: "new" | "updated" }[]> = {',
    ...Object.entries(references).flatMap(([component, pages]) => [
      `  ${quote(component)}: [`,
      ...pages.map(
        ({ slug, title, description, url, release }) =>
          `    { slug: ${quote(slug)}, title: ${quote(title)}, description: ${quote(description)}, url: ${quote(url)}${release ? `, release: ${quote(release)}` : ""} },`
      ),
      "  ],",
    ]),
    "}",
    "",
  ].join("\n")
}

const exceptionsSchema = z.array(
  z.object({
    item: z.string(),
    kind: z.string(),
    name: z.string(),
    reason: z.string(),
    date: z.string(),
  })
)

async function readPages(directory: string) {
  const files = await fs.readdir(directory)
  return Promise.all(
    files
      .filter((file) => file.endsWith(".mdx"))
      .map(async (file) => {
        const source = await fs.readFile(path.join(directory, file), "utf8")
        return {
          name: file.replace(/\.mdx$/, ""),
          title: /^title: (.+)$/m.exec(source)?.[1],
        }
      })
  )
}

const frontmatterSchema = z.object({
  title: z.string(),
  description: z.string(),
})

async function readReferencePages(docs: string): Promise<ReferencePage[]> {
  const appShell = path.join(docs, "app-shell")
  const advanced = path.join(docs, "advanced")
  const files = [
    ...(await fs.readdir(appShell)).map((file) => ({
      file: path.join(appShell, file),
      url: `${APP_SHELL_REFERENCE_PATH}${file}`,
    })),
    ...(
      await fs.readdir(advanced, { recursive: true, withFileTypes: true })
    ).map((entry) => {
      const file = path.join(entry.parentPath, entry.name)
      return {
        file,
        url: `${ADVANCED_REFERENCE_PATH}${path.relative(advanced, file)}`,
      }
    }),
  ]
    .filter(({ url }) => url.endsWith(".mdx"))
    // A recursive listing comes back in no fixed order.
    .sort((first, second) => first.url.localeCompare(second.url))
  return Promise.all(
    files.map(async ({ file, url }) => ({
      url: url.replace(/\.mdx$/, ""),
      ...frontmatterSchema.parse(
        fm(await fs.readFile(file, "utf8")).attributes
      ),
    }))
  )
}

/**
 * Demos of items documented on a foundation's page rather than a component
 * page, with the title the explorer shows.
 */
const FOUNDATION_DEMO_TITLES: [string, string][] = [
  ["blueprint", "Blueprint"],
  ["scroll-area", "Scroll"],
]

/** Reads what the catalog is built from, under apps/web. */
export async function collectNativeExplorerInputs(
  root: string
): Promise<NativeExplorerInputs> {
  const examplesDir = path.join(root, "examples/native")
  const files = (await fs.readdir(examplesDir))
    .filter((file) => file.endsWith("-example.tsx"))
    .sort()
  const examples = await Promise.all(
    files.map(async (file) => {
      const source = await fs.readFile(path.join(examplesDir, file), "utf8")
      const match = /function (\w+Example)\(/.exec(source)
      if (!match) throw new Error(`${file} has no *Example component.`)
      return { name: file.replace(/-example\.tsx$/, ""), exportName: match[1] }
    })
  )
  const exceptions = exceptionsSchema.parse(
    JSON.parse(
      await fs.readFile(
        path.join(root, "registry/native/parity-exceptions.json"),
        "utf8"
      )
    )
  )
  const pages = await readPages(path.join(root, "content/docs/components"))
  const titles = new Map<string, string>(FOUNDATION_DEMO_TITLES)
  for (const page of pages) {
    if (page.title) titles.set(page.name, page.title)
  }
  return {
    examples: examples.filter(({ name }) => !nativeGuidePaths.has(name)),
    deferrals: exceptions
      .filter((exception) => exception.kind === "component")
      .map(({ item, reason, date }) => ({ item, reason, date })),
    documented: new Set(pages.map((page) => page.name)),
    titles,
    releases: getChangelogReleases(path.join(root, "content/docs/changelog")),
    referencePages: await readReferencePages(path.join(root, "content/docs")),
  }
}
