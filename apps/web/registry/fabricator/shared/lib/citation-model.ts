// What Citation decides without drawing anything: where a reply's markers
// are, how a run of them folds, and how a source names itself.

type CitationSource = {
  id: string
  title: string
  /** The page's address. Leave out for a file. */
  url?: string
  /** A line from the source, shown in its preview. */
  snippet?: string
  /**
   * An icon to show. Without one a letter tile stands in, so no request
   * leaves the app unless it asks for one.
   */
  faviconUrl?: string
  /** For a file: the page cited. */
  page?: number
}

type CitationSegment =
  | { kind: "text"; text: string }
  | { kind: "cite"; indexes: number[] }

// `[^1]` (Markdown footnotes), `【1】` (what several models write) and `[1]`.
const MARKER = /\[\^(\d+)\]|【(\d+)】|\[(\d+)\]/g
// What may sit between markers that read as one group.
const GROUP_GAP = /^[\s,]*$/

/** Splits text at its citation markers; markers in a row form one group. */
function splitCitations(text: string) {
  const segments: CitationSegment[] = []
  let textStart = 0
  let groupEnd = -1
  for (const match of text.matchAll(MARKER)) {
    const index = Number(match[1] ?? match[2] ?? match[3])
    const start = match.index
    const last = segments.at(-1)
    if (last?.kind === "cite" && GROUP_GAP.test(text.slice(groupEnd, start))) {
      last.indexes.push(index)
    } else {
      if (start > textStart) {
        segments.push({ kind: "text", text: text.slice(textStart, start) })
      }
      segments.push({ kind: "cite", indexes: [index] })
    }
    groupEnd = start + match[0].length
    textStart = groupEnd
  }
  if (textStart < text.length) {
    segments.push({ kind: "text", text: text.slice(textStart) })
  }
  return segments
}

/** Three or more marks in a row fold into the first and "+N". */
function getCitationGroup(indexes: readonly number[]) {
  if (indexes.length < 3) return { shown: [...indexes], hidden: [] }
  return { shown: indexes.slice(0, 1), hidden: indexes.slice(1) }
}

/** A page's host without "www.", or a file's page. */
function getSourceSite(source: CitationSource) {
  if (source.url === undefined) {
    return source.page === undefined ? undefined : `p. ${source.page}`
  }
  if (!URL.canParse(source.url)) return undefined
  return new URL(source.url).hostname.replace(/^www\./, "")
}

/** The letter on a source's tile: its site's, or a file's name's. */
function getSourceInitial(source: CitationSource) {
  const name = source.url === undefined ? source.title : getSourceSite(source)
  return (name ?? source.title).charAt(0).toUpperCase()
}

export {
  getCitationGroup,
  getSourceInitial,
  getSourceSite,
  splitCitations,
  type CitationSegment,
  type CitationSource,
}
