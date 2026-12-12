import type {
  NavGroup,
  NavItem,
} from "@/registry/fabricator/shared/lib/app-shell-model"

import { formatChangelogDate, sortNewestFirst } from "./changelog-order"
import { getExplorerNavGroups } from "./component-explorer"
import { getComponentGroup } from "./component-groups"
import { compositeRoot, compositeSections } from "./composite"
import { getDocsScope, type DocsScope } from "./docs-scope"
import { RELEASE_BADGE_LABELS, type ReleaseBadge } from "./release-badges"

/**
 * `date` is a changelog entry's day, `yyyy-MM-dd`. `release` marks a page new
 * or updated in a recent release (lib/release-badges.ts).
 */
export type ExplorerPage = {
  url: string
  title: string
  date?: string
  release?: ReleaseBadge
}

const CHANGELOG_URL = "/docs/changelog"
const COMPONENT_PATH = "/docs/components/"
export const APP_SHELL_REFERENCE_PATH = "/docs/app-shell/"
export const ADVANCED_REFERENCE_PATH = "/docs/advanced/"
const APP_SHELL_REFERENCES = [
  "main",
  "header",
  "breadcrumb",
  "header-actions",
  "content",
  "page-title",
  "panel",
  "panel-trigger",
  "panel-header",
  "panel-title",
  "panel-tabs",
  "panel-close",
  "panel-content",
  "panel-view",
  "bottom-nav",
  "bottom-nav-item",
  "status-bar",
  "titlebar",
  "icon-slot",
]

// A section lists its pages in prefix order. A page under one of its
// `parents` (a framework guide) nests under that page.
const GUIDE_SECTIONS: {
  label: string
  prefixes: string[]
  parents?: string[]
}[] = [
  {
    label: "Get started",
    prefixes: [
      "/docs/installation",
      "/docs/dark-mode",
      "/docs/components-json",
      "/docs/package-imports",
      "/docs/monorepo",
    ],
    parents: ["/docs/installation", "/docs/dark-mode"],
  },
  { label: "Foundations", prefixes: ["/docs/foundations/"] },
  { label: "Icons", prefixes: ["/docs/icons"] },
  {
    label: "Tooling",
    prefixes: [
      "/docs/cli",
      "/docs/registry",
      "/docs/mcp",
      "/docs/agent",
      "/docs/skill",
      "/docs/html",
      "/docs/utils/",
    ],
  },
  { label: "Changelog", prefixes: [CHANGELOG_URL] },
]

/**
 * The reference pages each component's sidebar row nests: App Shell's parts in
 * the order a shell is built, and Advanced references by title. The React
 * Native demo's sidebar lists the same.
 */
export function getComponentReferences<Page extends ExplorerPage>(
  pages: Page[]
): Map<string, Page[]> {
  const references = new Map<string, Page[]>()
  for (const page of pages) {
    if (!page.url.startsWith(ADVANCED_REFERENCE_PATH)) continue
    const slug = page.url.slice(ADVANCED_REFERENCE_PATH.length).split("/")[0]
    references.set(slug, [...(references.get(slug) ?? []), page])
  }
  for (const list of references.values()) {
    list.sort((a, b) => a.title.localeCompare(b.title))
  }
  const byUrl = new Map(pages.map((page) => [page.url, page]))
  references.set(
    "app-shell",
    APP_SHELL_REFERENCES.flatMap((slug) => {
      const page = byUrl.get(APP_SHELL_REFERENCE_PATH + slug)
      return page ? [page] : []
    })
  )
  return references
}

/** The docs sidebar and pagination share the same section and page order. */
export function getDocsExplorerGroups(
  pages: ExplorerPage[],
  scope: DocsScope = "docs"
): NavGroup<undefined>[] {
  const section = pages.filter((page) => getDocsScope(page.url) === scope)
  const byUrl = new Map(section.map((page) => [page.url, page]))
  const groups =
    scope === "composite"
      ? getCompositeGroups(byUrl)
      : getLibraryGroups(section)
  return groups.map((group) => ({
    ...group,
    items: addReleaseBadges(group.items, byUrl),
  }))
}

function getCompositeGroups(
  byUrl: Map<string, ExplorerPage>
): NavGroup<undefined>[] {
  if (!byUrl.has(compositeRoot)) return []
  return [
    {
      id: "explorer",
      items: [{ id: compositeRoot, label: "Overview", href: compositeRoot }],
    },
    {
      id: "composite",
      label: "Reference",
      items: compositeSections.flatMap(({ id, label, items }) => {
        const path = compositeRoot + "/" + id
        const href = byUrl.get(path)?.url
        const children = items.flatMap((slug) => {
          const page = byUrl.get(path + "/" + slug)
          return page ? [getPageItem(page)] : []
        })
        if (!href && !children.length) return []
        return [
          {
            id: "composite-" + id,
            label,
            href,
            children,
            badge: String(children.length),
          },
        ]
      }),
    },
  ]
}

