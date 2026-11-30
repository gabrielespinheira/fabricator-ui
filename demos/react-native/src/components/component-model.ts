import {
  NATIVE_DEFERRED,
  NATIVE_EXAMPLES,
  NATIVE_TITLES,
} from "@/examples/native/__index__"

import {
  getExplorerInstallNames,
  type ExplorerComponent,
} from "@/lib/component-explorer"
import { COMPONENT_GROUPS, getComponentGroup } from "@/lib/component-groups"

export const COMPONENTS_HREF = "/components"

/** The demo a path opens, or null for a page without a component. */
export function getDemoName(pathname: string) {
  return pathname.startsWith(`${COMPONENTS_HREF}/`)
    ? pathname.slice(COMPONENTS_HREF.length + 1)
    : null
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

/** The demos as the explorer lists them: titled, in the website's groups. */
export function getExplorerComponents(names: string[]): ExplorerComponent[] {
  return names.map((slug) => ({
    slug,
    title: getComponentTitle(slug),
    group: getComponentGroup(slug),
  }))
}

export function getComponentSections(components: ExplorerComponent[]) {
  return COMPONENT_GROUPS.flatMap((title) => {
    const data = components
      .filter((component) => component.group === title)
      .sort((first, second) => first.title.localeCompare(second.title))
    return data.length > 0 ? [{ title, data }] : []
  })
}

const SITE_URL = "https://fabricator.sharphaw.com"

/** What adds a component to a React Native project. */
export function getComponentInstallCommand(slug: string) {
  return `npx fabricator-ui@latest add ${getExplorerInstallNames(slug, true).join(" ")}`
}

export function getComponentDocsUrl(slug: string) {
  if (getDeferral(slug)) return `${SITE_URL}/docs/components/base/${slug}`
  const component =
    slug === "data-table" ? "table" : slug === "typography" ? "text" : slug
  return `${SITE_URL}/docs/components/native/${component}`
}

const DEEP_LINK =
  /^fabricator-ui:\/\/((?:components|blocks)(?:\/[a-z0-9-]+)?|icons)\/?(?:\?.*)?$/

/** The path a `fabricator-ui://components/<name>` link opens, if it is one. */
export function getPathFromUrl(url: string | null | undefined) {
  const match = url ? DEEP_LINK.exec(url) : null
  if (!match) return null
  return match[1].split("/")[0] === "blocks" ? "/" : `/${match[1]}`
}
