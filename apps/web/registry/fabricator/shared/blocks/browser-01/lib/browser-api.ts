import {
  getFullAddress,
  getHost,
  getTitle,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-address-model"
import {
  createSampleState,
  SAMPLE_PAGES,
  type SamplePage,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-data"
import type {
  BrowserPage,
  BrowserState,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"

// The one file to replace. It answers like a server would, from the sample in
// lib/browser-data, and keeps changes until the page closes. Point these
// functions at yours, and the loading and failed states follow.

const wait = (delay: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, delay))

let stored: BrowserState | null = null

/** The person's spaces and tabs, as they were left. */
export async function loadBrowser(): Promise<BrowserState> {
  await wait(350)
  return stored ?? createSampleState()
}

export async function saveBrowser(state: BrowserState): Promise<void> {
  await wait(150)
  stored = state
}

/** What's known about an address before it loads: its name and picture. */
export function readPage(address: string): BrowserPage {
  const known = SAMPLE_PAGES.find(
    (page) =>
      page.address === address ||
      getFullAddress(page.address) === getFullAddress(address)
  )
  return known
    ? { address, title: known.title, icon: known.icon }
    : { address, title: getTitle(address) }
}

/** Searching for "offline" fails the first time, to show what that's like. */
const failing = new Set(["offline"])

/** Pages for typed words. Here it's your search engine that answers. */
export async function searchPages(query: string): Promise<SamplePage[]> {
  await wait(400)
  if (failing.delete(query)) throw new Error("The search didn't load.")
  const words = query.toLocaleLowerCase().split(/\s+/)
  return SAMPLE_PAGES.filter(({ title, description }) => {
    const text = `${title} ${description}`.toLocaleLowerCase()
    return words.some((word) => text.includes(word))
  })
}

/**
 * Whether a page may be shown inside another one. Most sites refuse, and a web
 * page can't tell that they did, so this lists the ones that don't. A desktop
 * or a phone app shows any page: answer `true` there.
 */
export const canShowInside = (address: string) =>
  ["fabricator.sharphaw.com", "example.com"].includes(getHost(address))
