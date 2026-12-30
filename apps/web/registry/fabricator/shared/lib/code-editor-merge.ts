// The open file against an earlier version of it, side by side or in one
// column. Side by side, the engine's merge view keeps the two aligned; in one
// column the lines that went are drawn between the ones that are there. Both
// mark the words that changed by File Diff's rule, and fold what didn't.
//
// The file stays the document's: a diff is another view of it, to type in.

import { Chunk, getChunks, MergeView } from "@codemirror/merge"
import {
  type EditorState,
  type Extension,
  type Line,
  Prec,
  type Range,
  RangeSet,
  StateEffect,
  StateField,
  type Text,
} from "@codemirror/state"
import {
  Decoration,
  type DecorationSet,
  EditorView,
  gutter,
  gutterLineClass,
  GutterMarker,
  gutterWidgetClass,
  type ViewUpdate,
  WidgetType,
} from "@codemirror/view"

import { createCodeDocument } from "./code-document"
import {
  changedLines,
  DIFF,
  type DiffSide,
  findChunk,
  followChunks,
  getChunkLines,
  getLineChange,
  getWords,
} from "./code-editor-chunks"
import { getNewWidgets } from "./code-editor-decorations"
import {
  createReader,
  drawAgain,
  drawIcon,
  drawLines,
  drawnGutter,
  DrawnLine,
  GUTTER,
  GutterClass,
} from "./code-editor-drawn"
import {
  type CodeEditorEngine,
  type CodeEditorEngineSetup,
  createCodeEditorEngine,
} from "./code-editor-engine"
import { type ChangedLine, changeSource } from "./code-editor-keymap"
import {
  type ResolvedCodeEditorSettings,
  toEditedText,
} from "./code-editor-model"
import type { CodeDiffView } from "./code-editor-types"

// MARK: Gutter

class Sign extends GutterMarker {
  readonly text: string

  constructor(text: string) {
    super()
    this.text = text
  }
  override eq(other: Sign) {
    return other.text === this.text
  }
  override toDOM(view: EditorView) {
    return view.dom.ownerDocument.createTextNode(this.text)
  }
}
const SIGN = { a: new Sign("−"), b: new Sign("+") }

/** Puts a change's lines back as they were. */
class Revert extends GutterMarker {
  override eq() {
    return true
  }
  override toDOM(view: EditorView) {
    const { ownerDocument } = view.dom
    const button = ownerDocument.createElement("div")
    button.className = "cm-code-revert"
    button.title = "Revert this change"
    button.append(
      drawIcon(ownerDocument, "M4 2.5 2 4.5l2 2M2 4.5h5a2.5 2.5 0 0 1 0 5H5.5")
    )
    return button
  }
}
const REVERT = new Revert()

/** A document position for where a chunk is on the file's side. */
const getPlaceB = (chunk: Chunk, doc: Text) => Math.min(doc.length, chunk.fromB)

function revertChunk(view: EditorView, chunk: Chunk, original: Text) {
  view.dispatch({
    changes: getLineChange(view.state.doc, [chunk.fromB, chunk.toB], original, [
      chunk.fromA,
      chunk.toA,
    ]),
    userEvent: "revert",
  })
}

