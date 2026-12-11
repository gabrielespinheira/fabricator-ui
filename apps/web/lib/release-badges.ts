// Changelog badges stay for the version that ships them and the next one.
// Unreleased changes count as the next version.

import { sortNewestFirst } from "./changelog-order"

const RECENT_VERSION_COUNT = 2
const COMPONENT_PAGE = /^\/docs\/components\/([^/?#]+)(?:\?[^#]*)?$/

export const RELEASE_BADGE_LABELS = { new: "New", updated: "Updated" } as const

export type ReleaseBadge = keyof typeof RELEASE_BADGE_LABELS

export type ChangelogRelease = {
  title: string
  /** The release's ISO time; unreleased changes have none. */
  date?: string
  new: string[]
  updated: string[]
  newIcons?: string[]
}

function getRecentReleases(releases: ChangelogRelease[]) {
  return sortNewestFirst(releases).slice(0, RECENT_VERSION_COUNT)
}

export function getNewIconKeys(releases: ChangelogRelease[]) {
  return [
    ...new Set(
      getRecentReleases(releases).flatMap(({ newIcons }) => newIcons ?? [])
    ),
  ]
}

/** Slug or docs path → its badge. New wins over Updated. */
export function getReleaseBadges(releases: ChangelogRelease[]) {
  const recent = getRecentReleases(releases)
  const badges = new Map<string, ReleaseBadge>()
  for (const entry of recent.flatMap((release) => release.updated)) {
    badges.set(entry, "updated")
  }
  for (const entry of recent.flatMap((release) => release.new)) {
    badges.set(entry, "new")
  }
  return badges
}

/** The release a nav row's badge names, if it names one. */
export function getReleaseBadgeFromLabel(
  badge: number | string | undefined
): ReleaseBadge | undefined {
  if (badge === RELEASE_BADGE_LABELS.new) return "new"
  if (badge === RELEASE_BADGE_LABELS.updated) return "updated"
  return undefined
}

/** A component page takes its slug's badge on every platform. */
export function getPageReleaseBadge(
  badges: Map<string, ReleaseBadge>,
  url: string
) {
  return badges.get(COMPONENT_PAGE.exec(url)?.[1] ?? url)
}
