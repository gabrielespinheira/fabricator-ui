// Find and replace on the engine's search, without its panel: the bar is ours.

import {
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  openSearchPanel,
  replaceAll,
  replaceNext,
  search,
  SearchQuery,
  selectMatches,
  setSearchQuery,
} from "@codemirror/search"
import {
  type EditorState,
  type Extension,
  StateEffect,
  StateField,
} from "@codemirror/state"
import type { EditorView } from "@codemirror/view"

import { scrollToPlace, setCovered } from "./code-editor-theme"

type CodeSearch = {
  text: string
  replacement?: string
  matchCase?: boolean
  wholeWord?: boolean
  isRegex?: boolean
}

type CodeSearchResult = {
  count: number
  /** The selected match, from 0, or null when none is. */
  index: number | null
  /** There are more than `count`. */
  isCapped: boolean
  /** A regular expression that can't be read. */
  isInvalid: boolean
}

const NO_RESULT: CodeSearchResult = {
  count: 0,
  index: null,
  isCapped: false,
  isInvalid: false,
}

/** Matches that are counted, as many as VS Code does. */
const COUNT_LIMIT = 19_999

type Scope = { from: number; to: number } | null

const setScope = StateEffect.define<Scope>()

/** The part of the text to look in, or null for all of it. */
const searchScope = StateField.define<Scope>({
  create: () => null,
  update: (scope, transaction) => {
    for (const effect of transaction.effects) {
      if (effect.is(setScope)) return effect.value
    }
    if (!scope || !transaction.docChanged) return scope
    return {
      from: transaction.changes.mapPos(scope.from, -1),
      to: transaction.changes.mapPos(scope.to, 1),
    }
  },
})

const codeSearch: Extension = [
  searchScope,
  search({
    literal: true,
    scrollToMatch: (range, view) => scrollToPlace(view, range.from),
    // It has to be open for the matches to be drawn.
    createPanel: (view) => ({
      dom: view.dom.ownerDocument.createElement("div"),
    }),
  }),
]

function toQuery(given: CodeSearch, hasScope: boolean) {
  return new SearchQuery({
    search: given.text,
    replace: given.replacement ?? "",
    caseSensitive: given.matchCase,
    wholeWord: given.wholeWord,
    regexp: given.isRegex,
    literal: !given.isRegex,
    test: hasScope ? isInScope : undefined,
  })
}

function isInScope(
  _text: string,
  state: EditorState,
  from: number,
  to: number
) {
  const scope = state.field(searchScope, false)
  return !scope || (from >= scope.from && to <= scope.to)
}

function getSearchResult(state: EditorState): CodeSearchResult {
  const query = getSearchQuery(state)
  if (!query.search) return NO_RESULT
  if (!query.valid) return { ...NO_RESULT, isInvalid: true }
  const { from, to } = state.selection.main
  const cursor = query.getCursor(state)
  let count = 0
  let index: number | null = null
  for (let next = cursor.next(); !next.done; next = cursor.next()) {
    const match = next.value
    if (match.from === from && match.to === to) index = count
    // A pattern may match nothing at every place, which finds nothing.
    if (match.to > match.from) count += 1
    if (count >= COUNT_LIMIT)
      return { count, index, isCapped: true, isInvalid: false }
  }
  return { count, index, isCapped: false, isInvalid: false }
}

type CodeEditorSearch = {
  /** Shows the matches, and selects the first one from `from` on. */
  set: (search: CodeSearch, from?: number) => void
  /** Looks in the selected lines only, or everywhere again. */
  setInSelection: (isInSelection: boolean) => void
  clear: () => void
  next: () => void
  previous: () => void
  replace: () => void
  replaceAll: () => void
  selectAll: () => void
  /** How much of the top the bar covers: the code gets as much room over it. */
  cover: (height: number) => void
  /** The words to start with: what's selected, or the last search. */
  getSeed: () => string
  getResult: () => CodeSearchResult
}

function createSearch(view: EditorView): CodeEditorSearch {
  let last: CodeSearch = { text: "" }
  const apply = () => {
    const hasScope = view.state.field(searchScope) !== null
    view.dispatch({ effects: setSearchQuery.of(toQuery(last, hasScope)) })
  }
  return {
    set: (next, from) => {
      last = next
      openSearchPanel(view)
      apply()
      if (from === undefined || !next.text) return
      const query = getSearchQuery(view.state)
      if (!query.valid) return
      const found =
        [query.getCursor(view.state, from), query.getCursor(view.state)]
          .map((cursor) => cursor.next())
          .find((result) => !result.done)?.value ?? null
      if (!found) return
      view.dispatch({
        selection: { anchor: found.from, head: found.to },
        effects: scrollToPlace(view, found.from),
        userEvent: "select.search",
      })
    },
    setInSelection: (isInSelection) => {
      const { main } = view.state.selection
      const { doc } = view.state
      view.dispatch({
        effects: setScope.of(
          isInSelection
            ? { from: doc.lineAt(main.from).from, to: doc.lineAt(main.to).to }
            : null
        ),
      })
      apply()
    },
    clear: () => {
      view.dispatch({ effects: setScope.of(null) })
      closeSearchPanel(view)
    },
    next: () => findNext(view),
    previous: () => findPrevious(view),
    replace: () => replaceNext(view),
    replaceAll: () => replaceAll(view),
    selectAll: () => selectMatches(view),
    cover: (height) => setCovered(view, height),
    getSeed: () => {
      const { state } = view
      const { main } = state.selection
      const selected = state.sliceDoc(
        main.from,
        Math.min(main.to, main.from + 200)
      )
      if (selected && !selected.includes("\n")) return selected
      return last.text
    },
    getResult: () => getSearchResult(view.state),
  }
}

export { codeSearch, createSearch, NO_RESULT }
export type { CodeEditorSearch, CodeSearch, CodeSearchResult }
