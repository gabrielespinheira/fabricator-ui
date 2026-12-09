// The docs pages the website's sidebar nests under a component: App Shell's
// parts and the Advanced references. The demo nests the same rows, and each
// opens a screen that points to its component's demo and its page online.
import { NATIVE_REFERENCES } from "@/examples/native/__index__"

import { RELEASE_BADGE_LABELS } from "@/lib/release-badges"
import type { NavItem } from "@/registry/fabricator/shared/lib/app-shell-model"

import { COMPONENTS_HREF, SITE_URL } from "./component-model"

const REFERENCE_PATH = new RegExp(
  `^${COMPONENTS_HREF}/([a-z0-9-]+)/([a-z0-9-]+)$`
)

function getReferencePath(component: string, slug: string) {
  return `${COMPONENTS_HREF}/${component}/${slug}`
}

/** Component slug → its reference rows, for the sidebar. */
export function getExplorerReferences<TIcon>() {
  return new Map(
    Object.entries(NATIVE_REFERENCES).map(([component, references]) => [
      component,
      references.map(
        ({ slug, title, release }): NavItem<TIcon> => ({
          id: getReferencePath(component, slug),
          label: title,
          href: getReferencePath(component, slug),
          ...(release && { badge: RELEASE_BADGE_LABELS[release] }),
        })
      ),
    ])
  )
}

/** The reference a path opens, with the component it belongs to, or null. */
export function getReference(pathname: string) {
  const match = REFERENCE_PATH.exec(pathname)
  if (!match) return null
  const [, component = "", slug] = match
  const reference = NATIVE_REFERENCES[component]?.find(
    (entry) => entry.slug === slug
  )
  return reference ? { component, ...reference } : null
}

export function getReferenceUrl(url: string) {
  return `${SITE_URL}${url}`
}
