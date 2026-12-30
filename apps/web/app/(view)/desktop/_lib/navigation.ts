import { isNewTab } from "@/lib/component-explorer"
import {
  openTab,
  type OpenTabOptions,
  type TabStripState,
} from "@/registry/fabricator/shared/lib/app-shell-model"

const PAGE_TABS = ["icons", "agents", "blocks"]

/** A block's tab: its component's slug is another tab, so this one says so. */
const BLOCK_TAB_PREFIX = "block:"

export function getBlockTabId(name: string) {
  return `${BLOCK_TAB_PREFIX}${name}`
}

/** The block a tab runs, if it runs one. */
export function getTabBlock(id: string | null) {
  return id?.startsWith(BLOCK_TAB_PREFIX)
    ? id.slice(BLOCK_TAB_PREFIX.length)
    : null
}

export function getDesktopTabId(pathname: string) {
  if (pathname === "/desktop") return "overview"
  const page = /^\/desktop\/([^/]+)$/.exec(pathname)?.[1]
  if (page && PAGE_TABS.includes(page)) return page
  const block = /^\/desktop\/blocks\/([^/]+)$/.exec(pathname)?.[1]
  if (block) return getBlockTabId(block)
  const component = /^\/desktop\/components\/([^/]+)$/.exec(pathname)
  if (component) return component[1] ?? null
  const blank = /^\/desktop\/new\/(new-\d+)$/.exec(pathname)
  return blank?.[1] ?? null
}

export function getDesktopHref(id: string | null, search = "") {
  const pathname = getDesktopPath(id)
  return search ? `${pathname}?${search}` : pathname
}

function getDesktopPath(id: string | null) {
  if (!id || id === "overview") return "/desktop"
  if (PAGE_TABS.includes(id)) return `/desktop/${id}`
  if (isNewTab(id)) return `/desktop/new/${id}`
  const block = getTabBlock(id)
  return block ? `/desktop/blocks/${block}` : `/desktop/components/${id}`
}

export function createDesktopTabs(id: string): TabStripState {
  return openDesktopTab(
    {
      tabs: ["button"],
      pinned: [],
      recent: ["button"],
      preview: null,
      closed: [],
    },
    id
  )
}

export function openDesktopTab(
  state: TabStripState,
  id: string,
  options?: OpenTabOptions
) {
  return id === "overview" ? state : openTab(state, id, options)
}

export function getDesktopLink(href: string, search: string) {
  const component = /^\/docs\/components\/([^?#/]+)(#[^?]*)?$/.exec(href)
  if (!component?.[1]) return href
  return `${getDesktopHref(component[1], search)}${component[2] ?? ""}`
}
