// Syntax Highlight's tokenizer: code in, lines of named tokens out. No DOM and
// no React, so the website and React Native draw the same tokens.
//
// Prism's grammars (through refractor) do the reading. Prism names tokens in
// many ways (`class-name`, `attr-name`, `atrule`, …); each becomes one of the
// kinds below, and each kind is one colour in the style map. A project adds a
// language with `registerLanguage(grammar)`, from any of refractor's ~300.

import bash from "refractor/bash"
import c from "refractor/c"
import { refractor, type Syntax } from "refractor/core"
import cpp from "refractor/cpp"
import csharp from "refractor/csharp"
import css from "refractor/css"
import diff from "refractor/diff"
import docker from "refractor/docker"
import go from "refractor/go"
import graphql from "refractor/graphql"
import ignore from "refractor/ignore"
import ini from "refractor/ini"
import java from "refractor/java"
import json from "refractor/json"
import kotlin from "refractor/kotlin"
import lua from "refractor/lua"
import makefile from "refractor/makefile"
import markdown from "refractor/markdown"
import php from "refractor/php"
import python from "refractor/python"
import regex from "refractor/regex"
import ruby from "refractor/ruby"
import rust from "refractor/rust"
import scss from "refractor/scss"
import sql from "refractor/sql"
import swift from "refractor/swift"
import toml from "refractor/toml"
import tsx from "refractor/tsx"
import yaml from "refractor/yaml"

import {
  DIFF_PREFIX,
  getNameKind,
  isTypedLanguage,
  registerLanguageName,
  resolveLanguage,
  type SyntaxLine,
  type SyntaxLineDiff,
  type SyntaxToken,
  type SyntaxTokenKind,
} from "./syntax-language-model"

// What it names things: apart, for the Code Editor, which starts without Prism.
export {
  getCodeLanguage,
  getLanguageFromFilename,
  getLanguageLabel,
  getNameKind,
  isTypedLanguage,
  resolveLanguage,
  SYNTAX_TOKEN_KINDS,
} from "./syntax-language-model"
export type {
  SyntaxLine,
  SyntaxLineDiff,
  SyntaxToken,
  SyntaxTokenKind,
} from "./syntax-language-model"

// The languages every install reads. tsx brings JavaScript, TypeScript, JSX
// and HTML; regex colours the inside of JavaScript's regular expressions.
const BUNDLED_LANGUAGES: Syntax[] = [
  bash,
  c,
  cpp,
  csharp,
  css,
  diff,
  docker,
  go,
  graphql,
  ignore,
  ini,
  java,
  json,
  kotlin,
  lua,
  makefile,
  markdown,
  php,
  python,
  regex,
  ruby,
  rust,
  scss,
  sql,
  swift,
  toml,
  tsx,
  yaml,
]

for (const language of BUNDLED_LANGUAGES) refractor.register(language)

// Names people write in code fences that Prism doesn't know.
refractor.alias({
  bash: ["zsh", "console", "terminal", "shellscript", "env", "dotenv"],
  javascript: ["mjs", "cjs"],
  typescript: ["mts", "cts"],
  json: ["jsonc", "json5"],
  markdown: ["mdx"],
  rust: ["rs"],
  python: ["python3"],
  docker: ["containerfile"],
})

// --- Tokens ------------------------------------------------------------------

// Prism's token names, and the kind each one is. `plain` resets: code inside
// a JSX expression or a template string's `${}` takes its own colours, not the
// tag's or the string's. A name missing here takes its parent's kind.
const PRISM_KINDS: Record<string, SyntaxTokenKind> = {
  comment: "comment",
  prolog: "comment",
  doctype: "comment",
  cdata: "comment",
  shebang: "comment",
  keyword: "keyword",
  atrule: "keyword",
  rule: "keyword",
  important: "keyword",
  directive: "keyword",
  list: "keyword",
  coord: "keyword",
  string: "string",
  char: "string",
  "attr-value": "string",
  "template-string": "string",
  "string-property": "property",
  "code-snippet": "string",
  code: "string",
  number: "constant",
  boolean: "constant",
  constant: "constant",
  symbol: "constant",
  hexcode: "constant",
  unit: "constant",
  entity: "constant",
  color: "constant",
  null: "constant",
  nil: "constant",
  function: "function",
  "function-variable": "function",
  method: "function",
  "class-name": "type",
  builtin: "type",
  namespace: "type",
  "maybe-class-name": "type",
  table: "type",
  tag: "tag",
  selector: "tag",
  "attr-name": "attribute",
  attribute: "attribute",
  property: "property",
  key: "property",
  variable: "variable",
  parameter: "variable",
  regex: "regex",
  "regex-source": "regex",
  operator: "operator",
  punctuation: "punctuation",
  "attr-equals": "punctuation",
  "interpolation-punctuation": "punctuation",
  "script-punctuation": "punctuation",
  inserted: "inserted",
  "inserted-sign": "inserted",
  deleted: "deleted",
  "deleted-sign": "deleted",
  title: "heading",
  url: "link",
  interpolation: "plain",
  script: "plain",
  spread: "plain",
  unchanged: "plain",
}

