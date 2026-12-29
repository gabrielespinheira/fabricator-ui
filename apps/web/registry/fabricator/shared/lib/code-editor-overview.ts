// The marks along the scrollbar: where in the file the changes, the matches,
// the app's marks and the problems are. One drawing the page's own colours
// fill, made again a moment after what it shows changes.

import { forEachDiagnostic } from "@codemirror/lint"
import { getSearchQuery, searchPanelOpen } from "@codemirror/search"
import type { EditorState } from "@codemirror/state"
import type { EditorView } from "@codemirror/view"

import { marks } from "./code-editor-decorations"
import { changeSource } from "./code-editor-keymap"

type OverviewTone =
  "neutral" | "info" | "success" | "warning" | "destructive" | "match"

type OverviewMark = {
  /** Offsets into the text. */
  from: number
  to: number
  tone: OverviewTone
  /** Changes keep to the first half, everything else to the second. */
  isChange: boolean
}

const CHANGE_TONES = {
  added: "success",
  changed: "info",
  removed: "destructive",
} as const

const SEVERITY_TONES: Record<string, OverviewTone> = {
  error: "destructive",
  warning: "warning",
  info: "info",
  hint: "neutral",
}

/** Past this a file has too many matches for their places to say anything. */
const MATCH_LIMIT = 1000

function getOverviewMarks(state: EditorState): OverviewMark[] {
  const { doc } = state
  const found: OverviewMark[] = []
  for (const { getLines } of state.facet(changeSource)) {
    for (const { line, change } of getLines(state)) {
      const { from } = doc.line(line)
      found.push({
        from,
        to: from,
        tone: CHANGE_TONES[change],
        isChange: true,
      })
    }
  }
  for (const { from, to, tone, isInOverview } of state.field(marks)) {
    if (isInOverview) found.push({ from, to, tone, isChange: false })
  }
  const query = getSearchQuery(state)
  if (searchPanelOpen(state) && query.valid && query.search) {
    const matches: OverviewMark[] = []
    const cursor = query.getCursor(state)
    for (let next = cursor.next(); !next.done; next = cursor.next()) {
      const { from, to } = next.value
      if (to > from) {
        matches.push({ from, to, tone: "match", isChange: false })
      }
      if (matches.length > MATCH_LIMIT) break
    }
    if (matches.length <= MATCH_LIMIT) found.push(...matches)
  }
  forEachDiagnostic(state, ({ severity }, from, to) => {
    const tone = SEVERITY_TONES[severity] ?? "neutral"
    found.push({ from, to, tone, isChange: false })
  })
  return found
}

/** Units across: the drawing stretches to the width its class gives it. */
const WIDTH = 6
/** The least a mark takes, in pixels as laid out. */
const MINIMUM = 2

type Span = { top: number; bottom: number }

/** One path for a tone: spans that touch are one, so a whole file is one box. */
function drawSpans(spans: Span[], left: number) {
  let path = ""
  let open: Span | null = null
  const close = () => {
    if (!open) return
    const { top, bottom } = open
    path += `M${left} ${top}h${WIDTH / 2}V${bottom}h${-WIDTH / 2}z`
  }
  for (const span of spans.sort((a, b) => a.top - b.top)) {
    if (open && span.top <= open.bottom + 1) {
      open.bottom = Math.max(open.bottom, span.bottom)
    } else {
      close()
      open = { ...span }
    }
  }
  close()
  return path
}

/** How long the text rests before its marks are placed again. */
const PAUSE = 100
const SVG = "http://www.w3.org/2000/svg"

type CodeOverview = { refresh: () => void; destroy: () => void }

function createOverview({
  view,
  scroller,
  parent,
  className,
}: {
  view: EditorView
  scroller: HTMLElement
  parent: HTMLElement
  className: string
}): CodeOverview {
  const { ownerDocument } = parent
  const svg = ownerDocument.createElementNS(SVG, "svg")
  svg.setAttribute("class", className)
  svg.setAttribute("aria-hidden", "true")
  svg.setAttribute("preserveAspectRatio", "none")
  svg.dataset.slot = "code-editor-overview"
  parent.append(svg)

  const read = () => {
    const { clientHeight, scrollHeight } = scroller
    // All of it is on screen, with its marks.
    if (scrollHeight <= clientHeight + 1) return null
    const scale = clientHeight / scrollHeight / view.scaleY
    const paths = new Map<OverviewTone, { changes: Span[]; rest: Span[] }>()
    for (const { from, to, tone, isChange } of getOverviewMarks(view.state)) {
      const first = view.lineBlockAt(from)
      const last = to <= first.to ? first : view.lineBlockAt(to)
      const top = Math.round((first.top + view.documentPadding.top) * scale)
      const bottom = Math.max(
        top + MINIMUM,
        Math.round((last.bottom + view.documentPadding.top) * scale)
      )
      const spans = paths.get(tone) ?? { changes: [], rest: [] }
      paths.set(tone, spans)
      spans[isChange ? "changes" : "rest"].push({ top, bottom })
    }
    return {
      height: clientHeight,
      paths: Array.from(paths, ([tone, { changes, rest }]) => ({
        tone,
        path: drawSpans(changes, 0) + drawSpans(rest, WIDTH / 2),
      })),
    }
  }
  const write = (found: ReturnType<typeof read>) => {
    svg.setAttribute("viewBox", `0 0 ${WIDTH} ${found?.height ?? 1}`)
    svg.replaceChildren(
      ...(found?.paths ?? []).map(({ tone, path }) => {
        const element = ownerDocument.createElementNS(SVG, "path")
        element.dataset.tone = tone
        element.setAttribute("d", path)
        return element
      })
    )
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  const refresh = () => {
    if (timer) return
    timer = setTimeout(() => {
      timer = undefined
      view.requestMeasure({ key: svg, read, write })
    }, PAUSE)
  }
  const observer = new ResizeObserver(refresh)
  observer.observe(scroller)
  return {
    refresh,
    destroy: () => {
      clearTimeout(timer)
      observer.disconnect()
      svg.remove()
    },
  }
}

export { createOverview, getOverviewMarks }
export type { CodeOverview, OverviewMark, OverviewTone }
