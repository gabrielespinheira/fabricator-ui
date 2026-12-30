import {
  EditorSelection,
  EditorState,
  type Transaction,
  type TransactionSpec,
} from "@codemirror/state"
import type { EditorView } from "@codemirror/view"

import { type CodeDocument, fromDocument } from "../code-document"

/** A view of a document without a page: its state, and the engine's routing. */
export function fakeView(document: CodeDocument, caret = 0) {
  let state = EditorState.create({
    doc: document.engine.state.doc,
    selection: { anchor: caret },
    extensions: EditorState.allowMultipleSelections.of(true),
  })
  const dispatch = (spec: TransactionSpec | Transaction) => {
    const transaction = state.update(spec as TransactionSpec)
    state = transaction.state
    if (!transaction.annotation(fromDocument)) {
      document.engine.receive(transaction, view)
    }
  }
  const view = { dispatch } as unknown as EditorView
  const close = document.engine.attach(view)
  return {
    close,
    get text() {
      return state.doc.toString()
    },
    get caret() {
      return state.selection.main.head
    },
    get carets() {
      return state.selection.ranges.map((range) => range.head)
    },
    move: (to: number) => dispatch({ selection: { anchor: to } }),
    select: (selection: EditorSelection) => dispatch({ selection }),
    type: (text: string) =>
      dispatch({ ...state.replaceSelection(text), userEvent: "input.type" }),
  }
}
