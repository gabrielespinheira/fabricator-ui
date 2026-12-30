// What is drawn around the text: line numbers, marks on changed lines, fold
// arrows, indent guides, rulers, spaces, and the lines that stay at the top.
// Each is computed for the lines on screen only.

import {
  codeFolding,
  foldable,
  foldedRanges,
  foldEffect,
  syntaxTree,
  unfoldEffect,
} from "@codemirror/language"
import {
  type EditorState,
  type Extension,
  type Line,
  type Range,
  StateEffect,
  StateField,
  type Text,
} from "@codemirror/state"
import {
  Decoration,
  type DecorationSet,
  EditorView,
  gutter,
  GutterMarker,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view"

import { drawIcon, drawLine, DrawnLine, guideUnit } from "./code-editor-drawn"
import { tokenClass } from "./code-editor-highlight"
import { changeSource } from "./code-editor-keymap"
import {
  type CodeLineChange,
  getCodeLineChanges,
  getHang,
  getIndentColumns,
  type ResolvedCodeEditorSettings,
  toEditedText,
} from "./code-editor-model"
import { getScrolled, getTextLeft } from "./code-editor-theme"

// MARK: Line numbers

/**
 * A line's number, as text in the engine's own cell: scrolling writes the
 * numbers of all lines drawn again, and an element each would be styled again.
 */
class NumberMarker extends GutterMarker {
  readonly text: string
  readonly isActive: boolean
  override readonly elementClass: string

  constructor(text: string, isActive = false) {
    super()
    this.text = text
    this.isActive = isActive
    this.elementClass = isActive ? "cm-code-number-active" : ""
  }

  override eq(other: NumberMarker) {
    return other.text === this.text && other.isActive === this.isActive
  }

  override toDOM(view: EditorView) {
    return view.dom.ownerDocument.createTextNode(this.text)
  }
}

/** Names the engine's cells, for styles and tests: a marker only has a class. */
const numberSlots = ViewPlugin.define((view) => {
  let active: HTMLElement | null = null
  const name = () => {
    const numbers = view.dom.querySelector(".cm-code-numbers")
    // Cells are used again, and new ones go last.
    let cell = numbers?.lastElementChild as HTMLElement | null
    while (cell && !cell.dataset.slot) {
      cell.dataset.slot = "code-editor-line-number"
      cell = cell.previousElementSibling as HTMLElement | null
    }
    const next =
      numbers?.querySelector<HTMLElement>(".cm-code-number-active") ?? null
    if (next === active) return
    if (active) delete active.dataset.active
    if (next) next.dataset.active = ""
    active = next
  }
  name()
  return { update: name }
})

function getLineNumber(
  style: ResolvedCodeEditorSettings["lineNumbers"],
  number: number,
  active: number
) {
  if (style === "relative" && number !== active) {
    return `${Math.abs(number - active)}`
  }
  if (style === "interval" && number !== active && number % 10 !== 0) return ""
  return `${number}`
}

function lineNumbers(style: ResolvedCodeEditorSettings["lineNumbers"]) {
  if (style === "off") return []
  const getActive = (state: EditorState) =>
    state.doc.lineAt(state.selection.main.head).number
  const numbers = gutter({
    class: "cm-code-numbers",
    lineMarker: (view, block) => {
      const { number } = view.state.doc.lineAt(block.from)
      const active = getActive(view.state)
      return new NumberMarker(
        getLineNumber(style, number, active),
        number === active
      )
    },
    widgetMarker: (_view, widget) =>
      widget instanceof DrawnLine
        ? new NumberMarker(`${widget.spec.number}`)
        : null,
    lineMarkerChange: (update) =>
      update.selectionSet &&
      getActive(update.startState) !== getActive(update.state),
    initialSpacer: (view) => new NumberMarker(getWidest(view.state.doc)),
    updateSpacer: (spacer, update) => {
      const widest = getWidest(update.state.doc)
      return widest === (spacer as NumberMarker).text
        ? spacer
        : new NumberMarker(widest)
    },
  })
  return [numbers, numberSlots]
}

/** Text as wide as the last number, so the gutter doesn't move as it scrolls. */
const getWidest = (doc: Text) => "9".repeat(`${doc.lines}`.length)

// MARK: Changed lines

/** The saved file, to compare with. Null: nothing is compared. */
const setOriginal = StateEffect.define<string | null>()
const setChanges = StateEffect.define<ReadonlyMap<number, CodeLineChange>>()

type LineChange = { from: number; change: CodeLineChange }

/** Changed lines by where they start, moving along with edits. */
const lineChanges = StateField.define<readonly LineChange[]>({
  create: () => [],
  update: (changes, transaction) => {
    for (const effect of transaction.effects) {
      if (effect.is(setChanges)) {
        const { doc } = transaction.state
        return Array.from(effect.value, ([index, change]) => ({
          from: doc.line(Math.min(doc.lines, index + 1)).from,
          change,
        }))
      }
    }
    if (!transaction.docChanged || changes.length === 0) return changes
    return changes.map(({ from, change }) => ({
      from: transaction.changes.mapPos(from, 1),
      change,
    }))
  },
})

class ChangeMarker extends GutterMarker {
  readonly change: CodeLineChange

  constructor(change: CodeLineChange) {
    super()
    this.change = change
  }

  override eq(other: ChangeMarker) {
    return other.change === this.change
  }

  override toDOM(view: EditorView) {
    const element = view.dom.ownerDocument.createElement("div")
    element.className = "cm-code-change"
    element.dataset.change = this.change
    return element
  }
}

const CHANGE_MARKERS = {
  added: new ChangeMarker("added"),
  changed: new ChangeMarker("changed"),
  removed: new ChangeMarker("removed"),
}

/** How long typing pauses before a long file is compared again. */
const COMPARE_PAUSE = 150
/** Lines that are compared on every key: well inside a frame. */
const COMPARE_INSTANTLY = 2000

/** Compares the text with the saved one, at once or when typing pauses. */
class Comparer {
  private original: readonly string[] | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private view: EditorView

  constructor(view: EditorView) {
    this.view = view
  }

  update(update: ViewUpdate) {
    let hasNewOriginal = false
    for (const transaction of update.transactions) {
      for (const effect of transaction.effects) {
        if (!effect.is(setOriginal)) continue
        hasNewOriginal = true
        this.original =
          effect.value === null ? null : toEditedText(effect.value).split("\n")
      }
    }
    if (!hasNewOriginal && (!update.docChanged || !this.original)) return
    clearTimeout(this.timer)
    const isInstant =
      hasNewOriginal || update.state.doc.lines <= COMPARE_INSTANTLY
    this.timer = setTimeout(() => this.compare(), isInstant ? 0 : COMPARE_PAUSE)
  }

  private compare() {
    const changes = this.original
      ? getCodeLineChanges(this.original, [...this.view.state.doc.iterLines()])
      : new Map<number, CodeLineChange>()
    this.view.dispatch({ effects: setChanges.of(changes) })
  }

  destroy() {
    clearTimeout(this.timer)
  }
}

const changeGutter: Extension = [
  lineChanges,
  changeSource.of({
    getLines: (state) =>
      state.field(lineChanges).map(({ from, change }) => ({
        line: state.doc.lineAt(from).number,
        change,
      })),
  }),
  ViewPlugin.fromClass(Comparer),
  gutter({
    class: "cm-code-changes",
    lineMarker: (view, block) => {
      const changes = view.state.field(lineChanges)
      let low = 0
      let high = changes.length
      while (low < high) {
        const middle = (low + high) >> 1
        if ((changes[middle]?.from ?? 0) < block.from) low = middle + 1
        else high = middle
      }
      const found = changes[low]
      return found && found.from <= block.to
        ? CHANGE_MARKERS[found.change]
        : null
    },
    lineMarkerChange: (update) =>
      update.startState.field(lineChanges) !== update.state.field(lineChanges),
  }),
]

// MARK: Folding

class FoldMarker extends GutterMarker {
  readonly isFolded: boolean

  constructor(isFolded: boolean) {
    super()
    this.isFolded = isFolded
  }

  override eq(other: FoldMarker) {
    return other.isFolded === this.isFolded
  }

  override toDOM(view: EditorView) {
    const { ownerDocument } = view.dom
    const element = ownerDocument.createElement("div")
    element.className = "cm-code-fold"
    element.title = this.isFolded ? "Unfold" : "Fold"
    if (this.isFolded) element.dataset.folded = ""
    element.append(drawIcon(ownerDocument, "M3 4.5 6 7.5l3-3"))
    return element
  }
}

const FOLDED = new FoldMarker(true)
const FOLDABLE = new FoldMarker(false)

function findFold(state: EditorState, line: { from: number; to: number }) {
  let found: { from: number; to: number } | null = null
  foldedRanges(state).between(line.from, line.to, (from, to) => {
    if (!found || found.from > from) found = { from, to }
  })
  return found
}

const folding: Extension = [
  codeFolding({ placeholderText: "…" }),
  EditorView.editorAttributes.of({ class: "cm-code-folding" }),
  gutter({
    class: "cm-code-folds",
    lineMarker: (view, block) => {
      if (findFold(view.state, block)) return FOLDED
      const line = view.state.doc.lineAt(block.from)
      return foldable(view.state, line.from, line.to) ? FOLDABLE : null
    },
    lineMarkerChange: (update) =>
      syntaxTree(update.startState) !== syntaxTree(update.state) ||
      foldedRanges(update.startState) !== foldedRanges(update.state),
    initialSpacer: () => FOLDABLE,
    domEventHandlers: {
      click: (view, block) => {
        const folded = findFold(view.state, block)
        if (folded) {
          view.dispatch({ effects: unfoldEffect.of(folded) })
          return true
        }
        const line = view.state.doc.lineAt(block.from)
        const range = foldable(view.state, line.from, line.to)
        if (range) view.dispatch({ effects: foldEffect.of(range) })
        return range !== null
      },
    },
  }),
]

// MARK: Indent guides

const guideMarks = new Map<string, Decoration>()

function getGuideMark(depth: number, active: number, unit: number) {
  const key = `${depth}/${active}/${unit}`
  let mark = guideMarks.get(key)
  if (!mark) {
    const activeStyle = active >= 0 ? `;--code-active:${active}` : ""
    mark = Decoration.line({
      class: "cm-code-indent",
      attributes: {
        style: `--code-indent:${depth};--code-unit:${unit}${activeStyle}`,
      },
    })
    guideMarks.set(key, mark)
  }
  return mark
}

/** How far a blank line looks for the lines it stands between. */
const BLANK_REACH = 60

function getDepth(doc: Text, number: number, unit: number, tabSize: number) {
  const own = getIndentColumns(doc.line(number).text, tabSize)
  if (own !== null) return Math.ceil(own / unit)
  // A blank line is as deep as the shallower of its neighbours, or one more
  // when it opens or ends a block, as VS Code draws it.
  const find = (step: 1 | -1) => {
    for (let at = number + step, seen = 0; seen < BLANK_REACH; at += step) {
      if (at < 1 || at > doc.lines) return 0
      const columns = getIndentColumns(doc.line(at).text, tabSize)
      if (columns !== null) return Math.ceil(columns / unit)
      seen += 1
    }
    return 0
  }
  const [above, below] = [find(-1), find(1)]
  return above === below
    ? above
    : Math.min(above, below) + (above < below ? 0 : 1)
}

/** The guide of the block the caret is in, and the lines it runs along. */
function getActiveGuide(state: EditorState, unit: number) {
  const { doc, tabSize } = state
  const { number } = doc.lineAt(state.selection.main.head)
  const depthAt = (line: number) =>
    line >= 1 && line <= doc.lines ? getDepth(doc, line, unit, tabSize) : 0
  const own = depthAt(number)
  // On the line that opens or closes a block, that block is the active one.
  const inner = Math.max(depthAt(number + 1), depthAt(number - 1))
  const depth = inner > own ? own + 1 : own
  if (depth === 0) return null
  const grow = (step: 1 | -1) => {
    let at = number
    for (let seen = 0; seen < 400; seen += 1) {
      if (depthAt(at + step) < depth) break
      at += step
    }
    return at
  }
  return { guide: depth - 1, first: grow(-1), last: grow(1) }
}

function indentGuides(unit: number): Extension {
  const draw = (view: EditorView): DecorationSet => {
    const { state } = view
    const active = getActiveGuide(state, unit)
    const ranges: Range<Decoration>[] = []
    for (const { from, to } of view.visibleRanges) {
      const last = state.doc.lineAt(to).number
      for (
        let { number } = state.doc.lineAt(from);
        number <= last;
        number += 1
      ) {
        const depth = getDepth(state.doc, number, unit, state.tabSize)
        if (depth === 0) continue
        const isActive =
          active !== null && number >= active.first && number <= active.last
        const mark = getGuideMark(depth, isActive ? active.guide : -1, unit)
        ranges.push(mark.range(state.doc.line(number).from))
      }
    }
    return Decoration.set(ranges)
  }
  const guides = ViewPlugin.define(
    (view) => ({
      decorations: draw(view),
      update(update: ViewUpdate) {
        if (
          update.docChanged ||
          update.viewportChanged ||
          update.selectionSet
        ) {
          this.decorations = draw(update.view)
        }
      },
    }),
    { decorations: (plugin) => plugin.decorations }
  )
  return [guideUnit.of(unit), guides]
}

/** Wrapped lines go on under their own indent, not at the edge. */
const wrappedIndents: Extension = ViewPlugin.define(
  (view) => ({
    decorations: drawWrappedIndents(view),
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = drawWrappedIndents(update.view)
      }
    },
  }),
  { decorations: (plugin) => plugin.decorations }
)

