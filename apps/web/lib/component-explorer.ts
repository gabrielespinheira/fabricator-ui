// The component navigation and tabs shared by the docs and the demo apps.

import type {
  NavGroup,
  NavItem,
} from "@/registry/fabricator/shared/lib/app-shell-model"

import {
  COMPONENT_GROUPS,
  type ComponentGroup,
  getComponentHierarchy,
  orderAppShellPages,
  orderComponentPages,
} from "./component-groups"
import { RELEASE_BADGE_LABELS, type ReleaseBadge } from "./release-badges"

/** Shared starting point for docs, desktop and the native explorer. */
export const EXPLORER_DEFAULTS = {
  switcher: "none",
  account: "none",
  tabs: "main",
} as const

/** What the explorers add around their shell: a details panel and a status bar. */
export const EXPLORER_PARTS = { panel: true, status: true } as const

export type ExplorerComponent = {
  slug: string
  title: string
  group: ComponentGroup
  href?: string
  /** New or updated in a recent release (lib/release-badges.ts). */
  release?: ReleaseBadge
}

function getSortedSections(components: ExplorerComponent[]) {
  return COMPONENT_GROUPS.map((label) => ({
    label,
    entries: components
      .filter((component) => component.group === label)
      .sort((a, b) => a.title.localeCompare(b.title)),
  })).filter((section) => section.entries.length > 0)
}

export function getExplorerComponentSections(components: ExplorerComponent[]) {
  return getSortedSections(components).map(({ label, entries }) => ({
    label,
    entries: orderComponentPages(entries, (item) => item.slug),
  }))
}

export function filterExplorerComponents(
  components: ExplorerComponent[],
  query: string
) {
  const term = query.trim().toLowerCase()
  return components
    .filter(({ slug, title, group }) =>
      [slug, title, group].some((value) => value.toLowerCase().includes(term))
    )
    .sort((a, b) => a.title.localeCompare(b.title))
}

export const COMPONENT_PATH = "/components/"

/** The items the explorer's install command adds for a component. */
export function getExplorerInstallNames(slug: string): string[] {
  return [slug]
}

/** The tab a navigation link opens: a component, the overview, or none. */
export function getExplorerTabId(href: string | undefined) {
  if (href === "/") return "overview"
  if (href === "/icons") return "icons"
  if (href === "/agents") return "agents"
  if (href === "/blocks") return "blocks"
  if (href?.startsWith(COMPONENT_PATH)) return href.slice(COMPONENT_PATH.length)
  return null
}

const NEW_TAB_PREFIX = "new-"

/**
 * The first free id for a blank tab. Pass the closed tabs too: they keep their
 * ids, so reopening one never collides.
 */
export function getNewTabId(taken: string[]) {
  let index = 1
  while (taken.includes(`${NEW_TAB_PREFIX}${index}`)) index += 1
  return `${NEW_TAB_PREFIX}${index}`
}

export function isNewTab(id: string | null) {
  return id?.startsWith(NEW_TAB_PREFIX) ?? false
}

type ExplorerIcons<TIcon> = {
  overview: TIcon
  groups: Partial<Record<ComponentGroup, TIcon>>
}

// Preserve saved navigation preferences when the visible group labels change.
const GROUP_NAV_IDS: Record<ComponentGroup, string> = {
  Basics: "group-basics",
  "App Shell": "group-app-shell",
  Layout: "group-navigation-layout",
  Forms: "group-forms",
  Charts: "group-charts",
  AI: "group-ai-chat",
  Advanced: "group-advanced",
}

export function getGroupNavId(group: ComponentGroup) {
  return GROUP_NAV_IDS[group]
}

/**
 * An overview row (a phone's first tab) and the app's own pages, then one row
 * per component section in docs order.
 */
export function getExplorerNavGroups<TIcon>(
  components: ExplorerComponent[],
  icons: ExplorerIcons<TIcon>,
  {
    reorderable = false,
    pages = [],
    overviewHref = "/",
    referencesByComponent,
  }: {
    reorderable?: boolean
    pages?: NavItem<TIcon>[]
    overviewHref?: string
    referencesByComponent?: ReadonlyMap<string, NavItem<TIcon>[]>
  } = {}
): [NavGroup<TIcon>, NavGroup<TIcon>] {
  const groupRows = getSortedSections(components).map(({ label, entries }) => {
    const rows = entries.map(
      ({ slug, title, release, href }): NavItem<TIcon> => {
        const references = referencesByComponent?.get(slug)
        return {
          id: slug,
          label: title,
          href: href ?? `${COMPONENT_PATH}${slug}`,
          ...(release && { badge: RELEASE_BADGE_LABELS[release] }),
          ...(references?.length && { children: references }),
        }
      }
    )
    const { overview, peers, childrenOf } = getComponentHierarchy(
      rows,
      (row) => row.id
    )
    const children = peers.map((row) => {
      const nested = childrenOf(row)
      return nested.length
        ? { ...row, children: [...nested, ...(row.children ?? [])] }
        : row
    })
    // The shell's own pages (its panel, its header) sit among the components
    // that fill it.
    const nested = overview?.children?.length
      ? orderAppShellPages(
          [...children, ...overview.children],
          (row) => row.id.split("/").at(-1) ?? ""
        )
      : children
    return {
      id: getGroupNavId(label),
      label,
      icon: icons.groups[label],
      badge: entries.length,
      ...(overview && { href: overview.href }),
      ...(nested.length && { children: nested }),
    }
  })
  return [
    {
      id: "explorer",
      items: [
        {
          id: "overview",
          label: "Overview",
          href: overviewHref,
          icon: icons.overview,
          mobile: "tab",
        },
        ...pages,
      ],
    },
    { id: "components", label: "Components", reorderable, items: groupRows },
  ]
}
