// What a model would type next, in grey at the caret: Tab takes it, the next
// word of it goes with the platform's word key, Escape turns it down, and
// typing what it says goes through it. It's in no text and no undo until taken.

import { closeCompletion, completionStatus } from "@codemirror/autocomplete"
import {
  type EditorState,
  type Extension,
  Prec,
  type Range,
  StateEffect,
  StateField,
} from "@codemirror/state"
import {
  type Command,
  Decoration,
  type DecorationSet,
  EditorView,
  keymap,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from "@codemirror/view"

import type { CodeEditorEngine } from "./code-editor-engine"
import type { SuggestCode } from "./code-editor-types"

type Suggestion = { at: number; text: string }

const suggest = StateEffect.define<Suggestion | null>()

const suggestion = StateField.define<Suggestion | null>({
  create: () => null,
  update: (current, transaction) => {
    for (const effect of transaction.effects) {
      if (effect.is(suggest)) return effect.value
    }
    if (!current) return null
    const { docChanged, changes, newSelection, startState } = transaction
    if (docChanged) {
      const typed = readTyped(changes.toJSON(), current.at, startState)
      return typed && current.text.startsWith(typed) && typed !== current.text
        ? {
            at: current.at + typed.length,
            text: current.text.slice(typed.length),
          }
        : null
    }
    const { main } = newSelection
    return newSelection.ranges.length === 1 &&
      main.empty &&
      main.head === current.at
      ? current
      : null
  },
  provide: (field) => EditorView.decorations.from(field, draw),
})

/** What was typed at a place, or null when the change did anything else. */
function readTyped(changes: unknown, at: number, { doc }: EditorState) {
  const sections = changes as (number | [number, ...string[]])[]
  const [first, second, ...rest] = at === 0 ? [0, ...sections] : sections
  const isThere = first === at && Array.isArray(second) && second[0] === 0
  const isRest =
    rest.length === 0
      ? at === doc.length
      : rest.length === 1 && rest[0] === doc.length - at
  return isThere && isRest ? second.slice(1).join("\n") : null
}

// MARK: Drawing

class GhostText extends WidgetType {
  readonly text: string
  readonly isBlock: boolean

  constructor(text: string, isBlock: boolean) {
    super()
    this.text = text
    this.isBlock = isBlock
  }

  override eq(other: GhostText) {
    return other.text === this.text && other.isBlock === this.isBlock
  }

  override toDOM(view: EditorView) {
    const { ownerDocument } = view.dom
    const element = ownerDocument.createElement(this.isBlock ? "div" : "span")
    element.className = "cm-code-suggestion"
    element.dataset.slot = "code-editor-suggestion"
    // It's announced as it comes, once.
    element.setAttribute("aria-hidden", "true")
    element.textContent = this.text
    // A finger has no Tab.
    element.addEventListener("pointerdown", (event) => {
      event.preventDefault()
      accept(view)
    })
    return element
  }

  override get estimatedHeight() {
    return -1
  }

  override get lineBreaks() {
    return 0
  }

  override ignoreEvent() {
    return true
  }
}

function draw(found: Suggestion | null): DecorationSet {
  if (!found) return Decoration.none
  const [first = "", ...rest] = found.text.split("\n")
  const ranges: Range<Decoration>[] = []
  if (first) {
    ranges.push(
      Decoration.widget({ widget: new GhostText(first, false), side: 1 }).range(
        found.at
      )
    )
  }
  if (rest.length > 0) {
    ranges.push(
      Decoration.widget({
        widget: new GhostText(rest.join("\n"), true),
        block: true,
        side: 1,
      }).range(found.at)
    )
  }
  return Decoration.set(ranges, true)
}

// MARK: Taking it

function insert(view: EditorView, text: string) {
  const current = view.state.field(suggestion, false)
  if (!current || view.state.readOnly) return false
  view.dispatch({
    changes: { from: current.at, insert: text },
    selection: { anchor: current.at + text.length },
    scrollIntoView: true,
    userEvent: "input.suggest",
  })
  return true
}

const accept: Command = (view) =>
  insert(view, view.state.field(suggestion, false)?.text ?? "")

const acceptWord: Command = (view) => {
  const { text } = view.state.field(suggestion, false) ?? {}
  return text
    ? insert(view, /^\s*(?:[\p{L}\p{N}_$]+|\S)/u.exec(text)?.[0] ?? text)
    : false
}

const dismiss: Command = (view) => {
  if (!view.state.field(suggestion, false)) return false
  view.dispatch({ effects: suggest.of(null) })
  return true
}

// MARK: Asking

/** How long typing rests before a suggestion is asked for. */
const DELAY = 300

function asker(
  engine: CodeEditorEngine,
  getSuggestion: () => SuggestCode,
  delay: number
) {
  return ViewPlugin.define((view) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let request: AbortController | null = null
    const stop = () => {
      clearTimeout(timer)
      request?.abort()
      request = null
    }
    const ask = async () => {
      const { state } = view
      const { main, ranges } = state.selection
      if (
        !view.hasFocus ||
        !main.empty ||
        ranges.length > 1 ||
        state.readOnly
      ) {
        return
      }
      const controller = new AbortController()
      request = controller
      const { signal } = controller
      const at = main.head
      const line = state.doc.lineAt(at)
      let text: string | null | undefined
      try {
        text = await getSuggestion()({
          before: state.sliceDoc(0, at),
          after: state.sliceDoc(at),
          position: { line: line.number, column: at - line.from + 1 },
          filename: engine.document.filename,
          language: engine.getLanguage().label,
          signal,
        })
      } catch (error) {
        // Turned down on purpose, by a key. Anything else is the app's to hear.
        if (!signal.aborted) throw error
      }
      if (signal.aborted || !text) return
      view.dispatch({
        effects: [
          suggest.of({ at, text: text.replaceAll("\r\n", "\n") }),
          EditorView.announce.of(`Suggestion: ${text}. Press Tab to take it.`),
        ],
      })
    }
    const wait = (time: number) => {
      stop()
      timer = setTimeout(() => void ask(), time)
    }
    askers.set(view, () => wait(0))
    return {
      update: (update: ViewUpdate) => {
        const { transactions, docChanged, selectionSet, state } = update
        const shown = state.field(suggestion, false)
        // One thing offered at a time: the list of names gives way, unless
        // it's asked for by its key.
        const isNew = shown !== update.startState.field(suggestion, false)
        if (shown && isNew && completionStatus(state)) {
          queueMicrotask(() => closeCompletion(view))
        }
        if (docChanged) {
          const isTyped = transactions.some(
            (transaction) =>
              transaction.isUserEvent("input") ||
              transaction.isUserEvent("delete")
          )
          // Typed through it: what is left still stands.
          if (shown) return
          if (isTyped) wait(delay)
          else stop()
        } else if (selectionSet) stop()
      },
      destroy: () => {
        stop()
        askers.delete(view)
      },
    }
  })
}

const askers = new WeakMap<EditorView, () => void>()

/** Asks at once, for a key or a button of the app's. */
const askNow: Command = (view) => {
  const ask = askers.get(view)
  ask?.()
  return ask !== undefined
}

const suggestionKeys: Extension = Prec.highest(
  keymap.of([
    { key: "Tab", run: accept },
    { key: "Escape", run: dismiss },
    {
      mac: "Cmd-ArrowRight",
      win: "Ctrl-ArrowRight",
      linux: "Ctrl-ArrowRight",
      run: acceptWord,
    },
    { key: "Alt-\\", run: askNow },
  ])
)

/** Suggests as someone types, until what it returns is called. */
function showSuggestions(
  engine: CodeEditorEngine,
  getSuggestion: () => SuggestCode,
  delay = DELAY
) {
  return engine.extend([
    suggestion,
    suggestionKeys,
    asker(engine, getSuggestion, delay),
  ])
}

export { readTyped, showSuggestions }
