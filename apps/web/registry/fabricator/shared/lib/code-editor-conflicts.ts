// Merge conflicts in an open file: which lines are whose, in colour, and the
// edits that settle one. The markers aren't code, so the grammar is given the
// text around them, or the rest of the file would lose its colours.

import { DocInput, type Language, LRLanguage } from "@codemirror/language"
import {
  type ChangeDesc,
  type EditorState,
  type Extension,
  Prec,
  type Range,
  StateField,
  type Text,
} from "@codemirror/state"
import {
  Decoration,
  type DecorationSet,
  type EditorView,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view"

import {
  type CodeConflict,
  type CodeConflictChoice,
  type CodeConflictSide,
  pairConflictMarkers,
  readConflictMarker,
  resolveCodeConflict,
} from "./code-editor-model"

/** A line Git wrote, where it is in the text. */
type Marker = { from: number; to: number; sign: string; label: string }

/** The markers in a stretch of whole lines. */
function findMarkers(doc: Text, from: number, to: number) {
  const found: Marker[] = []
  let at = from
  // Each step is a line or the break after it.
  for (const step = doc.iterRange(from, to); !step.next().done;) {
    const { value, lineBreak } = step
    const marker = lineBreak ? null : readConflictMarker(value, 0)
    if (marker) {
      const { sign, label } = marker
      found.push({ from: at, to: at + value.length, sign, label })
    }
    at += value.length
  }
  return found
}

/** The markers after an edit: only the lines it touched are read. */
function followMarkers(
  markers: readonly Marker[],
  changes: ChangeDesc,
  doc: Text
) {
  const touched: { from: number; to: number }[] = []
  const found: Marker[] = []
  changes.iterChangedRanges((fromA, toA, fromB, toB) => {
    touched.push({ from: fromA, to: toA })
    const from = doc.lineAt(fromB).from
    if (from <= (found.at(-1)?.from ?? -1)) return
    found.push(...findMarkers(doc, from, doc.lineAt(toB).to))
  })
  const kept = markers.filter(
    ({ from, to }) =>
      !touched.some((range) => range.from <= to && range.to >= from)
  )
  if (kept.length === 0 && found.length === 0) return NO_MARKERS
  return kept
    .map((marker) => ({
      ...marker,
      from: changes.mapPos(marker.from, 1),
      to: changes.mapPos(marker.to, -1),
    }))
    .concat(found)
    .sort((a, b) => a.from - b.from)
}

const NO_MARKERS: readonly Marker[] = []
const NO_CONFLICTS: readonly CodeConflict[] = []

/** The markers of a text, for the grammar: it's given the text and no state. */
const markersOf = new WeakMap<Text, readonly Marker[]>()

function remember(doc: Text, markers: readonly Marker[]) {
  markersOf.set(doc, markers)
  return markers
}

const markers = StateField.define<readonly Marker[]>({
  create: ({ doc }) => remember(doc, findMarkers(doc, 0, doc.length)),
  update: (current, { docChanged, changes, newDoc }) =>
    docChanged
      ? remember(newDoc, followMarkers(current, changes, newDoc))
      : current,
})

const isSameSide = (a: CodeConflictSide | null, b: CodeConflictSide | null) =>
  a?.from === b?.from && a?.label === b?.label && a?.text === b?.text

const isSame = (a: CodeConflict, b: CodeConflict | undefined) =>
  a.from === b?.from &&
  a.to === b.to &&
  isSameSide(a.current, b.current) &&
  isSameSide(a.base, b.base) &&
  isSameSide(a.incoming, b.incoming)

function readConflicts(state: EditorState) {
  const { doc } = state
  const found = state.field(markers)
  if (found.length === 0) return NO_CONFLICTS
  return pairConflictMarkers(
    found.map(({ from, sign, label }) => ({
      line: doc.lineAt(from).number,
      sign,
      label,
    })),
    (from, to) => doc.sliceString(doc.line(from).from, doc.line(to).to)
  )
}

/** The conflicts of the text as it is, in order. The same ones while nothing about them changes. */
const conflicts = StateField.define<readonly CodeConflict[]>({
  create: readConflicts,
  update: (current, { docChanged, state }) => {
    if (!docChanged) return current
    const next = readConflicts(state)
    return next.length === current.length &&
      next.every((conflict, index) => isSame(conflict, current[index]))
      ? current
      : next
  },
})

const LINES = {
  marker: Decoration.line({ class: "cm-code-conflict-marker" }),
  current: Decoration.line({
    class: "cm-code-line-mark",
    attributes: { "data-tone": "success" },
  }),
  base: Decoration.line({
    class: "cm-code-line-mark",
    attributes: { "data-tone": "neutral" },
  }),
  incoming: Decoration.line({
    class: "cm-code-line-mark",
    attributes: { "data-tone": "info" },
  }),
}

/** The colours of the lines on screen. */
function drawConflicts({ state, viewport }: EditorView) {
  const { doc } = state
  const top = doc.lineAt(viewport.from).number
  const bottom = doc.lineAt(viewport.to).number
  const ranges: Range<Decoration>[] = []
  const add = (decoration: Decoration, from: number, to = from) => {
    const last = Math.min(bottom, to)
    for (let line = Math.max(top, from); line <= last; line += 1) {
      ranges.push(decoration.range(doc.line(line).from))
    }
  }
  for (const conflict of state.field(conflicts)) {
    if (conflict.to < top || conflict.from > bottom) continue
    const { current, base, incoming } = conflict
    add(LINES.marker, conflict.from)
    add(LINES.current, current.from, current.to)
    if (base) {
      add(LINES.marker, base.from - 1)
      add(LINES.base, base.from, base.to)
    }
    add(LINES.marker, incoming.from - 1)
    add(LINES.incoming, incoming.from, incoming.to)
    add(LINES.marker, conflict.to)
  }
  return Decoration.set(ranges)
}

const conflictLines: Extension = [
  // Before the grammar reads on, which asks where they are.
  Prec.highest(markers),
  conflicts,
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet
      constructor(view: EditorView) {
        this.decorations = drawConflicts(view)
      }
      update(update: ViewUpdate) {
        const { startState, state } = update
        if (
          update.viewportChanged ||
          startState.field(conflicts) !== state.field(conflicts)
        ) {
          this.decorations = drawConflicts(update.view)
        } else if (update.docChanged) {
          this.decorations = this.decorations.map(update.changes)
        }
      }
    },
    { decorations: (plugin) => plugin.decorations }
  ),
]

