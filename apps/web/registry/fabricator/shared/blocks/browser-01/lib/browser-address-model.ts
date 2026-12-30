// What people type, and how an address reads back.

export type Destination =
  { kind: "address"; address: string } | { kind: "search"; query: string }

const HOST = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i
const LOCAL = /^(?:localhost|127\.0\.0\.1)(?::\d+)?(?:[/?#]|$)/i

/**
 * Where typed text goes: an address when it reads as one, a search when it
 * doesn't. Only pages open. A `javascript:` or `file:` address is searched
 * for, never run.
 */
export function readDestination(text: string): Destination | null {
  const typed = text.trim()
  if (!typed) return null
  if (!/\s/.test(typed)) {
    if (/^https?:\/\/[^/]/i.test(typed)) {
      return { kind: "address", address: typed }
    }
    if (LOCAL.test(typed)) {
      return { kind: "address", address: `http://${typed}` }
    }
    if (HOST.test(typed)) {
      return { kind: "address", address: `https://${typed}` }
    }
  }
  return { kind: "search", query: typed }
}

const SEARCH = "search:"

/** A search is a page like any other: it has an address, so Back finds it. */
export const getSearchAddress = (query: string) =>
  `${SEARCH}${encodeURIComponent(query)}`

export function getSearchQuery(address: string) {
  return address.startsWith(SEARCH)
    ? decodeURIComponent(address.slice(SEARCH.length))
    : null
}

/** The sample's own pages have no host. This is the one they're on. */
const SAMPLE_SITE = "https://fabricator.sharphaw.com"

function readUrl(address: string) {
  try {
    return new URL(address, SAMPLE_SITE)
  } catch {
    return null
  }
}

/** The site an address is on, as the address field shows it. */
export function getHost(address: string) {
  return readUrl(address)?.host.replace(/^www\./, "") || address
}

/** The whole address, for copying or editing. A search reads as its words. */
export function getFullAddress(address: string) {
  return getSearchQuery(address) ?? readUrl(address)?.href ?? address
}

/** The file an address leads to, when it leads to one. */
export function getFileName(address: string) {
  const name = readUrl(address)?.pathname.split("/").at(-1) ?? ""
  return /\.(?:csv|docx?|gif|jpe?g|mov|mp3|mp4|pdf|png|svg|wav|webm|webp|xlsx?|zip)$/i.test(
    name
  )
    ? decodeURIComponent(name)
    : null
}

/** What a page is called until it says so itself. */
export function getTitle(address: string) {
  return getSearchQuery(address) ?? getFileName(address) ?? getHost(address)
}