const hangMarks = new Map<number, Decoration>()

function drawWrappedIndents({ state, visibleRanges }: EditorView) {
  const ranges: Range<Decoration>[] = []
  for (const { from, to } of visibleRanges) {
    for (let at = from; at <= to;) {
      const line = state.doc.lineAt(at)
      const columns = getHang(line.text, state.tabSize)
      if (columns > 0) {
        let mark = hangMarks.get(columns)
        if (!mark) {
          mark = Decoration.line({
            attributes: {
              style: `padding-inline-start:${columns}ch;text-indent:-${columns}ch`,
            },
          })
          hangMarks.set(columns, mark)
        }
        ranges.push(mark.range(line.from))
      }
      at = line.to + 1
    }
  }
  return Decoration.set(ranges)
}

// MARK: Rulers

/** Vertical lines at columns, behind the text. */
function rulers(columns: readonly number[]): Extension {
  if (columns.length === 0) return []
  return ViewPlugin.define((view) => {
    const layer = view.dom.ownerDocument.createElement("div")
    layer.className = "cm-code-rulers"
    layer.setAttribute("aria-hidden", "true")
    for (const column of columns) {
      const ruler = view.dom.ownerDocument.createElement("div")
      ruler.className = "cm-code-ruler"
      ruler.style.left = `${column}ch`
      layer.append(ruler)
    }
    view.scrollDOM.append(layer)
    const place = () => {
      view.requestMeasure({
        key: layer,
        read: () => ({
          left: getTextLeft(view),
          height: view.contentDOM.offsetHeight,
        }),
        write: ({ left, height }) => {
          layer.style.left = `${left}px`
          layer.style.height = `${height}px`
        },
      })
    }
    place()
    return {
      update: (update) => {
        if (update.geometryChanged) place()
      },
      destroy: () => layer.remove(),
    }
  })
}

