import type { NavItem } from "@/registry/fabricator/shared/lib/app-shell-model"

import { sortNewestFirst } from "./changelog-order"
import { getGroupNavId } from "./component-explorer"
import { COMPONENT_GROUPS, type ComponentGroup } from "./component-groups"
import { type ExplorerPage, getDocsExplorerGroups } from "./docs-explorer"

const CHANGELOG_PREFIX = "/docs/changelog/"

const GROUP_SUMMARIES: Record<ComponentGroup, string> = {
  Basics: "Buttons, badges, tabs, tables and text.",
  "App Shell": "App navigation, sidebars, tab strips and workspace switching.",
  Layout: "Cards, navigation, dialogs and notifications.",
  Forms: "Inputs, labels, field groups, pickers and uploads.",
  Charts: "Compare values and track change with charts and meters.",
  AI: "Messages, model selection, tool calls and agent workflows.",
  Advanced: "Data tables, editors, calendars, device frames and media players.",
}

const GROUPS_BY_ID = new Map<string, ComponentGroup>(
  COMPONENT_GROUPS.map((group) => [getGroupNavId(group), group])
)

export class MissingGroupSummaryError extends Error {
  constructor(id: string) {
    super(`The docs overview has no summary for the "${id}" group.`)
    this.name = "MissingGroupSummaryError"
  }
}

export type DocsOverviewGroup = {
  id: string
  /** Picks the tile's preview. */
  group: ComponentGroup
  label: string
  href: string
  description: string
  count: string
}

/** The docs overview's tiles, one per component group of the sidebar. */
export function getDocsOverviewGroups(items: NavItem[]): DocsOverviewGroup[] {
  return items.flatMap((item) => {
    const href = item.href ?? item.children?.[0]?.href
    if (!href) return []
    const group = GROUPS_BY_ID.get(item.id)
    if (!group) throw new MissingGroupSummaryError(item.id)
    // The same number as the sidebar's badge: the pages listed under the group.
    const total = typeof item.badge === "number" ? item.badge : 0
    return [
      {
        id: item.id,
        group,
        label: item.label,
        href,
        description: GROUP_SUMMARIES[group],
        count: `${total} component${total === 1 ? "" : "s"}`,
      },
    ]
  })
}

/** The newest shipped release; unreleased changes have no date. */
export function getLatestRelease(pages: ExplorerPage[]) {
  const [latest] = sortNewestFirst(
    pages.filter((page) => page.url.startsWith(CHANGELOG_PREFIX) && page.date)
  )
  return latest && { url: latest.url, title: latest.title }
}

/** Count component rows, excluding nested API references. */
export function countComponentPages(items: NavItem[]) {
  return items.reduce(
    (count, item) => count + (typeof item.badge === "number" ? item.badge : 0),
    0
  )
}

/** Everything the top of /docs shows, from the same pages as the sidebar. */
export function getDocsOverview(pages: ExplorerPage[]) {
  const componentItems =
    getDocsExplorerGroups(pages).find((group) => group.id === "components")
      ?.items ?? []
  return {
    groups: getDocsOverviewGroups(componentItems),
    pageCount: countComponentPages(componentItems),
    latestRelease: getLatestRelease(pages),
  }
}
