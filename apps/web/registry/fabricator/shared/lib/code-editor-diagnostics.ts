// What a compiler, a linter or a language server found: a wavy line under the
// words, the line's number in its colour, the message under the pointer, and
// the list a panel shows. They follow the text until the next check.

import {
  type Diagnostic,
  forEachDiagnostic,
  nextDiagnostic,
  previousDiagnostic,
  setDiagnostics,
  setDiagnosticsEffect,
} from "@codemirror/lint"
import {
  type EditorState,
  type Extension,
  RangeSet,
  RangeSetBuilder,
  StateField,
} from "@codemirror/state"
import {
  type Command,
  EditorView,
  gutterLineClass,
  type GutterMarker,
  ViewPlugin,
} from "@codemirror/view"

import { getPlace } from "./code-editor-decorations"
import { GutterClass } from "./code-editor-drawn"
import type {
  CodeDiagnostic,
  CodeProblem,
  CodeProblemSeverity,
} from "./code-editor-types"

const SEVERITIES: readonly CodeProblemSeverity[] = [
  "error",
  "warning",
  "info",
  "hint",
]

const getSource = ({ source, code }: CodeDiagnostic) =>
  code === undefined ? source : source ? `${source}(${code})` : `${code}`

function toDiagnostic(state: EditorState, given: CodeDiagnostic): Diagnostic {
  const from = getPlace(state, given.from)
  const to = given.to
    ? getPlace(state, given.to)
    : (state.wordAt(from)?.to ?? from)
  return {
    from: Math.min(from, to),
    to: Math.max(from, to),
    severity: given.severity ?? "error",
    message: given.message,
    source: getSource(given),
    actions: given.actions?.map(({ label, run }) => ({
      name: label,
      apply: () => run(),
    })),
  }
}

function showDiagnostics(view: EditorView, given: readonly CodeDiagnostic[]) {
  view.dispatch(
    setDiagnostics(
      view.state,
      given.map((diagnostic) => toDiagnostic(view.state, diagnostic))
    )
  )
}

/** All of them, where they are now, from the top of the file. */
function getProblems(state: EditorState): CodeProblem[] {
  const toPosition = (at: number) => {
    const line = state.doc.lineAt(at)
    return { line: line.number, column: at - line.from + 1 }
  }
  const found: CodeProblem[] = []
  forEachDiagnostic(state, ({ severity, message, source }, from, to) => {
    found.push({
      severity: severity as CodeProblemSeverity,
      message,
      source,
      from: toPosition(from),
      to: toPosition(to),
    })
  })
  return found.sort(
    (a, b) =>
      a.from.line - b.from.line ||
      a.from.column! - b.from.column! ||
      SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity)
  )
}

const SEVERITY_NAMES: Record<CodeProblemSeverity, string> = {
  error: "Error",
  warning: "Warning",
  info: "Note",
  hint: "Hint",
}

/** Goes to a problem and says it: its message is drawn, which nobody hears. */
const stepTo =
  (step: Command): Command =>
  (view) => {
    if (!step(view)) return false
    const { from, to } = view.state.selection.main
    const said: string[] = []
    forEachDiagnostic(view.state, ({ severity, message }, start, end) => {
      if (start !== from || end !== to) return
      said.push(
        `${SEVERITY_NAMES[severity as CodeProblemSeverity]}: ${message}`
      )
    })
    if (said.length > 0) {
      view.dispatch({ effects: EditorView.announce.of(said.join(" ")) })
    }
    return true
  }

const goToNextProblem = stepTo(nextDiagnostic)
const goToPreviousProblem = stepTo(previousDiagnostic)

const NUMBERS = {
  error: new GutterClass("cm-code-problem-error"),
  warning: new GutterClass("cm-code-problem-warning"),
}

/** The worst thing on each line, on its number. Notes and hints leave it be. */
function getNumbers(state: EditorState) {
  const worst = new Map<number, "error" | "warning">()
  forEachDiagnostic(state, ({ severity }, from) => {
    if (severity !== "error" && severity !== "warning") return
    const at = state.doc.lineAt(from).from
    if (worst.get(at) !== "error") worst.set(at, severity)
  })
  const builder = new RangeSetBuilder<GutterMarker>()
  for (const [at, severity] of [...worst].sort(([a], [b]) => a - b)) {
    builder.add(at, at, NUMBERS[severity])
  }
  return builder.finish()
}

const problemNumbers: Extension = StateField.define<RangeSet<GutterMarker>>({
  create: () => RangeSet.empty,
  update: (current, transaction) => {
    if (transaction.effects.some((effect) => effect.is(setDiagnosticsEffect))) {
      return getNumbers(transaction.state)
    }
    return transaction.docChanged && current.size > 0
      ? getNumbers(transaction.state)
      : current
  },
  provide: (field) => gutterLineClass.from(field),
})

/** Calls back with the problems, now and as they or their lines change. */
const watchProblems = (listener: (found: readonly CodeProblem[]) => void) =>
  ViewPlugin.define((view) => {
    let count = 0
    const tell = (state: EditorState) => {
      const found = getProblems(state)
      count = found.length
      queueMicrotask(() => listener(found))
    }
    tell(view.state)
    return {
      update: ({ transactions, docChanged, state }) => {
        const isOther = transactions.some(({ effects }) =>
          effects.some((effect) => effect.is(setDiagnosticsEffect))
        )
        if (isOther || (docChanged && count > 0)) tell(state)
      },
    }
  })

export {
  getProblems,
  goToNextProblem,
  goToPreviousProblem,
  problemNumbers,
  showDiagnostics,
  watchProblems,
}