function getLibraryGroups(pages: ExplorerPage[]): NavGroup<undefined>[] {
  const componentPath = COMPONENT_PATH
  const components = pages.filter((page) => page.url.startsWith(componentPath))
  const referencesByComponent = new Map(
    [...getComponentReferences(pages)].map(([slug, references]) => [
      slug,
      references.map(getPageItem),
    ])
  )
  const [overview, componentSection] = getExplorerNavGroups(
    components.map((page) => {
      const slug = page.url.slice(componentPath.length)
      return { slug, title: page.title, group: getComponentGroup(slug) }
    }),
    { overview: undefined, groups: {} },
    { overviewHref: "/docs", componentPath, referencesByComponent }
  )
  const guidePages = pages.filter(
    (page) =>
      page.url !== "/docs" &&
      page.url !== "/docs/components" &&
      page.url !== "/docs/new" &&
      page.url !== "/docs/rtl" &&
      !page.url.startsWith(APP_SHELL_REFERENCE_PATH) &&
      !page.url.startsWith(ADVANCED_REFERENCE_PATH) &&
      !page.url.startsWith("/docs/components/")
  )
  const otherPages = guidePages.filter(
    (page) =>
      !GUIDE_SECTIONS.some((section) =>
        section.prefixes.some((prefix) => page.url.startsWith(prefix))
      )
  )
  return [
    overview,
    componentSection,
    {
      id: "guides",
      label: "Documentation",
      items: GUIDE_SECTIONS.flatMap((section) => {
        const getPrefixIndex = (page: ExplorerPage) =>
          section.prefixes.findIndex((prefix) => page.url.startsWith(prefix))
        const sectionPages = guidePages
          .filter((page) => getPrefixIndex(page) !== -1)
          .sort((a, b) => getPrefixIndex(a) - getPrefixIndex(b))
        const children =
          section.label === "Changelog"
            ? getChangelogItems(sectionPages)
            : getNestedPageItems(sectionPages, section.parents ?? [])
        return children.length
          ? [{ id: section.label, label: section.label, children }]
          : []
      }).concat(
        otherPages.length
          ? [
              {
                id: "more-guides",
                label: "More guides",
                children: otherPages.map(getPageItem),
              },
            ]
          : []
      ),
    },
  ]
}

// A page new or updated in a recent release says so, unless its row already
// counts its children.
function addReleaseBadges(
  items: NavItem<undefined>[],
  byUrl: Map<string, ExplorerPage>
): NavItem<undefined>[] {
  return items.map((item) => {
    const release = item.href ? byUrl.get(item.href)?.release : undefined
    return {
      ...item,
      ...(item.children && {
        children: addReleaseBadges(item.children, byUrl),
      }),
      ...(release &&
        item.badge === undefined && { badge: RELEASE_BADGE_LABELS[release] }),
    }
  })
}

function getPageItem(page: ExplorerPage): NavItem<undefined> {
  return { id: page.url, label: page.title, href: page.url }
}

// Subpages follow their parent page, sorted by title like Advanced references.
function getNestedPageItems(
  pages: ExplorerPage[],
  parents: string[]
): NavItem<undefined>[] {
  const presentParents = parents.filter((url) =>
    pages.some((page) => page.url === url)
  )
  const getParent = (page: ExplorerPage) =>
    presentParents.find((url) => page.url.startsWith(`${url}/`))
  return pages
    .filter((page) => !getParent(page))
    .map((page) => {
      const children = pages
        .filter((child) => getParent(child) === page.url)
        .map(getPageItem)
        .sort((a, b) => a.label.localeCompare(b.label))
      return children.length
        ? { ...getPageItem(page), children }
        : getPageItem(page)
    })
}

// The overview, unreleased changes, then releases newest first with their
// release day as the badge.
function getChangelogItems(pages: ExplorerPage[]): NavItem<undefined>[] {
  const overview = pages.filter((page) => page.url === CHANGELOG_URL)
  const entries = sortNewestFirst(
    pages.filter((page) => page.url !== CHANGELOG_URL)
  )
  return [
    ...overview.map((page) => ({
      id: page.url,
      label: "All releases",
      href: page.url,
    })),
    ...entries.map((page) => ({
      id: page.url,
      label: page.title,
      href: page.url,
      badge: page.date ? formatChangelogDate(page.date, "short") : undefined,
    })),
  ]
}

function getLinkedDocsPages(items: NavItem<undefined>[]): ExplorerPage[] {
  return items.flatMap((item) => [
    ...(item.href ? [{ url: item.href, title: item.label }] : []),
    ...getLinkedDocsPages(item.children ?? []),
  ])
}

export function getDocsNeighbours(pages: ExplorerPage[], url: string) {
  const orderedPages = getDocsExplorerGroups(pages, getDocsScope(url)).flatMap(
    (group) => getLinkedDocsPages(group.items)
  )
  const index = orderedPages.findIndex((page) => page.url === url)
  if (index === -1) return { previous: undefined, next: undefined }
  return { previous: orderedPages[index - 1], next: orderedPages[index + 1] }
}