// MARK: Spaces

const spaceMark = Decoration.mark({ class: "cm-code-space" })
const tabMark = Decoration.mark({ class: "cm-code-tab" })

/** Dots for spaces and lines for tabs, where the setting asks for them. */
function whitespace(
  where: ResolvedCodeEditorSettings["whitespace"]
): Extension {
  if (where === "none") return []
  const draw = (view: EditorView): DecorationSet => {
    const { state } = view
    const ranges: Range<Decoration>[] = []
    const add = (line: Line, from: number, to: number) => {
      for (let at = from; at < to; at += 1) {
        const character = line.text[at - line.from]
        if (character === " ") ranges.push(spaceMark.range(at, at + 1))
        else if (character === "\t") ranges.push(tabMark.range(at, at + 1))
      }
    }
    const addLine = (line: Line) => {
      const { text } = line
      if (where === "all") {
        add(line, line.from, line.to)
        return
      }
      if (where === "trailing") {
        add(line, line.from + text.trimEnd().length, line.to)
        return
      }
      // Every run but the single spaces between words.
      for (const match of text.matchAll(/^\s+|\s{2,}|\t|\s+$/g)) {
        const from = line.from + match.index
        add(line, from, from + match[0].length)
      }
    }
    if (where === "selection") {
      for (const range of state.selection.ranges) {
        for (const visible of view.visibleRanges) {
          const from = Math.max(range.from, visible.from)
          const to = Math.min(range.to, visible.to)
          for (let at = from; at < to;) {
            const line = state.doc.lineAt(at)
            add(line, at, Math.min(to, line.to))
            at = line.to + 1
          }
        }
      }
    } else {
      for (const { from, to } of view.visibleRanges) {
        for (let at = from; at <= to;) {
          const line = state.doc.lineAt(at)
          addLine(line)
          at = line.to + 1
        }
      }
    }
    return Decoration.set(ranges)
  }
  return ViewPlugin.define(
    (view) => ({
      decorations: draw(view),
      update(update: ViewUpdate) {
        if (
          update.docChanged ||
          update.viewportChanged ||
          (where === "selection" && update.selectionSet)
        ) {
          this.decorations = draw(update.view)
        }
      },
    }),
    { decorations: (plugin) => plugin.decorations }
  )
}

