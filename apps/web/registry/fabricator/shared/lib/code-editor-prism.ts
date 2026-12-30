// Syntax Highlight's own grammars, for the few languages the engine has none
// for: GraphQL, a Makefile, a diff. Prism's come with them, so this loads when a
// file needs it and no other page pays for it.

import type { ChangeDesc, Text } from "@codemirror/state"

import {
  hasReadMore,
  type TokenSourceFactory,
  tokensRead,
} from "./code-editor-highlight"
import type { CodeToken } from "./code-editor-tokens"
import { highlightCode } from "./syntax-highlight-model"

/** Above this, the reader waits for typing to pause. */
const INSTANT_LENGTH = 20_000
/** Above this, it would hold the page up: the text stays plain. */
const PRISM_LIMIT = 400_000
const SETTLE_MS = 200

function readAll(doc: Text, language: string) {
  const tokens: CodeToken[] = []
  if (doc.length > PRISM_LIMIT) return tokens
  let at = 0
  for (const line of highlightCode(`${doc.toString()}\n`, language)) {
    for (const { content, kind, isStrong, isEmphasis } of line.tokens) {
      const to = at + content.length
      if (kind !== "plain" || isStrong || isEmphasis) {
        tokens.push({ from: at, to, kind, isStrong, isEmphasis })
      }
      at = to
    }
    at += 1
  }
  return tokens
}

/** The tokens that touch a stretch. They're in order, so it looks where it starts. */
function findTokens(tokens: readonly CodeToken[], from: number, to: number) {
  let low = 0
  let high = tokens.length
  while (low < high) {
    const middle = (low + high) >> 1
    if ((tokens[middle]?.to ?? 0) <= from) low = middle + 1
    else high = middle
  }
  let end = low
  while (end < tokens.length && (tokens[end]?.from ?? to) < to) end += 1
  return tokens.slice(low, end)
}

/** Reads the whole text each time, and moves what it read with the edits since. */
function prismTokens(language: string): TokenSourceFactory {
  return (view) => {
    let { doc } = view.state
    let tokens = readAll(doc, language)
    /** The edits since `tokens` was read, and the way back to it. */
    let since: { changes: ChangeDesc; back: ChangeDesc } | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const readAgain = (next: Text) => {
      doc = next
      since = null
      tokens = readAll(next, language)
    }
    return {
      read: (_state, from, to) => {
        if (!since) return findTokens(tokens, from, to)
        const { changes, back } = since
        return findTokens(
          tokens,
          back.mapPos(from, -1),
          back.mapPos(to, 1)
        ).flatMap((token) => {
          const start = changes.mapPos(token.from, 1)
          const end = changes.mapPos(token.to, -1)
          return end > start ? [{ ...token, from: start, to: end }] : []
        })
      },
      update: (update) => {
        if (update.docChanged) {
          if (update.state.doc.length < INSTANT_LENGTH) {
            clearTimeout(timer)
            readAgain(update.state.doc)
            return true
          }
          const changes = since
            ? since.changes.composeDesc(update.changes)
            : update.changes.desc
          since = { changes, back: changes.invertedDesc }
          clearTimeout(timer)
          timer = setTimeout(() => {
            readAgain(view.state.doc)
            view.dispatch({ effects: tokensRead.of(null) })
          }, SETTLE_MS)
        }
        return hasReadMore(update.transactions) && doc === update.state.doc
      },
      destroy: () => clearTimeout(timer),
    }
  }
}

export { prismTokens }
