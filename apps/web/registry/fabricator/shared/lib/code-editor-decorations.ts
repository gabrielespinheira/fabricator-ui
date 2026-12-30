// What an app puts on the code: colour on lines, a component between two of
// them, a flash on the line it jumped to. Places are given once, as line
// numbers, and then follow the text as it changes.

import {
  type EditorState,
  type Extension,
  type Range,
  RangeSet,
  StateEffect,
  StateField,
} from "@codemirror/state"
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  WidgetType,
} from "@codemirror/view"

import type { CodePosition } from "./code-editor-model"
import { getTextLeft, getZoom } from "./code-editor-theme"
import type { CodeRange, CodeTone, CodeWidgetPlace } from "./code-editor-types"

function getLine(state: EditorState, number: number) {
  return state.doc.line(Math.min(state.doc.lines, Math.max(1, number)))
}

function getPlace(state: EditorState, { line, column = 1 }: CodePosition) {
  const at = getLine(state, line)
  return Math.min(at.to, at.from + Math.max(0, column - 1))
}

function getSpan(state: EditorState, range: CodeRange) {
  if ("lines" in range) {
    const [first, last] =
      typeof range.lines === "number"
        ? [range.lines, range.lines]
        : [Math.min(...range.lines), Math.max(...range.lines)]
    return { from: getLine(state, first).from, to: getLine(state, last).to }
  }
  const from = getPlace(state, range.from)
  const to = getPlace(state, range.to)
  return from <= to ? { from, to } : { from: to, to: from }
}

// MARK: Marks

type MarkSpec = {
  tone: CodeTone
  className?: string
  /** On the scrollbar's side too. */
  isInOverview: boolean
}

type Mark = MarkSpec & {
  id: number
  from: number
  to: number
  /** Whole lines, not the words in between. */
  isLines: boolean
}

const setMark = StateEffect.define<{ id: number; mark: Mark | null }>()

const marks = StateField.define<readonly Mark[]>({
  create: () => [],
  update: (current, transaction) => {
    let next = current
    if (transaction.docChanged && current.length > 0) {
      next = current.map((mark) => ({
        ...mark,
        // Text typed right before a mark stays out of it, and after it too.
        from: transaction.changes.mapPos(mark.from, 1),
        to: transaction.changes.mapPos(mark.to, mark.isLines ? 1 : -1),
      }))
    }
    for (const effect of transaction.effects) {
      if (!effect.is(setMark)) continue
      const { id, mark } = effect.value
      next = next.filter((other) => other.id !== id)
      if (mark) next = [...next, mark]
    }
    return next
  },
})

const markDecorations = new Map<string, Decoration>()

function getMarkDecoration({ tone, className = "", isLines }: Mark) {
  const key = `${tone}/${className}/${isLines}`
  let decoration = markDecorations.get(key)
  if (!decoration) {
    const attributes = { "data-tone": tone, "data-slot": "code-editor-mark" }
    decoration = isLines
      ? Decoration.line({
          class: `cm-code-line-mark ${className}`,
          attributes,
        })
      : Decoration.mark({ class: `cm-code-text-mark ${className}`, attributes })
    markDecorations.set(key, decoration)
  }
  return decoration
}

/** The marks on screen: one over a whole file costs as much as one line. */
function drawMarks(view: EditorView): DecorationSet {
  const { state } = view
  const ranges: Range<Decoration>[] = []
  for (const mark of state.field(marks)) {
    const decoration = getMarkDecoration(mark)
    for (const visible of view.visibleRanges) {
      const from = Math.max(mark.from, visible.from)
      const to = Math.min(mark.to, visible.to)
      if (from > to) continue
      if (!mark.isLines) {
        if (to > from) ranges.push(decoration.range(from, to))
        continue
      }
      for (let at = from; at <= to;) {
        const line = state.doc.lineAt(at)
        ranges.push(decoration.range(line.from))
        at = line.to + 1
      }
    }
  }
  return Decoration.set(ranges, true)
}

const markPainter = ViewPlugin.define(
  (view) => ({
    decorations: drawMarks(view),
    update(update) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        update.startState.field(marks) !== update.state.field(marks)
      ) {
        this.decorations = drawMarks(update.view)
      }
    },
  }),
  { decorations: (plugin) => plugin.decorations }
)

// MARK: Widgets

/** Above or below its line, or after the line's last character. */
type Widget = {
  id: number
  at: number
  place: CodeWidgetPlace
  element: HTMLElement
}

/** Holds an element the page fills: React renders into it through a portal. */
class ElementWidget extends WidgetType {
  readonly element: HTMLElement

  constructor(element: HTMLElement) {
    super()
    this.element = element
  }

  override eq(other: ElementWidget) {
    return other.element === this.element
  }

  override toDOM() {
    return this.element
  }

  // Its height is its own, so scrolling past it never jumps.
  override get estimatedHeight() {
    return this.element.getBoundingClientRect().height || -1
  }

  // Clicks and keys inside it are the component's.
  override ignoreEvent() {
    return true
  }
}

const setWidget = StateEffect.define<{ id: number; widget: Widget | null }>()

function drawWidgets(state: EditorState, widgets: readonly Widget[]) {
  return RangeSet.of(
    widgets.map(({ at, place, element }) => {
      const line = state.doc.lineAt(at)
      const isBefore = place === "above"
      return Decoration.widget({
        widget: new ElementWidget(element),
        block: place !== "end",
        // Outside the lines a diff or a proposal draws there.
        side: isBefore ? -10 : 10,
      }).range(isBefore ? line.from : line.to)
    }),
    true
  )
}