/** Plus and minus by the numbers, so a change never rests on colour alone. */
function diffGutter(
  { side, getChunks: read, getOther }: DiffSide,
  canRevert: boolean
): Extension {
  const lineClasses = StateField.define<{
    chunks: readonly Chunk[]
    lines: RangeSet<GutterMarker>
  }>({
    create: (state) => {
      const chunks = read(state)
      return { chunks, lines: RangeSet.of(getLines(state, chunks)) }
    },
    update: (current, { state, docChanged, changes }) => {
      const chunks = read(state)
      if (chunks === current.chunks && !docChanged) return current
      const lines = followChunks(
        current.lines,
        changes,
        current.chunks,
        chunks,
        side,
        (found) => getLines(state, found)
      )
      return { chunks, lines }
    },
    provide: (field) => gutterLineClass.from(field, ({ lines }) => lines),
  })
  const getLines = (state: EditorState, chunks: readonly Chunk[]) => {
    const ranges: Range<GutterMarker>[] = []
    for (const chunk of chunks) {
      const lines = getChunkLines(chunk, state.doc, side)
      if (!lines) continue
      for (let number = lines.first; number <= lines.last; number += 1) {
        ranges.push(
          GUTTER[side === "a" ? "removed" : "added"].range(
            state.doc.line(number).from
          )
        )
      }
    }
    return ranges
  }
  const isOther = (update: ViewUpdate) =>
    read(update.startState) !== read(update.state)
  const signs = gutter({
    class: "cm-code-signs",
    lineMarker: (view, block) => {
      const chunk = findChunk(read(view.state), block.from, block.to, side)
      return chunk && getChunkLines(chunk, view.state.doc, side)
        ? SIGN[side]
        : null
    },
    lineMarkerChange: isOther,
    widgetMarker: (_view, widget) =>
      widget instanceof DrawnLine
        ? SIGN[widget.spec.kind === "added" ? "b" : "a"]
        : null,
    initialSpacer: () => SIGN.b,
  })
  if (!canRevert) return [lineClasses, signs]
  /** The chunk whose button goes on a line: the first that starts there. */
  const findStart = ({ state }: EditorView, from: number) => {
    const { to } = state.doc.lineAt(from)
    // One past the last line has its button on that.
    const isLast = to === state.doc.length
    const chunk = findChunk(read(state), from, isLast ? to + 1 : to, side)
    return chunk && getPlaceB(chunk, state.doc) >= from ? chunk : undefined
  }
  return [
    lineClasses,
    signs,
    gutter({
      class: "cm-code-reverts",
      lineMarker: (view, block) =>
        findStart(view, block.from) ? REVERT : null,
      lineMarkerChange: isOther,
      initialSpacer: () => REVERT,
      domEventHandlers: {
        click: (view, block) => {
          const chunk = findStart(view, block.from)
          if (!chunk || view.state.readOnly) return false
          revertChunk(view, chunk, getOther(view.state))
          return true
        },
      },
    }),
  ]
}

// MARK: Unchanged lines

/** Lines kept around a change, and the fewest worth folding, as in File Diff. */
const CONTEXT = 3
const MINIMUM = 4

const expand = StateEffect.define<number>()
/** The fill of a row with nothing in it, through the gutter. */
const BLANK = new GutterClass("cm-code-blank")

class FoldedLines extends WidgetType {
  readonly count: number
  readonly id: number
  readonly className: string

  constructor(count: number, id: number, className: string) {
    super()
    this.count = count
    this.id = id
    this.className = className
  }
  override eq(other: FoldedLines) {
    return other.count === this.count && other.id === this.id
  }
  override toDOM(view: EditorView) {
    const { ownerDocument } = view.dom
    const button = ownerDocument.createElement("div")
    button.role = "button"
    button.className = this.className
    button.dataset.slot = "code-editor-unchanged"
    button.append(
      drawIcon(
        ownerDocument,
        "M6 1.5v3M4.5 3 6 1.5 7.5 3M6 10.5v-3M4.5 9 6 10.5 7.5 9M1.5 6h9"
      ),
      `${this.count} unchanged lines`
    )
    button.addEventListener("mousedown", (event) => {
      event.preventDefault()
      view.dispatch({ effects: expand.of(this.id) })
    })
    return button
  }
  override ignoreEvent() {
    return true
  }
}

/**
 * Folds the runs both sides share to one row each. A row opens when pressed,
 * or when the caret, a search or a component of the app's lands in it, on the
 * two sides at once.
 */
