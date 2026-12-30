// One file being edited: its text, its line endings and its undo history,
// outside React. Any number of editors show the same document; each sends its
// edits here and gets the others', and undo is always the document's, so it
// works from any of them. It holds the engine's own state (CodeMirror), which
// is what keeps a keystroke in a long file cheap.

import {
  canUndoSelection,
  history,
  isolateHistory,
  redo,
  redoDepth,
  undo,
  undoDepth,
  undoSelection,
} from "@codemirror/commands"
import {
  Annotation,
  type AnnotationType,
  type ChangeSet,
  EditorState,
  Transaction,
  type TransactionSpec,
} from "@codemirror/state"

import {
  type CodeLineEnding,
  type CodePosition,
  type CodeTextEdit,
  getLineEnding,
  getTextEdits,
  toEditedText,
  toFileText,
} from "./code-editor-model"

/** Who made an edit that isn't the person's: an agent, or another tool. */
type CodeEditAuthor = {
  id: string
  /** Shown at its caret. */
  name: string
}

/** An offset into the text with `\n` line breaks, or a line and column from 1. */
type CodePlace = number | CodePosition

type CodeDocumentEdit = {
  from: CodePlace
  /** Where the replaced text ends. Left out, nothing is replaced. */
  to?: CodePlace
  insert?: string
}

type CodeEditOptions = {
  /**
   * Makes the edit someone else's: it stays out of the person's undo, and
   * their caret and name show where it landed.
   */
  author?: CodeEditAuthor
  /** Adds the edit to an earlier one, so one `revert` takes back both. */
  receipt?: CodeEditReceipt
}

/** Takes an edit back later, whatever was typed around it since. */
type CodeEditReceipt = {
  /** False when nothing of the edit is left. */
  revert: () => boolean
}

type CodeDocumentOptions = {
  text?: string
  filename?: string
  /** A language name or alias. Read from `filename` when left out. */
  language?: string
}

type CodeDocument = {
  /** The file's text, with its own line endings. */
  readonly text: string
  readonly filename: string | undefined
  readonly language: string | undefined
  readonly lineCount: number
  readonly lineEnding: CodeLineEnding
  setLineEnding: (ending: CodeLineEnding) => void
  /** Rises with every change: a snapshot for `useSyncExternalStore`. */
  readonly version: number
  /** Whether the text differs from the last saved one. Undo can clear it. */
  readonly isDirty: boolean
  /** The text is what's on disk now. */
  markSaved: () => void
  readonly canUndo: boolean
  readonly canRedo: boolean
  undo: () => boolean
  redo: () => boolean
  /** All at once: each place is one in the text before any of them. One undo step. */
  edit: (
    edits: readonly CodeDocumentEdit[],
    options?: CodeEditOptions
  ) => CodeEditReceipt
  /**
   * The whole text, as formatting or a file changed on disk gives it. Only
   * what differs is replaced, so carets and undo survive.
   */
  replaceText: (text: string, options?: CodeEditOptions) => CodeEditReceipt
  /** Called after every change to the text, its endings or what is saved. */
  subscribe: (listener: () => void) => () => void
  /** The engine's side, for the editor itself. */
  readonly engine: CodeDocumentEngine
}

/** What shows a document: the engine's view, or a page that has one (React Native). */
type CodeDocumentView = { dispatch: (spec: TransactionSpec) => void }

type CodeDocumentEngine = {
  readonly state: EditorState
  /** Shows the document in a view. It must start from `state.doc`. */
  attach: (view: CodeDocumentView) => () => void
  /** What a view did by itself, to keep and to pass to the others. */
  receive: (transaction: Transaction, view: CodeDocumentView) => void
  undo: (view?: CodeDocumentView) => boolean
  redo: (view?: CodeDocumentView) => boolean
  /** Puts the caret back where it was before its last move. */
  undoSelection: (view: CodeDocumentView) => boolean
  /** Back to an earlier state as if what came after never happened. */
  rewind: (state: EditorState) => void
}