/** In the state, not a plugin: what has a height must be known before layout. */
const widgets = StateField.define<{
  list: readonly Widget[]
  decorations: DecorationSet
}>({
  create: () => ({ list: [], decorations: Decoration.none }),
  update: (current, transaction) => {
    let { list } = current
    for (const effect of transaction.effects) {
      if (!effect.is(setWidget)) continue
      const { id, widget } = effect.value
      list = list.filter((other) => other.id !== id)
      if (widget) list = [...list, widget]
    }
    if (transaction.docChanged && current.list.length > 0) {
      // A widget keeps to its line's words; one that is new here has its
      // place in the text as it is now.
      list = list.map((widget) =>
        current.list.includes(widget)
          ? { ...widget, at: transaction.changes.mapPos(widget.at, 1) }
          : widget
      )
    }
    return list === current.list
      ? current
      : { list, decorations: drawWidgets(transaction.state, list) }
  },
  provide: (field) =>
    EditorView.decorations.from(field, ({ decorations }) => decorations),
})

type VisibleWidth = { gutter: number; width: number }

/**
 * Tells components between lines how wide the code in sight is, to stay in it
 * when a long line scrolls sideways. On each of them: a variable on the editor
 * is every line's too, and all of them would be styled again.
 */
const visibleWidth = ViewPlugin.define((view) => {
  let last: VisibleWidth = { gutter: 0, width: 0 }
  const place = (state: EditorState) => {
    for (const { element, place } of state.field(widgets).list) {
      if (place === "end") continue
      element.style.setProperty("--code-editor-gutter", `${last.gutter}px`)
      element.style.setProperty("--code-editor-width", `${last.width}px`)
    }
  }
  const measure = () =>
    view.requestMeasure({
      key: measure,
      read: ({ dom, scrollDOM }) => {
        const zoom = getZoom(dom)
        const left = getTextLeft(view)
        return {
          gutter: left / zoom,
          width: (scrollDOM.clientWidth - left) / zoom,
        }
      },
      write: (next) => {
        if (next.gutter === last.gutter && next.width === last.width) return
        last = next
        place(view.state)
      },
    })
  measure()
  return {
    update: ({ geometryChanged, startState, state }) => {
      if (startState.field(widgets).list !== state.field(widgets).list) {
        place(state)
      }
      if (geometryChanged) measure()
    },
  }
})

// MARK: Flash

const setFlash = StateEffect.define<{ from: number; to: number } | null>()

const flash = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update: (current, transaction) => {
    for (const effect of transaction.effects) {
      if (!effect.is(setFlash)) continue
      if (!effect.value) return Decoration.none
      const { doc } = transaction.state
      const first = doc.lineAt(effect.value.from).number
      const last = doc.lineAt(effect.value.to).number
      return Decoration.set(
        Array.from({ length: last - first + 1 }, (_, index) =>
          Decoration.line({ class: "cm-code-flash" }).range(
            doc.line(first + index).from
          )
        )
      )
    }
    return transaction.docChanged ? current.map(transaction.changes) : current
  },
  provide: (field) => EditorView.decorations.from(field),
})

const FLASH_TIME = 1300

function flashLines(view: EditorView, from: number, to: number) {
  view.dispatch({ effects: setFlash.of({ from, to }) })
  setTimeout(() => {
    if (view.dom.isConnected) view.dispatch({ effects: setFlash.of(null) })
  }, FLASH_TIME)
}

// MARK: For the parts

let lastId = 0

/** Marks a place until what it returns is called. */
function addMark(view: EditorView, range: CodeRange, spec: MarkSpec) {
  lastId += 1
  const id = lastId
  const span = getSpan(view.state, range)
  const mark: Mark = { id, ...span, isLines: "lines" in range, ...spec }
  view.dispatch({ effects: setMark.of({ id, mark }) })
  return () => view.dispatch({ effects: setMark.of({ id, mark: null }) })
}

type CodeWidgetHandle = {
  /** Another line, when it isn't on it already. */
  move: (line: number) => void
  remove: () => void
}

function addWidget(
  view: EditorView,
  line: number,
  place: CodeWidgetPlace,
  element: HTMLElement
): CodeWidgetHandle {
  lastId += 1
  const id = lastId
  const { from } = getLine(view.state, line)
  view.dispatch({
    effects: setWidget.of({ id, widget: { id, at: from, place, element } }),
  })
  // The engine measures lines when the text changes; a component changes on
  // its own.
  const observer = new ResizeObserver(() => view.requestMeasure())
  observer.observe(element)
  return {
    move: (next) => {
      const { from: at } = getLine(view.state, next)
      const current = view.state
        .field(widgets)
        .list.find((other) => other.id === id)
      if (!current || view.state.doc.lineAt(current.at).from === at) return
      view.dispatch({
        effects: setWidget.of({ id, widget: { id, at, place, element } }),
      })
    },
    remove: () => {
      observer.disconnect()
      view.dispatch({ effects: setWidget.of({ id, widget: null }) })
    },
  }
}

/** Where components were put by a transaction, for a fold over one to open. */
function getNewWidgets(effects: readonly StateEffect<unknown>[]) {
  return effects.flatMap((effect) =>
    effect.is(setWidget) && effect.value.widget ? [effect.value.widget.at] : []
  )
}

const codeMarks: Extension = [marks, markPainter, widgets, visibleWidth, flash]

export {
  addMark,
  addWidget,
  codeMarks,
  flashLines,
  getNewWidgets,
  getPlace,
  getSpan,
  marks,
}
export type { CodeWidgetHandle, Mark, MarkSpec }
