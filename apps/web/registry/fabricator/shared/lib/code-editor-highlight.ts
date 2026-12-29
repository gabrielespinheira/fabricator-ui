// Colours on the code: where the tokens come from, and the marks they become.
// A file is read by one of three readers. The engine's grammars read it as a
// tree; a grammar the app brings (TextMate's, through Shiki) reads it line by
// line; Syntax Highlight's own reads the few small formats left. Only the lines
// near the screen become elements.

import { syntaxTree } from "@codemirror/language"
import {
  type EditorState,
  Facet,
  type Range,
  StateEffect,
  type Text,
  type Transaction,
} from "@codemirror/state"
import {
  Decoration,
  type DecorationSet,
  type EditorView,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view"
import type { Highlighter } from "@lezer/highlight"

import { type CodeToken, readTreeTokens } from "./code-editor-tokens"
import { highlightCode } from "./syntax-highlight-model"

/** Reads a language line by line, for one the editor has no grammar for. */
type CodeLineReader = {
  /** What the first line starts from. Never looked into, only compared. */
  start: unknown
  /** A line's tokens, at offsets into the line, and what the next one starts from. */
  read: (
    line: string,
    state: unknown
  ) => { tokens: readonly CodeToken[]; next: unknown }
  /** Whether two states read what follows alike. */
  isSame: (a: unknown, b: unknown) => boolean
}

type CodeHighlighter = {
  /** Whether it reads this language. The editor's own grammars do the others. */
  reads: (language: string) => boolean
  load: (language: string) => Promise<CodeLineReader>
}

/** The file's tokens as far as they're read, kept up to date as it changes. */
type TokenSource = {
  read: (state: EditorState, from: number, to: number) => readonly CodeToken[]
  /** Whether tokens on screen may have changed for another reason than an edit. */
  update: (update: ViewUpdate) => boolean
  destroy?: () => void
}

type TokenSourceFactory = (view: EditorView) => TokenSource

/** More was read in the background: the colours are drawn again. */
const tokensRead = StateEffect.define<null>()

const hasReadMore = (transactions: readonly Transaction[]) =>
  transactions.some(({ effects }) =>
    effects.some((effect) => effect.is(tokensRead))
  )

// MARK: Readers

/** The engine's grammars. The engine itself reads on in the background. */
function treeTokens(
  language: string,
  highlighters: readonly Highlighter[]
): TokenSourceFactory {
  return () => ({
    read: (state, from, to) =>
      readTreeTokens(
        {
          tree: syntaxTree(state),
          slice: (start, end) => state.sliceDoc(start, end),
          language,
          highlighters,
        },
        from,
        to
      ),
    update: (update) =>
      syntaxTree(update.startState) !== syntaxTree(update.state),
  })
}

/** Milliseconds of reading before the page gets a turn, and of that turn. */
const READ_SLICE = 8
const READ_PAUSE = 30

type ReadLine = { text: string; tokens: readonly CodeToken[]; next: unknown }

/**
 * A line reader's tokens, from the first line down. After an edit it reads on
 * from there, until a line ends as it did before: the ones below it stand.
 */
class LineTokens implements TokenSource {
  private lines: ReadLine[] = []
  /** Lines from before the last edits, still to be reached, from `start` on. */
  private below: { start: number; lines: ReadLine[] } = { start: 0, lines: [] }
  private timer: ReturnType<typeof setTimeout> | undefined
  private view: EditorView
  private reader: CodeLineReader

  constructor(view: EditorView, reader: CodeLineReader) {
    this.view = view
    this.reader = reader

    // What the first screen shows is read before it is drawn.
    this.readTo(view.state.doc, 200, performance.now() + 50)
    this.readOnLater()
  }

  private readTo(doc: Text, target: number, deadline: number) {
    const { reader, below } = this
    const last = Math.min(target, doc.lines)
    if (this.lines.length >= last) return
    const iterator = doc.iterLines(this.lines.length + 1)
    while (this.lines.length < last && performance.now() < deadline) {
      const text: string = iterator.next().value
      const state = this.lines.at(-1)?.next ?? reader.start
      const { tokens, next } = reader.read(text, state)
      this.lines.push({ text, tokens, next })
      const index = this.lines.length - below.start
      const before = below.lines[index]
      if (before?.text === text && reader.isSame(before.next, next)) {
        this.lines = this.lines.concat(below.lines.slice(index + 1))
        this.below = { start: 0, lines: [] }
        this.readTo(doc, target, deadline)
        return
      }
    }
  }

  private readOnLater() {
    if (this.lines.length >= this.view.state.doc.lines) return
    this.timer ??= setTimeout(() => {
      this.timer = undefined
      const { doc } = this.view.state
      this.readTo(doc, doc.lines, performance.now() + READ_SLICE)
      this.view.dispatch({ effects: tokensRead.of(null) })
    }, READ_PAUSE)
  }

  read(state: EditorState, from: number, to: number) {
    const tokens: CodeToken[] = []
    const last = state.doc.lineAt(to).number
    let { number, from: at } = state.doc.lineAt(from)
    for (; number <= last; number += 1) {
      // One not reached yet keeps its last colours, rather than none.
      const line =
        this.lines[number - 1] ?? this.below.lines[number - this.below.start]
      const { length } = state.doc.line(number)
      for (const token of line?.tokens ?? []) {
        if (token.from >= length) break
        tokens.push({
          ...token,
          from: at + token.from,
          to: at + Math.min(length, token.to),
        })
      }
      at += length + 1
    }
    return tokens
  }

  update({ docChanged, changes, startState, state, ...update }: ViewUpdate) {
    const { doc } = state
    if (docChanged) {
      let first = doc.lines
      let last = 1
      changes.iterChangedRanges((_fromA, _toA, fromB, toB) => {
        first = Math.min(first, doc.lineAt(fromB).number)
        last = Math.max(last, doc.lineAt(toB).number)
      })
      const added = doc.lines - startState.doc.lines
      const lastBefore = last - added
      const { below, lines } = this
      const skipped = Math.max(0, lastBefore + 1 - below.start)
      this.below =
        lines.length > lastBefore
          ? { start: last + 1, lines: lines.slice(lastBefore) }
          : {
              start: below.start + skipped + added,
              lines: below.lines.slice(skipped),
            }
      this.lines = lines.slice(0, first - 1)
    }
    const count = this.lines.length
    const target = doc.lineAt(update.view.viewport.to).number
    this.readTo(doc, target, performance.now() + READ_SLICE)
    this.readOnLater()
    return this.lines.length !== count || hasReadMore(update.transactions)
  }

  destroy() {
    clearTimeout(this.timer)
  }
}

const lineTokens =
  (reader: CodeLineReader): TokenSourceFactory =>
  (view) =>
    new LineTokens(view, reader)

/** Above this, Syntax Highlight's reader waits for typing to pause. */
const INSTANT_LENGTH = 20_000
/** Above this, it would hold the page up: the text stays plain. */
const PRISM_LIMIT = 400_000
const SETTLE_MS = 200

/** Syntax Highlight's own grammars, which read the whole text each time. */
function prismTokens(language: string): TokenSourceFactory {
  return (view) => {
    let doc: Text | null = null
    let tokens: CodeToken[] = []
    let timer: ReturnType<typeof setTimeout> | undefined
    const readAll = (next: Text) => {
      doc = next
      tokens = []
      if (next.length > PRISM_LIMIT) return
      let at = 0
      for (const line of highlightCode(`${next.toString()}\n`, language)) {
        for (const { content, kind, isStrong, isEmphasis } of line.tokens) {
          const to = at + content.length
          if (kind !== "plain" || isStrong || isEmphasis) {
            tokens.push({ from: at, to, kind, isStrong, isEmphasis })
          }
          at = to
        }
        at += 1
      }
    }
    readAll(view.state.doc)
    return {
      read: (_state, from, to) =>
        tokens.filter((token) => token.to > from && token.from < to),
      update: (update) => {
        if (update.docChanged) {
          if (update.state.doc.length < INSTANT_LENGTH) {
            readAll(update.state.doc)
            return true
          }
          tokens = tokens.flatMap((token) => {
            const from = update.changes.mapPos(token.from, 1)
            const to = update.changes.mapPos(token.to, -1)
            return to > from ? [{ ...token, from, to }] : []
          })
          clearTimeout(timer)
          timer = setTimeout(() => {
            readAll(view.state.doc)
            view.dispatch({ effects: tokensRead.of(null) })
          }, SETTLE_MS)
        }
        return hasReadMore(update.transactions) && doc === update.state.doc
      },
      destroy: () => clearTimeout(timer),
    }
  }
}

// MARK: Painting

/** The class a token is drawn with; empty for plain text. */
type GetTokenClass = (token: Omit<CodeToken, "from" | "to">) => string

const tokenSource = Facet.define<TokenSourceFactory, TokenSourceFactory | null>(
  {
    combine: (values) => values[0] ?? null,
  }
)

const tokenClass = Facet.define<GetTokenClass, GetTokenClass>({
  combine: (values) => values[0] ?? (({ kind }) => `code-token-${kind}`),
})

class Painter {
  decorations: DecorationSet
  source: TokenSource | null
  private marks = new Map<string, Decoration>()

  constructor(view: EditorView) {
    this.source = view.state.facet(tokenSource)?.(view) ?? null
    this.decorations = this.paint(view)
  }

  update(update: ViewUpdate) {
    const { state, startState, view } = update
    let isStale = update.docChanged || update.viewportChanged
    if (state.facet(tokenSource) !== startState.facet(tokenSource)) {
      this.source?.destroy?.()
      this.source = state.facet(tokenSource)?.(view) ?? null
      isStale = true
    } else if (this.source?.update(update)) {
      isStale = true
    }
    if (state.facet(tokenClass) !== startState.facet(tokenClass)) {
      this.marks.clear()
      isStale = true
    }
    if (isStale) this.decorations = this.paint(view)
  }

  private getMark(token: CodeToken, getClass: GetTokenClass) {
    const key = `${token.kind}${token.isStrong ? "!" : ""}${token.isEmphasis ? "/" : ""}`
    let mark = this.marks.get(key)
    if (!mark) {
      mark = Decoration.mark({
        class: getClass(token),
        attributes: { "data-token": token.kind },
      })
      this.marks.set(key, mark)
    }
    return mark
  }

  private paint({ state, visibleRanges }: EditorView) {
    if (!this.source) return Decoration.none
    const getClass = state.facet(tokenClass)
    const ranges: Range<Decoration>[] = []
    for (const { from, to } of visibleRanges) {
      for (const token of this.source.read(state, from, to)) {
        const start = Math.max(from, token.from)
        const end = Math.min(to, token.to)
        if (end > start)
          ranges.push(this.getMark(token, getClass).range(start, end))
      }
    }
    return Decoration.set(ranges)
  }

  destroy() {
    this.source?.destroy?.()
  }
}

const painter = ViewPlugin.fromClass(Painter, {
  decorations: (plugin) => plugin.decorations,
})

/** The tokens between two offsets, for the minimap and the sticky lines. */
function readTokens(view: EditorView, from: number, to: number) {
  return view.plugin(painter)?.source?.read(view.state, from, to) ?? []
}

export {
  lineTokens,
  painter,
  prismTokens,
  readTokens,
  tokenClass,
  tokenSource,
  treeTokens,
}
export type {
  CodeHighlighter,
  CodeLineReader,
  GetTokenClass,
  TokenSource,
  TokenSourceFactory,
}
