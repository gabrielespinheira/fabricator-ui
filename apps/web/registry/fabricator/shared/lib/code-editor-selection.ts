// What is selected, for a question about it, and a component beside it.

import { type EditorState, StateEffect, StateField } from "@codemirror/state"
import {
  type EditorView,
  showTooltip,
  type Tooltip,
  ViewPlugin,
} from "@codemirror/view"

import type { CodeSelection } from "./code-editor-types"

/** The selected text and where it is. Without one, the caret's line. */
function getSelection(state: EditorState): CodeSelection {
  const { main } = state.selection
  const { doc } = state
  const line = doc.lineAt(main.head)
  const { from, to } = main.empty ? line : main
  const toPosition = (at: number) => {
    const { number, from: start } = doc.lineAt(at)
    return { line: number, column: at - start + 1 }
  }
  return {
    text: doc.sliceString(from, to),
    from: toPosition(from),
    to: toPosition(to),
  }
}

/** How long a selection rests before the component shows: not while it's dragged. */
const REST = 200

/** Shows an element of the page's under the end of a selection. */
function besideSelection(element: HTMLElement) {
  const place = StateEffect.define<Tooltip | null>()
  const tooltip = StateField.define<Tooltip | null>({
    create: () => null,
    update: (current, transaction) => {
      for (const effect of transaction.effects) {
        if (effect.is(place)) return effect.value
      }
      return transaction.docChanged || transaction.selection ? null : current
    },
    provide: (field) => showTooltip.from(field),
  })
  const watcher = ViewPlugin.define((view) => {
    const { ownerDocument } = view.dom
    let timer: ReturnType<typeof setTimeout> | undefined
    let isPressed = false
    const show = (target: EditorView) => {
      clearTimeout(timer)
      if (isPressed) return
      timer = setTimeout(() => {
        const { main, ranges } = target.state.selection
        const text = target.state.sliceDoc(main.from, main.to)
        if (ranges.length > 1 || text.trim() === "") return
        target.dispatch({
          effects: place.of({
            pos: main.to,
            create: () => ({ dom: element, offset: { x: 0, y: 4 } }),
          }),
        })
      }, REST)
    }
    const press = () => {
      isPressed = true
    }
    const release = () => {
      if (!isPressed) return
      isPressed = false
      show(view)
    }
    view.contentDOM.addEventListener("pointerdown", press)
    ownerDocument.addEventListener("pointerup", release)
    ownerDocument.addEventListener("pointercancel", release)
    return {
      update: ({ selectionSet, transactions }) => {
        if (!selectionSet) return
        clearTimeout(timer)
        // Stepping through what find finds selects each one on the way.
        const isFound = transactions.some((transaction) =>
          transaction.isUserEvent("select.search")
        )
        if (!isFound) show(view)
      },
      destroy: () => {
        clearTimeout(timer)
        view.contentDOM.removeEventListener("pointerdown", press)
        ownerDocument.removeEventListener("pointerup", release)
        ownerDocument.removeEventListener("pointercancel", release)
      },
    }
  })
  return [tooltip, watcher]
}

export { besideSelection, getSelection }
