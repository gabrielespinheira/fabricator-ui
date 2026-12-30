// Who else is writing in the file: an agent's caret and name where its edit
// landed, for as long as it keeps going.

import { StateEffect, StateField } from "@codemirror/state"
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
} from "@codemirror/view"

import { type CodeEditAuthor, editAuthor } from "./code-document"

type Author = CodeEditAuthor & {
  at: number
  /** Which edit this was, so an older one's timer doesn't send it away. */
  edit: number
}

class AuthorCaret extends WidgetType {
  readonly name: string
  readonly isFirstLine: boolean

  constructor(name: string, isFirstLine: boolean) {
    super()
    this.name = name
    this.isFirstLine = isFirstLine
  }

  override eq(other: AuthorCaret) {
    return other.name === this.name && other.isFirstLine === this.isFirstLine
  }

  override toDOM(view: EditorView) {
    const { ownerDocument } = view.dom
    const caret = ownerDocument.createElement("span")
    caret.className = "cm-code-author"
    caret.dataset.slot = "code-editor-author"
    caret.dataset.side = this.isFirstLine ? "below" : "above"
    // The edits are in the text; who is making them is the app's to say.
    caret.setAttribute("aria-hidden", "true")
    const name = ownerDocument.createElement("span")
    name.className = "cm-code-author-name"
    name.textContent = this.name
    caret.append(name)
    return caret
  }

  override ignoreEvent() {
    return true
  }
}

const leave = StateEffect.define<{ id: string; edit: number }>()

const authors = StateField.define<readonly Author[]>({
  create: () => [],
  update: (current, transaction) => {
    let next = current
    if (transaction.docChanged) {
      if (next.length > 0) {
        next = next.map((author) => ({
          ...author,
          at: transaction.changes.mapPos(author.at, 1),
        }))
      }
      const author = transaction.annotation(editAuthor)
      if (author) {
        let at = 0
        transaction.changes.iterChangedRanges((_fromA, _toA, _fromB, toB) => {
          at = toB
        })
        const last = current.find(({ id }) => id === author.id)
        next = [
          ...next.filter(({ id }) => id !== author.id),
          { ...author, at, edit: (last?.edit ?? 0) + 1 },
        ]
      }
    }
    for (const effect of transaction.effects) {
      if (!effect.is(leave)) continue
      const { id, edit } = effect.value
      next = next.filter((author) => author.id !== id || author.edit !== edit)
    }
    return next
  },
  provide: (field) =>
    EditorView.decorations.compute([field, "doc"], (state) =>
      Decoration.set(
        state.field(field).map(({ name, at }) =>
          Decoration.widget({
            widget: new AuthorCaret(name, state.doc.lineAt(at).number === 1),
            side: 1,
          }).range(at)
        ),
        true
      )
    ),
})

/** How long a caret stays after its last edit. */
const STAY = 3000

const authorCarets = [
  authors,
  ViewPlugin.define((view) => {
    const timers = new Map<string, ReturnType<typeof setTimeout>>()
    return {
      update: ({ startState, state }) => {
        const before = startState.field(authors, false)
        const now = state.field(authors)
        if (before === now) return
        for (const { id, edit } of now) {
          if (before?.some((other) => other.id === id && other.edit === edit)) {
            continue
          }
          clearTimeout(timers.get(id))
          timers.set(
            id,
            setTimeout(() => {
              timers.delete(id)
              view.dispatch({ effects: leave.of({ id, edit }) })
            }, STAY)
          )
        }
      },
      destroy: () => {
        for (const timer of timers.values()) clearTimeout(timer)
      },
    }
  }),
]

export { authorCarets }
