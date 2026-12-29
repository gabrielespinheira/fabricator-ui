// Lines that aren't in the text, drawn between the ones that are: what a
// change took out, what an agent would put in. Each is a block of its own, so
// it wraps, has its number in the gutter and costs nothing off screen.

import { ensureSyntaxTree, forceParsing } from "@codemirror/language"
import {
  EditorState,
  Facet,
  type Line,
  StateEffect,
  type Text,
} from "@codemirror/state"
import {
  EditorView,
  GutterMarker,
  gutterWidgetClass,
  ViewPlugin,
  WidgetType,
} from "@codemirror/view"

import {
  type GetTokenClass,
  painter,
  readTokens,
  TOKEN_TAG,
  tokenClass,
} from "./code-editor-highlight"
import type { LoadedLanguage } from "./code-editor-languages"
import { getIndentColumns } from "./code-editor-model"

type TextRange = { from: number; to: number }

/**
 * A line's text in its colours, outside the engine's own lines. `words` are
 * offsets into the line to mark, in order.
 */
function drawLine(
  view: EditorView,
  line: Line,
  getClass: GetTokenClass,
  words: readonly TextRange[] = []
) {
  const { ownerDocument } = view.dom
  const content = ownerDocument.createElement("span")
  const tokens = readTokens(view, line.from, line.to)
  /** A stretch of the line, token by token. */
  const draw = (target: HTMLElement, from: number, to: number) => {
    let at = from
    const add = (end: number, className: string) => {
      if (end <= at) return
      const text = line.text.slice(at, end)
      if (className) {
        const token = ownerDocument.createElement(TOKEN_TAG)
        token.className = className
        token.textContent = text
        target.append(token)
      } else target.append(text)
      at = end
    }
    for (const token of tokens) {
      const [start, end] = [token.from - line.from, token.to - line.from]
      if (end <= at) continue
      if (start >= to) break
      add(start, "")
      add(Math.min(to, end), getClass(token))
    }
    add(to, "")
  }
  let at = 0
  for (const { from, to } of words) {
    draw(content, at, from)
    const word = ownerDocument.createElement("span")
    word.className = "cm-code-word"
    draw(word, from, to)
    content.append(word)
    at = to
  }
  draw(content, at, line.length)
  return content
}

/** What one step in is, where guides are on: a drawn line has them too. */
const guideUnit = Facet.define<number, number | null>({
  combine: (units) => units[0] ?? null,
})

const SVG = "http://www.w3.org/2000/svg"

