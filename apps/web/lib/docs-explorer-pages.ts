import { getChangelogDay, isChangelogEntry } from "./changelog"
import { getChangelogReleases } from "./changelog-releases"
import type { ExplorerPage } from "./docs-explorer"
import { getDocsScope, type DocsScope } from "./docs-scope"
import { getPageReleaseBadge, getReleaseBadges } from "./release-badges"
import { source } from "./source"

/** Every docs page as the sidebar and the overview list it. */
export function getDocsExplorerPages(
  scope: DocsScope = "docs"
): ExplorerPage[] {
  const releaseBadges = getReleaseBadges(getChangelogReleases())
  return source
    .getPages()
    .filter((page) => getDocsScope(page.url) === scope)
    .map((page) => ({
      url: page.url,
      title: page.data.title,
      date: isChangelogEntry(page.slugs)
        ? getChangelogDay(page.slugs)
        : undefined,
      release: getPageReleaseBadge(releaseBadges, page.url),
    }))
}