function foldUnchanged(
  { side, getChunks: read }: DiffSide,
  className: string,
  getSibling: () => EditorView | null = () => null
): Extension {
  const build = (state: EditorState) => {
    const { doc } = state
    const chunks = read(state)
    const ranges: Range<Decoration>[] = []
    if (chunks.length === 0) return null
    let first = 1
    chunks.forEach((chunk, index) => {
      const start = side === "a" ? chunk.fromA : chunk.fromB
      const end = side === "a" ? chunk.toA : chunk.toB
      const isPastEnd = start > doc.length
      const at = doc.lineAt(Math.min(doc.length, start)).number
      add(first, (isPastEnd ? at + 1 : at) - 1 - CONTEXT, index)
      const next =
        start === end
          ? at
          : doc.lineAt(Math.min(doc.length, end - 1)).number + 1
      first = next + CONTEXT
    })
    add(first, doc.lines, chunks.length)
    function add(from: number, to: number, id: number) {
      const count = to - from + 1
      if (count < MINIMUM) return
      ranges.push(
        Decoration.replace({
          widget: new FoldedLines(count, id, className),
          block: true,
        }).range(doc.line(from).from, doc.line(to).to)
      )
    }
    return Decoration.set(ranges)
  }
  // Null until there is a change to fold around.
  const folded = StateField.define<DecorationSet | null>({
    create: build,
    update: (current, transaction) => {
      if (!current) return build(transaction.state)
      if (current.size === 0) return current
      let next = current.map(transaction.changes)
      const opened = new Set<number>()
      for (const effect of transaction.effects) {
        if (effect.is(expand)) opened.add(effect.value)
      }
      const needed = getNewWidgets(transaction.effects)
      if (transaction.docChanged || transaction.selection) {
        needed.push(transaction.newSelection.main.head)
      }
      if (opened.size === 0 && needed.length === 0) return next
      next = next.update({
        // An edit asks about the caret's line only, not about every row.
        ...(opened.size === 0
          ? { filterFrom: Math.min(...needed), filterTo: Math.max(...needed) }
          : {}),
        filter: (from, to, { spec }) =>
          !opened.has((spec.widget as FoldedLines).id) &&
          !needed.some((at) => at >= from && at <= to),
      })
      return next.size === current.size && !transaction.docChanged
        ? current
        : next
    },
    provide: (field) =>
      EditorView.decorations.from(field, (lines) => lines ?? Decoration.none),
  })
  const getIds = (state: EditorState) => {
    const ids = new Set<number>()
    const { doc } = state
    state.field(folded)?.between(0, doc.length, (_from, _to, { spec }) => {
      ids.add((spec.widget as FoldedLines).id)
    })
    return ids
  }
  return [
    folded,
    gutterWidgetClass.of((_view, widget) =>
      widget instanceof FoldedLines ? BLANK : null
    ),
    EditorView.updateListener.of(({ startState, state }) => {
      const before = startState.field(folded)
      if (!before || before.size === state.field(folded)?.size) return
      const sibling = getSibling()
      const left = getIds(state)
      const opened = [...getIds(startState)].filter((id) => !left.has(id))
      // It has none of these left when it is the one that asked.
      if (sibling && opened.length > 0 && hasFolded(sibling.state, opened)) {
        sibling.dispatch({ effects: opened.map((id) => expand.of(id)) })
      }
    }),
  ]
}

function hasFolded(state: EditorState, ids: readonly number[]) {
  return state.facet(EditorView.decorations).some((set) => {
    if (typeof set === "function") return false
    let isFound = false
    set.between(0, state.doc.length, (_from, _to, { spec }) => {
      if (spec.widget instanceof FoldedLines && ids.includes(spec.widget.id)) {
        isFound = true
        return false
      }
      return undefined
    })
    return isFound
  })
}

// MARK: One column

type Inline = { original: Text; chunks: readonly Chunk[] }

const setOriginal = StateEffect.define<Text>()

const inline = StateField.define<Inline>({
  create: () => ({ original: null as never, chunks: [] }),
  update: (current, transaction) => {
    let { original, chunks } = current
    for (const effect of transaction.effects) {
      if (!effect.is(setOriginal)) continue
      original = effect.value
      chunks = Chunk.build(original, transaction.newDoc, DIFF)
      return { original, chunks }
    }
    if (!transaction.docChanged) return current
    chunks = Chunk.updateB(
      chunks,
      original,
      transaction.newDoc,
      transaction.changes,
      DIFF
    )
    return { original, chunks }
  },
})

const INLINE: DiffSide = {
  side: "b",
  getChunks: (state) => state.field(inline).chunks,
  getOther: (state) => state.field(inline).original,
}

/** The lines that went, over the ones that came. */
function removedLines(
  getReader: () => EditorView,
  getHeight: () => number
): Extension {
  return StateField.define<{ version: number; lines: DecorationSet }>({
    create: (state) => ({
      version: 0,
      lines: Decoration.set(draw(state, state.field(inline).chunks, 0)),
    }),
    update: (current, { state, startState, changes, effects }) => {
      const isStale = effects.some((effect) => effect.is(drawAgain))
      const [before, after] = [startState.field(inline), state.field(inline)]
      if (!isStale && before === after) return current
      const version = current.version + (isStale ? 1 : 0)
      const lines =
        isStale || before.original !== after.original
          ? Decoration.set(draw(state, after.chunks, version))
          : followChunks(
              current.lines,
              changes,
              before.chunks,
              after.chunks,
              "b",
              (chunks) => draw(state, chunks, version)
            )
      return { version, lines }
    },
    provide: (field) =>
      EditorView.decorations.from(field, ({ lines }) => lines),
  })

  function draw(state: EditorState, chunks: readonly Chunk[], version: number) {
    const { original } = state.field(inline)
    const { doc } = state
    const source = getReader()
    const ranges: Range<Decoration>[] = []
    for (const chunk of chunks) {
      const lines = getChunkLines(chunk, original, "a")
      if (!lines) continue
      const isPastEnd = chunk.fromB > doc.length
      const at = getPlaceB(chunk, doc)
      const widgets = drawLines(
        { kind: "removed", source, version, height: getHeight() },
        lines.first,
        lines.last,
        (line: Line) => getWords(chunk, line.number, "a", original, doc)
      )
      for (const widget of widgets) {
        ranges.push(
          Decoration.widget({
            widget,
            block: true,
            side: isPastEnd ? 1 : -1,
          }).range(at)
        )
      }
    }
    return ranges
  }
}

