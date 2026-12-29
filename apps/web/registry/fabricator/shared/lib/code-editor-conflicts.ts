// Merge conflicts in an open file: which lines are whose, in colour, and the
// edits that settle one. The markers aren't code, so the grammar is given the
// text around them, or the rest of the file would lose its colours.

import { type Language, LRLanguage } from "@codemirror/language"
import {
  type EditorState,
  type Extension,
  type Range,
  StateField,
} from "@codemirror/state"
import { Decoration, type EditorView, ViewPlugin } from "@codemirror/view"

import {
  type CodeConflict,
  type CodeConflictChoice,
  findCodeConflicts,
  resolveCodeConflict,
} from "./code-editor-model"

const MARKER = "<<<<<<<"

/** The conflicts of the text as it is, in order. */
const conflicts = StateField.define<readonly CodeConflict[]>({
  create: (state) => findCodeConflicts(state.doc.iterLines()),
  update: (current, transaction) => {
    if (!transaction.docChanged) return current
    let isTouched = current.length > 0
    transaction.changes.iterChanges((_fromA, _toA, _fromB, _toB, inserted) => {
      isTouched ||= inserted.length >= 7 && inserted.toString().includes(MARKER)
    })
    return isTouched
      ? findCodeConflicts(transaction.state.doc.iterLines())
      : current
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

function drawConflicts(state: EditorState) {
  const { doc } = state
  const ranges: Range<Decoration>[] = []
  const add = (decoration: Decoration, number: number) =>
    ranges.push(decoration.range(doc.line(number).from))
  for (const conflict of state.field(conflicts)) {
    const sides = [
      ["current", conflict.current],
      ["base", conflict.base],
      ["incoming", conflict.incoming],
    ] as const
    add(LINES.marker, conflict.from)
    add(LINES.marker, conflict.to)
    for (const [name, side] of sides) {
      if (!side) continue
      if (name !== "current") add(LINES.marker, side.from - 1)
      for (let line = side.from; line <= side.to; line += 1) {
        add(LINES[name], line)
      }
    }
  }
  return Decoration.set(ranges, true)
}

const conflictLines: Extension = [
  conflicts,
  ViewPlugin.define(
    (view) => ({
      decorations: drawConflicts(view.state),
      update({ startState, state, docChanged }) {
        if (
          docChanged ||
          startState.field(conflicts) !== state.field(conflicts)
        ) {
          this.decorations = drawConflicts(state)
        }
      },
    }),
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
      const text = input.read(0, input.length)
      if (!text.includes(MARKER)) return parse
      const gaps: { from: number; to: number }[] = []
      for (const { index, 0: line } of text.matchAll(
        /^(?:<{7}|\|{7}|={7}|>{7})(?: .*)?$/gm
      )) {
        gaps.push({ from: index, to: index + line.length })
      }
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