const STRONG = new Set(["bold", "strong"])
const EMPHASIS = new Set(["italic", "em"])

const NAME = /\b[A-Z][A-Za-z0-9_]*\b/g

type Style = Omit<SyntaxToken, "content">

type Root = ReturnType<typeof refractor.highlight>
type Node = Root["children"][number]

function getStyle(node: Node, parent: Style): Style {
  // A regular expression stays one colour: Prism's regex grammar names every
  // quantifier and class inside it, which reads as noise.
  if (node.type !== "element" || parent.kind === "regex") return parent
  const names = (node.properties.className ?? []) as string[]
  // Markdown's whole table has the name of TOML's `[table]`, which is a type.
  if (names.includes("table") && node.children[0]?.type === "element") {
    return parent
  }
  const kind = names.map((name) => PRISM_KINDS[name]).find(Boolean)
  return {
    kind: kind ?? parent.kind,
    isStrong: parent.isStrong || names.some((name) => STRONG.has(name)),
    isEmphasis: parent.isEmphasis || names.some((name) => EMPHASIS.has(name)),
  }
}

function collectTokens(nodes: Node[], parent: Style, tokens: SyntaxToken[]) {
  for (const node of nodes) {
    if (node.type === "text") {
      tokens.push({ content: node.value, ...parent })
    } else if (node.type === "element") {
      collectTokens(node.children, getStyle(node, parent), tokens)
    }
  }
  return tokens
}

/** Splits plain text into types and constants by their casing. */
function splitNames(token: SyntaxToken): SyntaxToken[] {
  const tokens: SyntaxToken[] = []
  let index = 0
  for (const match of token.content.matchAll(NAME)) {
    const name = match[0]
    if (match.index > index) {
      tokens.push({
        ...token,
        content: token.content.slice(index, match.index),
      })
    }
    tokens.push({ ...token, content: name, kind: getNameKind(name) })
    index = match.index + name.length
  }
  if (index < token.content.length) {
    tokens.push({ ...token, content: token.content.slice(index) })
  }
  return tokens
}

const sameStyle = (a: SyntaxToken, b: SyntaxToken) =>
  a.kind === b.kind &&
  a.isStrong === b.isStrong &&
  a.isEmphasis === b.isEmphasis

function toLines(tokens: SyntaxToken[]): SyntaxLine[] {
  let line: SyntaxLine = { tokens: [], diff: null }
  const lines: SyntaxLine[] = [line]
  for (const token of tokens) {
    token.content.split("\n").forEach((content, index) => {
      if (index > 0) {
        line = { tokens: [], diff: null }
        lines.push(line)
      }
      if (!content) return
      const previous = line.tokens.at(-1)
      // Whitespace looks the same in any colour: it joins the token before
      // it, so a line renders fewer elements.
      const isBlank = !content.trim()
      if (previous && (isBlank || sameStyle(previous, token))) {
        previous.content += content
      } else {
        line.tokens.push({ ...token, content })
      }
    })
  }
  for (const line of lines) {
    const kind = line.tokens[0]?.kind
    if (kind === "inserted" || kind === "deleted") line.diff = kind
  }
  return lines
}

const PLAIN: Style = { kind: "plain", isStrong: false, isEmphasis: false }

/**
 * Code as lines of tokens. One trailing newline is dropped, as a code fence
 * ends with one. An unknown language comes back as plain text. `diff-<name>`
 * marks a diff's lines and colours them in that language.
 */
export function highlightCode(code: string, language?: string | null) {
  const source = code.replace(/\r\n?/g, "\n").replace(/\n$/, "")
  const resolved = resolveLanguage(language)
  if (resolved?.startsWith(DIFF_PREFIX)) {
    return highlightDiff(source, resolved.slice(DIFF_PREFIX.length))
  }
  return tokenize(source, resolved)
}

function tokenize(source: string, resolved: string | null): SyntaxLine[] {
  if (!resolved) return toLines([{ content: source, ...PLAIN }])
  const tokens = collectTokens(
    refractor.highlight(source, resolved).children,
    PLAIN,
    []
  )
  if (!isTypedLanguage(resolved)) return toLines(tokens)
  return toLines(
    tokens.flatMap((token) =>
      token.kind === "plain" ? splitNames(token) : [token]
    )
  )
}