// MARK: The engine

type CodeDiffSetup = Omit<CodeEditorEngineSetup, "original"> & {
  original: string
  view: CodeDiffView
  /** Folds the lines that didn't change. */
  isFolded: boolean
}

/** Folding one side's code would part it from the other's. */
const toDiffSettings = (settings: ResolvedCodeEditorSettings) => ({
  ...settings,
  folding: false,
  stickyScroll: false,
})

/** The settings an engine was given, turned into a diff's once each. */
function createSettings() {
  let last: [ResolvedCodeEditorSettings, ResolvedCodeEditorSettings] | null =
    null
  return <Given extends { settings?: ResolvedCodeEditorSettings }>(
    given: Given
  ) => {
    if (!given.settings) return given
    if (last?.[0] !== given.settings) {
      last = [given.settings, toDiffSettings(given.settings)]
    }
    return { ...given, settings: last[1] }
  }
}

type CodeDiffEngine = CodeEditorEngine & {
  /** The earlier version's side, when there is one. */
  before: CodeEditorEngine | null
}

/** What next change, revert and the overview read. */
const getChangeSource = ({ getChunks: read, getOther }: DiffSide) =>
  changeSource.of({
    getLines: (state) =>
      read(state).flatMap((chunk): ChangedLine[] => {
        const lines = getChunkLines(chunk, state.doc, "b")
        if (!lines) {
          const { number } = state.doc.lineAt(getPlaceB(chunk, state.doc))
          return [{ line: number, change: "removed" }]
        }
        const before = getChunkLines(chunk, getOther(state), "a")
        const removed = before ? before.last - before.first + 1 : 0
        return Array.from(
          { length: lines.last - lines.first + 1 },
          (_, index) => ({
            line: lines.first + index,
            change: index < removed ? "changed" : "added",
          })
        )
      }),
    getStops: (state) =>
      read(state).map((chunk) => getPlaceB(chunk, state.doc)),
    revert: (view) => {
      const { state } = view
      const { from, to } = state.doc.lineAt(state.selection.main.head)
      const chunk = read(state).find((other) => {
        const start = getPlaceB(other, state.doc)
        return start <= to && Math.max(start, other.toB - 1) >= from
      })
      if (!chunk) return false
      revertChunk(view, chunk, getOther(state))
      return true
    },
  })

function createUnifiedEngine({
  original,
  isFolded,
  view: _view,
  ...given
}: CodeDiffSetup): CodeDiffEngine {
  const withSettings = createSettings()
  const setup = withSettings(given)
  let doc = original
  const read = (language: CodeDiffSetup["language"]) =>
    createReader(toEditedText(doc), language, setup.classes.token, () =>
      engine.view.dispatch({ effects: drawAgain.of(null) })
    )
  let reader = read(setup.language)
  let height = 24
  const engine: CodeEditorEngine = createCodeEditorEngine({
    ...setup,
    gutter: diffGutter(INLINE, !setup.isReadOnly),
    parts: [
      inline.init((state) => ({
        original: reader.view.state.doc,
        chunks: Chunk.build(reader.view.state.doc, state.doc, DIFF),
      })),
      changedLines(INLINE),
      removedLines(
        () => reader.view,
        () => height
      ),
      isFolded ? foldUnchanged(INLINE, setup.classes.unchanged) : [],
      drawnGutter,
      getChangeSource(INLINE),
    ],
  })
  height = engine.view.defaultLineHeight
  const setText = (language: CodeDiffSetup["language"]) => {
    reader.destroy()
    reader = read(language)
    engine.view.dispatch({ effects: setOriginal.of(reader.view.state.doc) })
  }
  let { language } = setup
  return {
    ...engine,
    before: null,
    configure: (next) => {
      const { original: text, ...rest } = withSettings(next)
      engine.configure(rest)
      const isOther =
        (text !== undefined && text !== doc) ||
        (next.language !== undefined && next.language !== language)
      if (!isOther) return
      doc = text ?? doc
      language = next.language ?? language
      setText(language)
    },
    destroy: () => {
      reader.destroy()
      engine.destroy()
    },
  }
}

const getMergeChunks = (state: EditorState) => getChunks(state)?.chunks ?? NONE
const NONE: readonly Chunk[] = []