// MARK: Sticky lines

/** The most lines that stay, as in VS Code. */
const STICKY_LIMIT = 5

type StickyLine = { number: number; end: number }

/** The lines that open the blocks a line is in, the outermost first. */
function getOpeningLines(state: EditorState, number: number): StickyLine[] {
  const { doc } = state
  const line = doc.line(number)
  const lines = new Map<number, StickyLine>()
  let node = syntaxTree(state).resolveInner(line.from, 1)
  for (; node.parent; node = node.parent) {
    const first = doc.lineAt(node.from)
    if (first.number >= number || lines.has(first.number)) continue
    // Only what could be folded away is a block.
    const range = foldable(state, first.from, first.to)
    if (!range || range.to < line.from) continue
    lines.set(first.number, {
      number: first.number,
      end: doc.lineAt(range.to).number,
    })
  }
  return [...lines.values()]
    .sort((a, b) => a.number - b.number)
    .slice(0, STICKY_LIMIT)
}

/** Keeps the lines that open the blocks at the top of the page in sight. */
const stickyLines: Extension = ViewPlugin.define((view) => {
  const layer = view.dom.ownerDocument.createElement("div")
  layer.className = "cm-code-sticky"
  layer.dataset.slot = "code-editor-sticky"
  // The lines are in the text already.
  layer.setAttribute("aria-hidden", "true")
  layer.hidden = true
  view.dom.append(layer)
  let shown = ""

  const read = () => {
    const height = view.defaultLineHeight
    const top = getScrolled(view).top - view.documentPadding.top
    let lines: StickyLine[] = []
    // What the sticky lines cover may be in other blocks than the top line.
    for (let count = 0; count <= STICKY_LIMIT; count += 1) {
      const block = view.lineBlockAtHeight(top + count * height)
      const { number } = view.state.doc.lineAt(block.from)
      const found = top <= 0 ? [] : getOpeningLines(view.state, number)
      lines = found
      if (found.length <= count) break
    }
    const last = lines.at(-1)
    let shift = 0
    if (last) {
      // The end of the innermost block pushes its line up as it leaves.
      const end = view.lineBlockAt(view.state.doc.line(last.end).from)
      shift = Math.min(0, end.bottom - top - lines.length * height)
    }
    return {
      lines,
      height: height / view.scaleY,
      shift: Math.max(-height, shift) / view.scaleY,
      gutter: view.contentDOM.offsetLeft,
      numbers: view.dom.querySelector<HTMLElement>(".cm-code-numbers"),
      left: view.scrollDOM.scrollLeft,
    }
  }

  const write = ({
    lines,
    height,
    shift,
    gutter: width,
    numbers,
    left,
  }: ReturnType<typeof read>) => {
    layer.hidden = lines.length === 0
    layer.style.height = `${lines.length * height + shift}px`
    const numbersWidth = numbers?.offsetWidth ?? 0
    const { doc } = view.state
    const texts = lines.map(({ number }) => doc.line(number))
    const key = `${texts.map((line) => `${line.number}:${line.text}`).join("\n")}|${width}`
    if (key !== shown) {
      shown = key
      const getClass = view.state.facet(tokenClass)
      layer.replaceChildren(
        ...texts.map((line) => {
          const row = view.dom.ownerDocument.createElement("div")
          row.className = "cm-code-sticky-line"
          row.dataset.line = `${line.number}`
          const number = view.dom.ownerDocument.createElement("span")
          number.className = "cm-code-sticky-number"
          number.style.width = `${numbersWidth}px`
          number.style.marginInlineEnd = `${width - numbersWidth}px`
          number.textContent = numbers ? `${line.number}` : ""
          row.append(number, drawLine(view, line, getClass))
          return row
        })
      )
    }
    for (const [index, row] of [...layer.children].entries()) {
      const element = row as HTMLElement
      const isLast = index === lines.length - 1
      element.style.translate = isLast && shift < 0 ? `0 ${shift}px` : ""
      const code = element.lastElementChild as HTMLElement
      code.style.translate = left > 0 ? `${-left}px 0` : ""
    }
  }

  const measure = () => view.requestMeasure({ key: layer, read, write })
  view.scrollDOM.addEventListener("scroll", measure, { passive: true })
  layer.addEventListener("mousedown", (event) => {
    const row = (event.target as Element).closest<HTMLElement>("[data-line]")
    if (!row) return
    event.preventDefault()
    const line = view.state.doc.line(Number(row.dataset.line))
    view.dispatch({
      selection: {
        anchor: line.from + (/^\s*/.exec(line.text)?.[0].length ?? 0),
      },
      effects: EditorView.scrollIntoView(line.from, {
        y: "start",
        yMargin: view.defaultLineHeight * [...layer.children].indexOf(row),
      }),
    })
    view.focus()
  })
  measure()
  return {
    update: (update) => {
      if (
        update.docChanged ||
        update.geometryChanged ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      ) {
        if (syntaxTree(update.startState) !== syntaxTree(update.state))
          shown = ""
        measure()
      }
    },
    destroy: () => {
      view.scrollDOM.removeEventListener("scroll", measure)
      layer.remove()
    },
  }
})

