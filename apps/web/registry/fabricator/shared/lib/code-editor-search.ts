// Find and replace on the engine's search, without its panel: the bar is ours.
// The matches are counted here, a slice at a time: a key in the bar takes as
// long in a long file as in a short one.

import {
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  openSearchPanel,
  replaceAll,
  replaceNext,
  search,
  searchPanelOpen,
  SearchQuery,
  selectMatches,
  setSearchQuery,
} from "@codemirror/search"
import {
  type ChangeDesc,
  CharCategory,
  type EditorState,
  type Extension,
  StateEffect,
  StateField,
} from "@codemirror/state"
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view"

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

// MARK: Matches

type Match = { from: number; to: number }

/** Characters looked through at once: well under a millisecond's work. */
const WINDOW = 8192

/** What the engine reads several lines at a time for, by its own test. */
const SPANS_LINES = /\\[sWDnr]|\n|\r|\[\^/

const isAscii = (text: string) => !/[^\t\n\r -~]/.test(text)

/** Where plain text is in a stretch of whole lines, as the engine finds it. */
function findPlain(
  state: EditorState,
  query: SearchQuery,
  from: number,
  text: string
) {
  const [needle, haystack] = query.caseSensitive
    ? [query.search, text]
    : [query.search.toLowerCase(), text.toLowerCase()]
  const categorize = state.charCategorizer(state.selection.main.head)
  const isWord = (index: number) =>
    index >= 0 &&
    index < text.length &&
    categorize(text.charAt(index)) === CharCategory.Word
  const isEdge = (index: number) => !isWord(index - 1) || !isWord(index)
  const found: Match[] = []
  let at = haystack.indexOf(needle)
  while (at !== -1) {
    const end = at + needle.length
    const match = { from: from + at, to: from + end }
    const isMatch =
      (!query.wholeWord || (isEdge(at) && isEdge(end))) &&
      (!query.test || query.test(query.search, state, match.from, match.to))
    if (isMatch) found.push(match)
    at = haystack.indexOf(needle, isMatch ? end : at + 1)
  }
  return found
}

/** All matches from the top, some at a time. In between is a place to stop. */
function* findMatches(
  state: EditorState,
  query: SearchQuery
): Generator<readonly Match[], void> {
  const { doc } = state
  function* readCursor(from: number, to: number) {
    const cursor = query.getCursor(state, from, to)
    let found: Match[] = []
    for (let next = cursor.next(); !next.done; next = cursor.next()) {
      const { from: start, to: end } = next.value
      // A pattern may match nothing at every place, which finds nothing.
      if (end > start) found.push({ from: start, to: end })
      if (found.length < 200) continue
      yield found
      found = []
    }
    yield found
  }
  if (
    query.regexp ? SPANS_LINES.test(query.search) : query.search.includes("\n")
  ) {
    yield* readCursor(0, doc.length)
    return
  }
  const isPlain = !query.regexp && isAscii(query.search)
  for (let from = 0; from <= doc.length;) {
    const { to } = doc.lineAt(Math.min(doc.length, from + WINDOW))
    if (isPlain) {
      const text = doc.sliceString(from, to)
      // Letters with accents match their plain ones, which only the engine knows.
      const isSimple = isAscii(text)
      let at = from
      for (const line of isSimple ? [text] : text.split("\n")) {
        if (isSimple || isAscii(line)) yield findPlain(state, query, at, line)
        else yield* readCursor(at, at + line.length)
        at += line.length + 1
      }
    } else {
      yield* readCursor(from, to)
    }
    from = to + 1
  }
}

/** Milliseconds of looking before the page gets a turn. */
const SLICE = 8
/** How long the text rests before it is looked through again. */
const PAUSE = 120

const isSearching = (state: EditorState) => {
  const query = getSearchQuery(state)
  return searchPanelOpen(state) && query.valid && query.search !== ""
}

/** Told when the matches were found anew, or only the caret moved among them. */
type SearchListener = (isFoundAnew: boolean) => void

/** The matches of the search that's on, kept up to date in the background. */
class MatchFinder {
  readonly listeners = new Set<SearchListener>()
  private matches: readonly Match[] = []
  /** What was typed since they were found. */
  private since: ChangeDesc | null = null
  private isCapped = false
  /** The search or the text has changed since, and is being looked through. */
  private isStale = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private view: EditorView

  constructor(view: EditorView) {
    this.view = view
  }

  update(update: ViewUpdate) {
    const { startState, state } = update
    if (
      getSearchQuery(startState) !== getSearchQuery(state) ||
      searchPanelOpen(startState) !== searchPanelOpen(state)
    ) {
      this.wait(0)
    } else if (update.docChanged && isSearching(state)) {
      this.since =
        this.since?.composeDesc(update.changes) ?? update.changes.desc
      const isReplaced = update.transactions.some((transaction) =>
        transaction.isUserEvent("input.replace")
      )
      this.wait(isReplaced ? 0 : PAUSE)
    }
    if (update.selectionSet && !this.isStale) this.tell(false)
  }

  private wait(pause: number) {
    clearTimeout(this.timer)
    this.isStale = true
    this.timer = setTimeout(() => this.find(), pause)
  }

  private tell(isFoundAnew: boolean) {
    for (const listener of this.listeners) listener(isFoundAnew)
  }

  /**
   * Looks from the top. The first match from `origin` on, or else the first of
   * all, is given to `reach` as soon as it's known.
   */
  find(origin = 0, reach?: (match: Match) => void) {
    clearTimeout(this.timer)
    this.isStale = true
    const { state } = this.view
    const found: Match[] = []
    let isReached = !reach
    const go = (match: Match | undefined) => {
      isReached = true
      // The person has gone on by themselves.
      if (match && this.view.state.selection.eq(state.selection)) reach?.(match)
    }
    const finish = (isCapped: boolean) => {
      this.matches = found
      this.since = null
      this.isCapped = isCapped
      this.isStale = false
      if (!isReached) {
        const query = getSearchQuery(state)
        const next = isCapped ? query.getCursor(state, origin).next() : null
        go(next && !next.done ? next.value : found[0])
      }
      this.tell(true)
    }
    if (!isSearching(state)) return finish(false)
    const steps = findMatches(state, getSearchQuery(state))
    const run = () => {
      const end = performance.now() + SLICE
      while (performance.now() < end) {
        const { done, value } = steps.next()
        if (done) return finish(false)
        for (const match of value) found.push(match)
        if (!isReached) {
          const match = value.find(({ from }) => from >= origin)
          if (match) go(match)
        }
        if (found.length >= COUNT_LIMIT) {
          found.length = COUNT_LIMIT
          return finish(true)
        }
      }
      this.timer = setTimeout(run)
    }
    run()
  }

  /** Where they are now, or null when there are more than `limit`. */
  read(limit: number): readonly Match[] | null {
    const { matches, since } = this
    if (matches.length > limit) return null
    if (!since) return matches
    return matches.map(({ from, to }) => ({
      from: since.mapPos(from, 1),
      to: since.mapPos(to, -1),
    }))
  }

  getResult(): CodeSearchResult {
    const { state } = this.view
    const query = getSearchQuery(state)
    if (!query.search) return NO_RESULT
    if (!query.valid) return { ...NO_RESULT, isInvalid: true }
    const { matches, isCapped } = this
    return {
      count: matches.length,
      index: this.findIndex(state.selection.main),
      isCapped,
      isInvalid: false,
    }
  }

  /** Whether it's known that nothing is found: looking again would find the same. */
  get isEmpty() {
    return !this.isStale && this.matches.length === 0
  }

  private findIndex({ from, to }: Match) {
    let low = 0
    let high = this.matches.length
    while (low < high) {
      const middle = (low + high) >> 1
      if ((this.matches[middle]?.from ?? 0) < from) low = middle + 1
      else high = middle
    }
    const match = this.matches[low]
    return match?.from === from && match.to === to ? low : null
  }

  destroy() {
    clearTimeout(this.timer)
  }
}

const matchFinder = ViewPlugin.fromClass(MatchFinder)

/** The matches on the text, or null when there are more than `limit`. */
const readMatches = (view: EditorView, limit: number) =>
  view.plugin(matchFinder)?.read(limit) ?? null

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
  matchFinder,
]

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
  /** What was found the last time all of the text was looked through. */
  getResult: () => CodeSearchResult
  /** Called when that changes, until what it returns is called. */
  watch: (listener: SearchListener) => () => void
}