/** On what a view is told by its document, so it doesn't send it back. */
const fromDocument = Annotation.define<boolean>()
/** Who made the change, when it wasn't the person. */
const editAuthor = Annotation.define<CodeEditAuthor>()

function getOffset(state: EditorState, place: CodePlace) {
  if (typeof place === "number") {
    return Math.min(state.doc.length, Math.max(0, place))
  }
  const line = state.doc.line(
    Math.min(state.doc.lines, Math.max(1, place.line))
  )
  return Math.min(line.to, line.from + Math.max(1, place.column ?? 1) - 1)
}

/** An annotation as a list, empty when the transaction hasn't got it. */
function copyAnnotation<T>(transaction: Transaction, type: AnnotationType<T>) {
  const value = transaction.annotation(type)
  return value === undefined ? [] : [type.of(value)]
}

function createCodeDocument({
  text: fileText = "",
  filename,
  language,
}: CodeDocumentOptions = {}): CodeDocument {
  let state = EditorState.create({
    doc: toEditedText(fileText),
    extensions: [history(), EditorState.allowMultipleSelections.of(true)],
  })
  let ending: CodeLineEnding = getLineEnding(fileText) ?? "\n"
  let saved = { doc: state.doc, ending }
  let version = 0
  let written: {
    doc: EditorState["doc"]
    ending: string
    text: string
  } | null = null
  const listeners = new Set<() => void>()
  const views = new Set<CodeDocumentView>()
  /** The view someone last typed or moved in: undo shows itself there. */
  let active: CodeDocumentView | null = null
  // Held weakly: a receipt nobody kept needs no following.
  const receipts = new Set<WeakRef<Receipt>>()
  type Receipt = CodeEditReceipt & { inverse: ChangeSet | null }

  const notify = () => {
    version += 1
    for (const listener of listeners) listener()
  }

  /** Tells every view but `except`; `selecting` also moves its caret. */
  const broadcast = (
    transaction: Transaction,
    except: CodeDocumentView | null,
    selecting?: CodeDocumentView | null
  ) => {
    const author = transaction.annotation(editAuthor)
    for (const view of views) {
      if (view === except) continue
      const spec: TransactionSpec = {
        changes: transaction.changes,
        annotations: author
          ? [fromDocument.of(true), editAuthor.of(author)]
          : fromDocument.of(true),
        userEvent: transaction.annotation(Transaction.userEvent),
      }
      if (view === selecting) {
        spec.selection = transaction.newSelection
        spec.scrollIntoView = true
      }
      view.dispatch(spec)
    }
  }

  /** Every change to the text goes through here. */
  const apply = (
    transaction: Transaction,
    except: CodeDocumentView | null = null,
    selecting?: CodeDocumentView | null
  ) => {
    state = transaction.state
    if (!transaction.docChanged) return
    for (const reference of receipts) {
      const receipt = reference.deref()
      if (receipt?.inverse) {
        receipt.inverse = receipt.inverse.map(transaction.changes)
      } else {
        receipts.delete(reference)
      }
    }
    broadcast(transaction, except, selecting)
    notify()
  }

  const run = (command: typeof undo, view: CodeDocumentView | null) =>
    command({
      state,
      dispatch: (transaction) => apply(transaction, null, view),
    })

  const createReceipt = (inverse: ChangeSet, author?: CodeEditAuthor) => {
    const receipt: Receipt = {
      inverse,
      revert: () => {
        const changes = receipt.inverse
        receipt.inverse = null
        if (!changes || changes.empty) return false
        apply(state.update({ changes, ...getEditSpec(author) }))
        return true
      },
    }
    receipts.add(new WeakRef(receipt))
    return receipt
  }

  const getEditSpec = (author?: CodeEditAuthor): TransactionSpec => ({
    userEvent: "input.document",
    annotations: author
      ? [Transaction.addToHistory.of(false), editAuthor.of(author)]
      : isolateHistory.of("full"),
  })

  const edit = (
    edits: readonly CodeDocumentEdit[],
    { author, receipt }: CodeEditOptions = {}
  ) => {
    const transaction = state.update({
      changes: edits.map(({ from, to = from, insert }) => ({
        from: getOffset(state, from),
        to: getOffset(state, to),
        insert: insert === undefined ? undefined : toEditedText(insert),
      })),
      ...getEditSpec(author),
    })
    const inverse = transaction.changes.invert(state.doc)
    const earlier = receipt as Receipt | undefined
    // Taken out first, or this edit would map what it is about to join.
    const before = earlier?.inverse ?? null
    if (earlier) earlier.inverse = null
    if (transaction.docChanged) apply(transaction)
    if (!earlier || !before) return createReceipt(inverse, author)
    earlier.inverse = inverse.compose(before)
    if (![...receipts].some((reference) => reference.deref() === earlier)) {
      receipts.add(new WeakRef(earlier))
    }
    return earlier
  }

  return {
    get text() {
      if (written?.doc !== state.doc || written.ending !== ending) {
        const text = toFileText(state.doc.toString(), ending)
        written = { doc: state.doc, ending, text }
      }
      return written.text
    },
    filename,
    language,
    get lineCount() {
      return state.doc.lines
    },
    get lineEnding() {
      return ending
    },
    setLineEnding: (next) => {
      if (next === ending) return
      ending = next
      notify()
    },
    get version() {
      return version
    },
    get isDirty() {
      return ending !== saved.ending || !state.doc.eq(saved.doc)
    },
    markSaved: () => {
      saved = { doc: state.doc, ending }
      notify()
    },
    get canUndo() {
      return undoDepth(state) > 0
    },
    get canRedo() {
      return redoDepth(state) > 0
    },
    undo: () => run(undo, active),
    redo: () => run(redo, active),
    edit,
    replaceText: (next, options) => {
      const found = getLineEnding(next)
      const edits: CodeTextEdit[] = getTextEdits(
        state.doc.toString(),
        toEditedText(next)
      )
      const hasNewEnding = found !== null && found !== ending
      if (found) ending = found
      const receipt = edit(edits, options)
      if (hasNewEnding && edits.length === 0) notify()
      return receipt
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    engine: {
      get state() {
        return state
      },
      attach: (view) => {
        views.add(view)
        return () => {
          views.delete(view)
          if (active === view) active = null
        }
      },
      receive: (transaction, view) => {
        active = view
        // Where this view's caret was, when someone moved here from another
        // view, or typing is the first thing they do.
        const { selection } = transaction.startState
        if (!selection.eq(state.selection)) {
          state = state.update({ selection }).state
        }
        apply(
          state.update({
            changes: transaction.changes,
            // Also a caret that only moved: undo brings it back to where the
            // typing began.
            selection: transaction.newSelection,
            annotations: [
              ...copyAnnotation(transaction, Transaction.userEvent),
              ...copyAnnotation(transaction, Transaction.time),
              ...copyAnnotation(transaction, Transaction.addToHistory),
              ...copyAnnotation(transaction, isolateHistory),
            ],
          }),
          view
        )
      },
      undo: (view) => run(undo, view ?? active),
      redo: (view) => run(redo, view ?? active),
      undoSelection: (view) => {
        if (!canUndoSelection(state)) return false
        return undoSelection({
          state,
          dispatch: (transaction) => {
            state = transaction.state
            view.dispatch({
              selection: transaction.newSelection,
              annotations: fromDocument.of(true),
              scrollIntoView: true,
            })
          },
        })
      },
      rewind: (earlier) => {
        const transaction = state.update({
          changes: getTextEdits(state.doc.toString(), earlier.doc.toString()),
          selection: earlier.selection,
        })
        apply(transaction, null, active)
        state = earlier
      },
    },
  }
}

export { createCodeDocument, editAuthor, fromDocument }
export type {
  CodeDocument,
  CodeDocumentEdit,
  CodeDocumentEngine,
  CodeDocumentOptions,
  CodeDocumentView,
  CodeEditAuthor,
  CodeEditOptions,
  CodeEditReceipt,
  CodePlace,
}