/** Two panes scroll sideways together, as they do down. */
function linkSideways(a: EditorView, b: EditorView) {
  const link = (from: EditorView, to: EditorView) => {
    const follow = () => {
      if (to.scrollDOM.scrollLeft !== from.scrollDOM.scrollLeft) {
        to.scrollDOM.scrollLeft = from.scrollDOM.scrollLeft
      }
    }
    from.scrollDOM.addEventListener("scroll", follow, { passive: true })
  }
  link(a, b)
  link(b, a)
}

/** The merge view scrolls both panes, so they are as tall as their code. */
const paneTheme = Prec.highest(
  EditorView.theme({
    "&": { height: "auto", minHeight: "100%" },
    // The merge view gives its fillers the height they should show, which text
    // laid out at twice its size on touch would halve.
    ".cm-mergeSpacer": { zoom: "var(--code-editor-zoom, 1)" },
  })
)

function createSplitEngine({
  original,
  isFolded,
  view: _view,
  ...given
}: CodeDiffSetup): CodeDiffEngine {
  const withSettings = createSettings()
  const setup = withSettings(given)
  const before = createCodeDocument({ text: original })
  let merge: MergeView | null = null
  let left: CodeEditorEngine | null = null
  const sideA: DiffSide = {
    side: "a",
    getChunks: getMergeChunks,
    getOther: () => setup.document.engine.state.doc,
  }
  const sideB: DiffSide = {
    side: "b",
    getChunks: getMergeChunks,
    getOther: () => before.engine.state.doc,
  }
  const getParts = (side: DiffSide, getSibling: () => EditorView | null) => [
    paneTheme,
    // The merge view keeps its spacers to itself; only they have a `height`.
    gutterWidgetClass.of((_view, widget) =>
      "height" in widget ? BLANK : null
    ),
    // While the merge view has a frame booked it hears of no new heights, and
    // that frame may measure none: a side that comes into sight after the other
    // would keep the room its guessed heights made. This books one that does.
    EditorView.updateListener.of(({ heightChanged }) => {
      if (heightChanged) merge?.reconfigure({})
    }),
    changedLines(side),
    isFolded ? foldUnchanged(side, setup.classes.unchanged, getSibling) : [],
  ]
  const right = createCodeEditorEngine({
    ...setup,
    gutter: diffGutter(sideB, !setup.isReadOnly),
    parts: [getParts(sideB, () => merge?.a ?? null), getChangeSource(sideB)],
    mount: (configB, root) => {
      left = createCodeEditorEngine({
        ...setup,
        document: before,
        host: {},
        events: {},
        extensions: undefined,
        placeholder: undefined,
        describedBy: undefined,
        isReadOnly: true,
        settings: { ...setup.settings, overviewMarks: false },
        label: `${setup.label}, before`,
        gutter: diffGutter(sideA, false),
        parts: getParts(sideA, () => merge?.b ?? null),
        mount: (configA) => {
          merge = new MergeView({
            a: configA,
            b: configB,
            root,
            gutter: false,
            highlightChanges: false,
            diffConfig: DIFF,
          })
          return { view: merge.a, scroller: merge.dom }
        },
      })
      const { b, dom } = merge as unknown as MergeView
      // It scrolls both panes, so it's as tall as its box, not as the code:
      // taller, the rest is cut off and the engine draws all of it.
      dom.style.height = "100%"
      return { view: b, scroller: dom, dom }
    },
  })
  const pane = left as unknown as CodeEditorEngine
  linkSideways(pane.view, right.view)
  return {
    ...right,
    before: pane,
    configure: (next) => {
      const { original: text, ...rest } = withSettings(next)
      right.configure(rest)
      const { language, indent, hasGutter, isDisabled } = rest
      const settings = rest.settings && {
        ...rest.settings,
        overviewMarks: false,
      }
      pane.configure(
        Object.fromEntries(
          Object.entries({
            settings,
            language,
            indent,
            hasGutter,
            isDisabled,
          }).filter(([, value]) => value !== undefined)
        )
      )
      if (text !== undefined) before.replaceText(text)
    },
    destroy: () => {
      pane.destroy()
      right.destroy()
      merge?.destroy()
    },
  }
}

/** The file against an earlier version of it, as an engine like any other. */
function createCodeDiffEngine(setup: CodeDiffSetup): CodeDiffEngine {
  return setup.view === "split"
    ? createSplitEngine(setup)
    : createUnifiedEngine(setup)
}

export { createCodeDiffEngine }
export type { CodeDiffEngine, CodeDiffSetup }