/** A small line icon, for the rows and gutters the engine draws. */
function drawIcon(document: Document, d: string) {
  const svg = document.createElementNS(SVG, "svg")
  svg.setAttribute("viewBox", "0 0 12 12")
  svg.setAttribute("aria-hidden", "true")
  const path = document.createElementNS(SVG, "path")
  for (const [name, value] of Object.entries({
    d,
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.25",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  })) {
    path.setAttribute(name, value)
  }
  svg.append(path)
  return svg
}

// MARK: Where the colours come from

/** How long the first line drawn from a place may wait for its colours. */
const FIRST_TIME = 25
/** How long a piece of the rest may take, between two frames. */
const SLICE_TIME = 8

/**
 * Reads a text on to the lines being drawn. Near the top that takes no time.
 * Far into a long file the lines are drawn plain first, and get their colours
 * when the grammar is there: the page doesn't wait for it.
 */
const readsAhead = ViewPlugin.define((view) => {
  let goal = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  const read = () => {
    const to = Math.min(goal, view.state.doc.length)
    if (!ensureSyntaxTree(view.state, to, SLICE_TIME)) {
      timer = setTimeout(read)
      return
    }
    goal = 0
    // The tree is there; this has the view, and who listens to it, take it.
    view.dispatch({})
  }
  return {
    readTo: (to: number) => {
      // On its way already: the lines after the first one don't wait too.
      if (goal === 0 && forceParsing(view, to, FIRST_TIME)) return
      if (goal === 0) timer = setTimeout(read)
      goal = Math.max(goal, to)
    },
    destroy: () => clearTimeout(timer),
  }
})

/**
 * A text that is on no page, read for its colours like an open file: the
 * grammar goes over it in the background, and `onRead` says when more is known.
 */
function createReader(
  text: string | Text,
  language: LoadedLanguage,
  getClass: GetTokenClass,
  onRead: () => void
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const view = new EditorView({
    state: EditorState.create({
      doc: text,
      extensions: [
        language.extension,
        tokenClass.of(getClass),
        painter,
        readsAhead,
        EditorView.updateListener.of(() => {
          clearTimeout(timer)
          timer = setTimeout(onRead, 40)
        }),
      ],
    }),
  })
  return {
    view,
    destroy: () => {
      clearTimeout(timer)
      view.destroy()
    },
  }
}

/** The drawn lines have more colours, or other neighbours: draw them again. */
const drawAgain = StateEffect.define<null>()

// MARK: The lines

type DrawnKind = "added" | "removed"

type DrawnLineSpec = {
  kind: DrawnKind
  /** What it is read from, and which of its lines. */
  source: EditorView
  line: Line
  /** What the gutter says: its number, or a sign for a line that has none yet. */
  number: number | string
  words: readonly TextRange[]
  /** Rises when the source has more colours. */
  version: number
  height: number
}

class DrawnLine extends WidgetType {
  readonly spec: DrawnLineSpec

  constructor(spec: DrawnLineSpec) {
    super()
    this.spec = spec
  }

  override eq({ spec: other }: DrawnLine) {
    const { spec } = this
    return (
      other.kind === spec.kind &&
      other.line.text === spec.line.text &&
      other.number === spec.number &&
      other.version === spec.version &&
      other.words.length === spec.words.length &&
      other.words.every(
        ({ from, to }, index) =>
          spec.words[index]?.from === from && spec.words[index]?.to === to
      )
    )
  }

  override toDOM(view: EditorView) {
    const { kind, source, line, words } = this.spec
    const element = view.dom.ownerDocument.createElement("div")
    element.className = `cm-code-drawn cm-code-${kind}`
    element.dataset.slot = `code-editor-${kind}-line`
    const unit = view.state.facet(guideUnit)
    const columns = getIndentColumns(line.text, view.state.tabSize)
    if (unit && columns) {
      element.classList.add("cm-code-indent")
      element.style.setProperty("--code-unit", `${unit}`)
      element.style.setProperty("--code-indent", `${Math.ceil(columns / unit)}`)
    }
    source
      .plugin(readsAhead)
      ?.readTo(Math.min(source.state.doc.length, line.to))
    element.append(
      drawLine(source, line, source.state.facet(tokenClass), words),
      // A blank line is as tall as the others.
      "\u200b"
    )
    return element
  }

  override get estimatedHeight() {
    return this.spec.height
  }

  override ignoreEvent() {
    return false
  }
}

/** Lines past this many are said, not drawn. */
const DRAW_LIMIT = 400

class MoreLines extends WidgetType {
  readonly count: number
  readonly kind: DrawnKind

  constructor(count: number, kind: DrawnKind) {
    super()
    this.count = count
    this.kind = kind
  }

  override eq(other: MoreLines) {
    return other.count === this.count && other.kind === this.kind
  }

  override toDOM(view: EditorView) {
    const element = view.dom.ownerDocument.createElement("div")
    element.className = `cm-code-drawn cm-code-more cm-code-${this.kind}`
    element.textContent = `${this.count} more ${this.kind} lines`
    return element
  }
}

/** Widgets for a stretch of the source's lines. */
function drawLines(
  {
    kind,
    source,
    version,
    height,
  }: Omit<DrawnLineSpec, "line" | "words" | "number">,
  first: number,
  last: number,
  getWords: (line: Line) => readonly TextRange[] = () => [],
  sign?: string
): WidgetType[] {
  const { doc } = source.state
  const widgets: WidgetType[] = []
  const end = Math.min(last, first + DRAW_LIMIT - 1)
  for (let number = first; number <= end; number += 1) {
    const line = doc.line(number)
    widgets.push(
      new DrawnLine({
        kind,
        source,
        line,
        number: sign ?? number,
        words: getWords(line),
        version,
        height,
      })
    )
  }
  if (last > end) widgets.push(new MoreLines(last - end, kind))
  return widgets
}

/** Gives the gutter a class of ours, on a line or beside a block. */
class GutterClass extends GutterMarker {
  override readonly elementClass: string

  constructor(elementClass: string) {
    super()
    this.elementClass = elementClass
  }
}

const GUTTER = {
  added: new GutterClass("cm-code-added"),
  removed: new GutterClass("cm-code-removed"),
}

/** Runs a drawn line's colour on through the gutter. */
const drawnGutter = gutterWidgetClass.of((_view, widget) => {
  if (widget instanceof DrawnLine) return GUTTER[widget.spec.kind]
  return widget instanceof MoreLines ? GUTTER[widget.kind] : null
})

export {
  createReader,
  drawAgain,
  drawIcon,
  drawLine,
  drawLines,
  DrawnLine,
  drawnGutter,
  guideUnit,
  GUTTER,
  GutterClass,
}
export type { DrawnKind, TextRange }