// --- Diffs -------------------------------------------------------------------

// A hunk's header and a file's: `@@ -1,3 +1,3 @@`, `--- a/x`, `+++ b/x`.
const DIFF_HEADER =
  /^(?:@@ .* @@.*|diff --git .*|index \S+|--- \S.*|\+\+\+ \S.*)$/

const DIFF_MARKS: Record<string, SyntaxLineDiff> = {
  "+": "inserted",
  "-": "deleted",
}

const token = (content: string, kind: SyntaxTokenKind): SyntaxToken => ({
  content,
  kind,
  isStrong: false,
  isEmphasis: false,
})

/**
 * A unified diff whose lines keep their own language's colours: the +, - or
 * space in front marks the line, and the rest is read as one piece of code,
 * so a string or a comment that spans lines still reads right.
 */
function highlightDiff(source: string, language: string): SyntaxLine[] {
  const rows = source.split("\n").map((text) => {
    if (DIFF_HEADER.test(text)) return { text, isHeader: true }
    if (text.startsWith("\\")) return { text, isHeader: true }
    const mark = text.charAt(0)
    const hasMark = mark === "+" || mark === "-" || mark === " "
    return {
      text,
      isHeader: false,
      mark: hasMark ? mark : "",
      body: hasMark ? text.slice(1) : text,
    }
  })
  const bodies = rows.flatMap((row) => (row.isHeader ? [] : [row.body ?? ""]))
  const highlighted = tokenize(bodies.join("\n"), language)
  let index = 0
  return rows.map((row) => {
    if (row.isHeader) {
      const kind = row.text.startsWith("\\") ? "comment" : "keyword"
      return { tokens: [token(row.text, kind)], diff: null }
    }
    const line = highlighted[index]
    if (!line) throw new Error(`Diff line ${index} has no highlighted body.`)
    index += 1
    const diff = DIFF_MARKS[row.mark ?? ""] ?? null
    const prefix = row.mark ? [token(row.mark, diff ?? "plain")] : []
    return { tokens: [...prefix, ...line.tokens], diff }
  })
}

// --- Languages ---------------------------------------------------------------

/** Adds a language from refractor, e.g. `registerLanguage(elixir)`. */
export function registerLanguage(syntax: Syntax) {
  refractor.register(syntax)
  // A grammar brings the ones it builds on, and each its other names. The first
  // of the names a grammar goes by is the language's.
  const { languages } = refractor
  const names = Object.keys(languages).filter(
    (name) => typeof languages[name] !== "function"
  )
  for (const name of names) {
    if (resolveLanguage(name)) continue
    const first = names.find((other) => languages[other] === languages[name])
    registerLanguageName(name, first ?? name)
  }
}

// --- Lines -------------------------------------------------------------------

/** One line, or an inclusive range: `[3, 5]` is lines 3, 4 and 5. */
export type SyntaxLineRange = number | readonly [number, number]

/** Line numbers from lines and ranges, in order. */
export function getLineNumbers(
  ranges?: readonly SyntaxLineRange[],
  first = Number.NEGATIVE_INFINITY,
  last = Number.POSITIVE_INFINITY
) {
  const intervals = (ranges ?? [])
    .map((range) => {
      const [a, b] = typeof range === "number" ? [range, range] : range
      return {
        from: Math.max(first, Math.min(a, b)),
        to: Math.min(last, Math.max(a, b)),
      }
    })
    .sort((a, b) => a.from - b.from)
  const numbers = new Set<number>()
  let previous = Number.NEGATIVE_INFINITY
  for (const { from, to } of intervals) {
    for (let line = Math.max(from, previous + 1); line <= to; line += 1)
      numbers.add(line)
    previous = Math.max(previous, to)
  }
  return numbers
}

/**
 * Fixed dimensions for an unwrapped, scrolling code viewer. A row is as tall
 * as the code's own line, which follows the density; `lineHeight` replaces it.
 */
export type SyntaxViewport = { height: number; lineHeight?: number }

export function getSyntaxWindow(
  count: number,
  topLine: number,
  viewport?: Required<SyntaxViewport>
) {
  if (!viewport || !(viewport.lineHeight > 0) || !(viewport.height > 0))
    return { start: 0, end: count }
  const visible = Math.ceil(viewport.height / viewport.lineHeight)
  const first = Math.max(0, Math.min(topLine, count - visible))
  return {
    start: Math.max(0, first - 8),
    end: Math.min(count, first + visible + 9),
  }
}