function createSearch(view: EditorView): CodeEditorSearch {
  let last: CodeSearch = { text: "" }
  const finder = view.plugin(matchFinder)
  const apply = () => {
    const hasScope = view.state.field(searchScope) !== null
    view.dispatch({ effects: setSearchQuery.of(toQuery(last, hasScope)) })
  }
  const step = (run: (target: EditorView) => boolean) => () => {
    if (!finder?.isEmpty) run(view)
  }
  return {
    set: (next, from) => {
      last = next
      openSearchPanel(view)
      apply()
      if (from === undefined || !next.text) return finder?.find()
      finder?.find(from, (match) =>
        view.dispatch({
          selection: { anchor: match.from, head: match.to },
          effects: scrollToPlace(view, match.from),
          userEvent: "select.search",
        })
      )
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
      finder?.find()
    },
    clear: () => {
      view.dispatch({ effects: setScope.of(null) })
      closeSearchPanel(view)
    },
    next: step(findNext),
    previous: step(findPrevious),
    replace: step(replaceNext),
    replaceAll: step(replaceAll),
    selectAll: step(selectMatches),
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
    getResult: () => finder?.getResult() ?? NO_RESULT,
    watch: (listener) => {
      finder?.listeners.add(listener)
      return () => {
        finder?.listeners.delete(listener)
      }
    },
  }
}

export {
  codeSearch,
  createSearch,
  findMatches,
  NO_RESULT,
  readMatches,
  toQuery,
}
export type { CodeEditorSearch, CodeSearch, CodeSearchResult }
