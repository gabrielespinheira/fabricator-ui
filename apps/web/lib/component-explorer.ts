// The component navigation and tabs shared by the docs and the demo apps.

import type {
  NavGroup,
  NavItem,
} from "@/registry/fabricator/shared/lib/app-shell-model"

import { COMPONENT_GROUPS, type ComponentGroup } from "./component-groups"
import { RELEASE_BADGE_LABELS, type ReleaseBadge } from "./release-badges"

/** Shared starting point for docs, desktop and the native explorer. */
export const EXPLORER_DEFAULTS = {
  switcher: "none",
  account: "none",
  reorder: false,
  breadcrumb: false,
  actions: false,
  tabs: "main",
  panel: true,
  status: true,
  bottomNav: true,
} as const

export type ExplorerComponent = {
  slug: string
  title: string
  group: ComponentGroup
  /** New or updated in a recent release (lib/release-badges.ts). */
  release?: ReleaseBadge
}

const APP_SHELL = "App Shell"
const APP_SHELL_COMPANIONS = [
  "sidebar",
  "app-nav",
  "tab-strip",
  "workspace-switcher",
  "user-menu",
]
const EXPLORER_SECTIONS = [
  "Basics",
  APP_SHELL,
  ...COMPONENT_GROUPS.slice(1),
] as const
type ExplorerSection = (typeof EXPLORER_SECTIONS)[number]

export function getExplorerSectionLabel<TGroup extends string>(
  slug: string,
  group: TGroup
) {
  return slug === "app-shell" || APP_SHELL_COMPANIONS.includes(slug)
    ? APP_SHELL
    : group
}

export function getExplorerComponentSections(components: ExplorerComponent[]) {
  const bySlug = new Map(
    components.map((component) => [component.slug, component])
  )
  return EXPLORER_SECTIONS.flatMap((label) => {
    const overview = label === APP_SHELL ? bySlug.get("app-shell") : undefined
    const entries =
      label === APP_SHELL
        ? APP_SHELL_COMPANIONS.flatMap((slug) => {
            const component = bySlug.get(slug)
            return component ? [component] : []
          })
        : components
            .filter(
              ({ slug, group }) =>
                getExplorerSectionLabel(slug, group) === label
            )
            .sort((a, b) => a.title.localeCompare(b.title))
    return overview || entries.length ? [{ label, overview, entries }] : []
  })
}

export function filterExplorerComponents(
  components: ExplorerComponent[],
  query: string
) {
  const term = query.trim().toLowerCase()
  return components
    .filter(({ slug, title, group }) =>
      [slug, title, getExplorerSectionLabel(slug, group)].some((value) =>
        value.toLowerCase().includes(term)
      )
    )
    .sort((a, b) => a.title.localeCompare(b.title))
}

export const COMPONENT_PATH = "/components/"

/** Tutorial examples are compositions, rather than installable registry items. */
export function getExplorerInstallNames(
  slug: string,
  isNative: boolean
): string[] {
  if (slug === "data-table") return ["table", "button", "checkbox", "input"]
  if (slug === "typography") return isNative ? ["text"] : []
  return [slug]
}

/** The tab a navigation link opens: a component, the overview, or none. */
export function getExplorerTabId(href: string | undefined) {
  if (href === "/") return "overview"
  if (href === "/icons") return "icons"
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
  groups: Partial<Record<ExplorerSection, TIcon>>
}

// Preserve saved navigation preferences when the visible group labels change.
export const APP_SHELL_NAV_ID = "group-app-shell"
const GROUP_NAV_IDS: Record<ExplorerSection, string> = {
  Basics: "group-basics",
  [APP_SHELL]: APP_SHELL_NAV_ID,
  Forms: "group-forms",
  Overlays: "group-overlays-menus",
  Structure: "group-navigation-layout",
  Content: "group-data-feedback",
  Charts: "group-charts",
  Chat: "group-ai-chat",
  Advanced: "group-advanced",
}

export function getGroupNavId(group: ExplorerSection) {
  return GROUP_NAV_IDS[group]
}

/**
 * An overview row (a phone's first tab) and the app's own pages, then one row
 * per component section in docs order. The App Shell overview links to its
 * demo or docs page, with its companion components underneath.
 */
export function getExplorerNavGroups<TIcon>(
  components: ExplorerComponent[],
  icons: ExplorerIcons<TIcon>,
  {
    reorderable = false,
    pages = [],
    overviewHref = "/",
    componentPath = COMPONENT_PATH,
    referencesByComponent,
  }: {
    reorderable?: boolean
    pages?: NavItem<TIcon>[]
    overviewHref?: string
    componentPath?: string
    referencesByComponent?: ReadonlyMap<string, NavItem<TIcon>[]>
  } = {}
): [NavGroup<TIcon>, NavGroup<TIcon>] {
  const groupRows = getExplorerComponentSections(components).map(
    ({ label, overview, entries }) => {
      const children = entries.map(
        ({ slug, title, release }): NavItem<TIcon> => {
          const references = referencesByComponent?.get(slug)
          return {
            id: slug,
            label: title,
            href: `${componentPath}${slug}`,
            ...(release && { badge: RELEASE_BADGE_LABELS[release] }),
            ...(references?.length && { children: references }),
          }
        }
      )
      if (overview)
        children.push(...(referencesByComponent?.get(overview.slug) ?? []))
      return {
        id: getGroupNavId(label),
        label: overview?.title ?? label,
        icon: icons.groups[label],
        ...(overview && { href: `${componentPath}${overview.slug}` }),
        ...(children.length && { badge: children.length, children }),
      }
    }
  )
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