// MARK: Bracket pairs

const BRACKET_LEVELS = 3
const bracketMarks = Array.from({ length: BRACKET_LEVELS }, (_, level) =>
  Decoration.mark({ class: `cm-code-bracket-${level}` })
)

/** Colours each pair of brackets by how deep it is, past strings and comments. */
const bracketPairs: Extension = ViewPlugin.define(
  (view) => ({
    decorations: drawBrackets(view),
    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      ) {
        this.decorations = drawBrackets(update.view)
      }
    },
  }),
  { decorations: (plugin) => plugin.decorations }
)

function drawBrackets({ state, visibleRanges }: EditorView): DecorationSet {
  const ranges: Range<Decoration>[] = []
  const tree = syntaxTree(state)
  for (const { from, to } of visibleRanges) {
    tree.iterate({
      from,
      to,
      enter: (node) => {
        if (!/^[()[\]{}]$/.test(node.name) || node.to - node.from !== 1) return
        // A node with brackets of its own is a pair around this one.
        let depth = 0
        for (let at = node.node.parent?.parent; at; at = at.parent) {
          const { name } = at.firstChild ?? {}
          const { name: last } = at.lastChild ?? {}
          if (name && last && /^[([{]$/.test(name) && /^[)\]}]$/.test(last)) {
            depth += 1
          }
        }
        const mark = bracketMarks[depth % BRACKET_LEVELS]
        if (mark) ranges.push(mark.range(node.from, node.to))
      },
    })
  }
  return Decoration.set(ranges, true)
}

export {
  bracketPairs,
  changeGutter,
  folding,
  indentGuides,
  lineChanges,
  lineNumbers,
  rulers,
  setOriginal,
  stickyLines,
  whitespace,
  wrappedIndents,
}