/** Takes a side of the conflict that starts on a line, as one undo step. */
function settleConflict(
  view: EditorView,
  line: number,
  choice: CodeConflictChoice
) {
  const { doc } = view.state
  const conflict = view.state
    .field(conflicts)
    .find((other) => other.from === line)
  if (!conflict) return false
  const last = doc.line(conflict.to)
  // With the break after the last marker, or the one before the first when
  // the file ends there.
  const hasBreak = last.to < doc.length
  const text = resolveCodeConflict(conflict, choice)
  view.dispatch({
    changes: {
      from: doc.line(conflict.from).from,
      to: hasBreak ? last.to + 1 : last.to,
      insert: hasBreak ? text : text.replace(/\n$/, ""),
    },
    userEvent: "input.conflict",
  })
  return true
}

/** Calls back with the conflicts, now and as they change. */
const watchConflicts = (listener: (found: readonly CodeConflict[]) => void) =>
  ViewPlugin.define((view) => {
    // After the engine is done: the listener puts components between lines.
    queueMicrotask(() => listener(view.state.field(conflicts)))
    return {
      update({ startState, state }) {
        if (startState.field(conflicts, false) === state.field(conflicts))
          return
        queueMicrotask(() => listener(state.field(conflicts)))
      },
    }
  })

/** The grammar, reading past the markers instead of tripping over them. */
function readPastMarkers(language: Language): Language {
  if (!(language instanceof LRLanguage)) return language
  const { parser } = language
  return language.configure({
    wrap: (parse, input, fragments, ranges) => {
      const gaps =
        (input instanceof DocInput ? markersOf.get(input.doc) : null) ?? []
      if (gaps.length === 0) return parse
      const pieces = ranges.flatMap((range) => {
        const kept: { from: number; to: number }[] = []
        let at = range.from
        for (const gap of gaps) {
          if (gap.to <= at || gap.from >= range.to) continue
          if (gap.from > at) kept.push({ from: at, to: gap.from })
          at = gap.to
        }
        if (at < range.to) kept.push({ from: at, to: range.to })
        return kept
      })
      return pieces.length === 0
        ? parse
        : parser.startParse(input, fragments, pieces)
    },
  })
}

export {
  conflictLines,
  conflicts,
  readPastMarkers,
  settleConflict,
  watchConflicts,
}
