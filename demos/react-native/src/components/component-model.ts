import {
  NATIVE_DEFERRED,
  NATIVE_EXAMPLES,
  NATIVE_RELEASES,
  NATIVE_TITLES,
} from "@/examples/native/__index__"

import {
  getExplorerComponentSections,
  getExplorerInstallNames,
  type ExplorerComponent,
} from "@/lib/component-explorer"
import { getComponentGroup } from "@/lib/component-groups"

export const COMPONENTS_HREF = "/components"

const DEMO_PATH = new RegExp(`^${COMPONENTS_HREF}/([a-z0-9-]+)$`)

/** The demo a path opens, or null for a page without one, a reference among them. */
export function getDemoName(pathname: string) {
  return DEMO_PATH.exec(pathname)?.[1] ?? null
}

/**
 * The title its docs page writes (`slide-to-confirm` → `Slide to Confirm`),
 * from the generated catalog. A name outside it, from a stray link, is spelled
 * out from its words.
 */
export function getComponentTitle(name: string) {
  const title = NATIVE_TITLES[name]
  if (title) return title
  return name
    .split("-")
    .map((word) =>
      word === "otp" ? "OTP" : word.charAt(0).toUpperCase() + word.slice(1)
    )
    .join(" ")
}

/** Every demo the catalog lists: the examples, then what isn't ported yet. */
export function getExplorerDemoNames() {
  return [...Object.keys(NATIVE_EXAMPLES), ...Object.keys(NATIVE_DEFERRED)]
}

/** Why a web component isn't on React Native yet, or null once it is. */
export function getDeferral(name: string) {
  return NATIVE_DEFERRED[name] ?? null
}

/** New or Updated, as the docs sidebar badges it, or undefined. */
export function getComponentRelease(name: string) {
  return NATIVE_RELEASES[name]
}

/** The demos as the explorer lists them: titled, in the website's groups. */
export function getExplorerComponents(names: string[]): ExplorerComponent[] {
  return names.map((slug) => {
    const release = getComponentRelease(slug)
    return {
      slug,
      title: getComponentTitle(slug),
      group: getComponentGroup(slug),
      ...(release && { release }),
    }
  })
}

export function getComponentSections(components: ExplorerComponent[]) {
  return getExplorerComponentSections(components).map(
    ({ label, overview, entries }) => ({
      title: label,
      data: overview ? [overview, ...entries] : entries,
    })
  )
}

export const SITE_URL = "https://fabricator.sharphaw.com"

/** What adds a component to a React Native project. */
export function getComponentInstallCommand(slug: string) {
  return `npx fabricator-ui@latest add ${getExplorerInstallNames(slug, true).join(" ")}`
}

export function getComponentDocsUrl(slug: string) {
  // A component not on React Native yet opens its page on React.
  if (getDeferral(slug)) return `${SITE_URL}/docs/components/${slug}`
  const component =
    slug === "data-table" ? "table" : slug === "typography" ? "text" : slug
  return `${SITE_URL}/docs/components/${component}?platform=react-native`
}

// A component's link can name one of its reference pages after it.
const DEEP_LINK =
  /^fabricator-ui:\/\/((?:components|blocks)(?:\/[a-z0-9-]+){0,2}|icons)\/?(?:\?.*)?$/

/** The path a `fabricator-ui://components/<name>` link opens, if it is one. */
export function getPathFromUrl(url: string | null | undefined) {
  const match = url ? DEEP_LINK.exec(url) : null
  if (!match) return null
  return match[1].split("/")[0] === "blocks" ? "/" : `/${match[1]}`
}
