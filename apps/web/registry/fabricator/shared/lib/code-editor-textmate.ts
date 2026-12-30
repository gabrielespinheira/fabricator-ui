// Shiki's TextMate grammars for the Code Editor: any language VS Code has, in
// the editor's own colours. It takes the grammars and leaves the themes: each
// scope becomes one of Syntax Highlight's kinds. Shiki is the app's to install
// and to load.

import type { CodeHighlighter } from "./code-editor-highlight"
import type { CodeToken } from "./code-editor-tokens"
import { getNameKind, type SyntaxTokenKind } from "./syntax-language-model"

/** The part of a TextMate grammar this reads with. */
type TextMateGrammar = {
  tokenizeLine: (
    line: string,
    state: never,
    timeLimit?: number
  ) => {
    tokens: { startIndex: number; endIndex: number; scopes: string[] }[]
    ruleStack: unknown
    stoppedEarly?: boolean
  }
}

/** A highlighter from `shiki/core`, `createHighlighter` or a bundle of yours. */
type TextMateHighlighter = {
  getLanguage: (name: string) => unknown
  loadLanguage: (...names: never[]) => Promise<void>
  getLoadedLanguages: () => string[]
}

type TextMateOptions = {
  /** Default: the ones the editor has no grammar for. */
  languages?: readonly string[]
}

const DEFAULT_LANGUAGES = ["svelte", "astro", "prisma", "fish"]

/** Scopes from the most telling to the least; the first match is the kind. */
const SCOPES: readonly (readonly [SyntaxTokenKind, RegExp])[] = [
  ["comment", /^(?:comment|punctuation\.definition\.comment)/],
  ["regex", /^string\.regexp/],
  ["property", /^(?:support\.type\.property-name|meta\.object-literal\.key)/],
  ["string", /^(?:string|punctuation\.definition\.string|constant\.character)/],
  ["constant", /^(?:constant|support\.constant)/],
  ["tag", /^entity\.(?:name\.tag|other\.attribute-name\.(?:class|id|pseudo))/],
  [
    "variable",
    /^(?:punctuation\.definition\.variable|variable\.(?:other|language))\..*(?:fish|shell)$/,
  ],
  ["attribute", /^entity\.other\.attribute-name/],
  [
    "function",
    /^(?:entity\.name\.function|support\.function|meta\.function-call)/,
  ],
  [
    "type",
    /^(?:entity\.name\.(?:type|class|namespace)|entity\.other\.inherited-class|support\.(?:type|class)|storage\.type\.(?:primitive|prisma))/,
  ],
  [
    "operator",
    /^(?:keyword\.operator(?!\.(?:new|expression|word|logical\.python))|storage\.type\.function\.arrow)/,
  ],
  ["keyword", /^(?:keyword|storage|variable\.language)/],
  ["heading", /^(?:markup\.heading|entity\.name\.section)/],
  ["link", /^markup\.underline\.link/],
  ["inserted", /^markup\.inserted/],
  ["deleted", /^markup\.deleted/],
  ["punctuation", /^(?:punctuation|meta\.brace)/],
]

function getScopeKind(scopes: readonly string[]): SyntaxTokenKind | null {
  // The innermost scope that says anything.
  for (let index = scopes.length - 1; index >= 0; index -= 1) {
    const scope = scopes[index] ?? ""
    // Code inside a string's `${}` or a tag's `{}` is code again.
    if (/^(?:meta\.(?:embedded|template\.expression)|source\.)/.test(scope)) {
      return null
    }
    const kind = SCOPES.find(([, pattern]) => pattern.test(scope))?.[0]
    if (kind) return kind
  }
  return null
}

/** Longest line that is read; a minified file's stay plain. */
const LINE_LIMIT = 20_000
/** Milliseconds for one line, as VS Code allows. */
const TIME_LIMIT = 500

/**
 * Reads languages with Shiki's grammars in the editor:
 * `<CodeEditor highlighter={createTextMateHighlighter(shiki)}>`. Give it the
 * highlighter or a promise of one, so it can load when a file needs it.
 */
function createTextMateHighlighter(
  shiki: TextMateHighlighter | (() => Promise<TextMateHighlighter>),
  { languages = DEFAULT_LANGUAGES }: TextMateOptions = {}
): CodeHighlighter {
  let loaded: Promise<TextMateHighlighter> | null = null
  const getShiki = () => {
    loaded ??= typeof shiki === "function" ? shiki() : Promise.resolve(shiki)
    return loaded
  }
  const names = new Set(languages)
  return {
    reads: (language) => names.has(language),
    load: async (language) => {
      const highlighter = await getShiki()
      if (!highlighter.getLoadedLanguages().includes(language)) {
        await highlighter.loadLanguage(language as never)
      }
      const grammar = highlighter.getLanguage(language) as TextMateGrammar
      return {
        start: null,
        isSame: (a, b) => a === b || (isStack(a) && isStack(b) && a.equals(b)),
        read: (line, state) => {
          if (line.length > LINE_LIMIT) return { tokens: [], next: state }
          const readLine = () =>
            grammar.tokenizeLine(line, state as never, TIME_LIMIT)
          let result = readLine()
          // A grammar compiles its patterns as it first meets them, which can
          // use up the time and leave every later line in the wrong state.
          if (result.stoppedEarly) result = readLine()
          const { tokens, ruleStack } = result
          return {
            next: ruleStack,
            tokens: tokens.flatMap(({ startIndex, endIndex, scopes }) =>
              getTokens(
                line,
                startIndex,
                Math.min(line.length, endIndex),
                scopes
              )
            ),
          }
        },
      }
    },
  }
}

type RuleStack = { equals: (other: RuleStack) => boolean }

function isStack(value: unknown): value is RuleStack {
  return typeof value === "object" && value !== null && "equals" in value
}

function getTokens(
  line: string,
  from: number,
  to: number,
  scopes: readonly string[]
): CodeToken[] {
  const text = line.slice(from, to)
  if (text.trim() === "") return []
  const style = {
    from,
    to,
    isStrong: scopes.some((scope) => scope.startsWith("markup.bold")),
    isEmphasis: scopes.some((scope) => scope.startsWith("markup.italic")),
  }
  const kind = getScopeKind(scopes)
  if (kind) return [{ ...style, kind }]
  // A bare capitalised name is a type, as in Syntax Highlight.
  if (/^[A-Z]\w*$/.test(text)) return [{ ...style, kind: getNameKind(text) }]
  return style.isStrong || style.isEmphasis ? [{ ...style, kind: "plain" }] : []
}

export { createTextMateHighlighter }
export type { TextMateHighlighter, TextMateOptions }
