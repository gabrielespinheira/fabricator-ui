// The Code Editor's rules as pure functions over text and offsets: what Tab,
// Enter and the comment key change, where the caret is, what Find matches and
// which lines differ from the saved file. The component hands each edit to
// the browser, whose undo history stays in charge.

import {
  highlightCode,
  resolveLanguage,
  type SyntaxLine,
} from "./syntax-highlight-model"

type CodeSelection = { start: number; end: number }

/** One replacement and the selection after it. */
type CodeEdit = {
  start: number
  end: number
  text: string
  selection: CodeSelection
}

type CodeCaret = {
  /** From 1. */
  line: number
  /** From 1, in characters. */
  column: number
  /** Selected characters. */
  selected: number
}

/** `removed` marks the line the missing ones came before, or the last one. */
type CodeLineChange = "added" | "changed" | "removed"

/** Past this, code shows without colours, so typing stays fast. */
const CODE_HIGHLIGHT_LIMIT = 5000

function applyCodeEdit(text: string, edit: CodeEdit) {
  return text.slice(0, edit.start) + edit.text + text.slice(edit.end)
}

/** The whole lines a selection covers, as offsets. */
function getLineRange(text: string, { start, end }: CodeSelection) {
  const from = text.lastIndexOf("\n", start - 1) + 1
  // A selection that ends at a line's start doesn't take that line in.
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end
  const newline = text.indexOf("\n", last)
  return { from, to: newline === -1 ? text.length : newline }
}

function getLeadingSpace(line: string) {
  return /^[\t ]*/.exec(line)?.[0] ?? ""
}

// MARK: Line endings

type CodeLineEnding = "\n" | "\r\n"

/**
 * A file's line ending, or null when it has one line. A file with both kinds
 * takes the one most of its lines have.
 */
function getLineEnding(text: string): CodeLineEnding | null {
  // Nearly every file, and it runs on each keystroke.
  if (!text.includes("\r\n")) return text.includes("\n") ? "\n" : null
  let windows = 0
  let unix = 0
  for (
    let at = text.indexOf("\n");
    at !== -1;
    at = text.indexOf("\n", at + 1)
  ) {
    if (text[at - 1] === "\r") windows += 1
    else unix += 1
  }
  return windows > unix ? "\r\n" : "\n"
}

/** The text as a text area holds it, whose lines only ever end in `\n`. */
function toEditedText(text: string) {
  return text.includes("\r") ? text.replace(/\r\n?/g, "\n") : text
}

/** Edited text as its file has it. */
function toFileText(text: string, ending: CodeLineEnding) {
  return ending === "\n" ? text : text.replaceAll("\n", ending)
}

// MARK: Indenting

/** What one step in is: what the file does already, else `tabSize` spaces. */
function getIndentUnit(text: string, tabSize: number) {
  let smallest = Number.POSITIVE_INFINITY
  // The first lines decide; a long file is indented the same way throughout.
  for (const line of text.split("\n", 200)) {
    if (line.startsWith("\t")) return "\t"
    const { length } = getLeadingSpace(line)
    if (length > 1 && length < line.length)
      smallest = Math.min(smallest, length)
  }
  return " ".repeat(Number.isFinite(smallest) ? smallest : tabSize)
}

/**
 * Rewrites the selected lines. The selection keeps to the text it was on:
 * each end moves with what was added or taken before it.
 */
function getLinesEdit(
  text: string,
  selection: CodeSelection,
  rewrite: (line: string) => { at: number; remove: number; insert: string }
): CodeEdit | null {
  const { from, to } = getLineRange(text, selection)
  const next = { ...selection }
  let offset = from
  const lines = text
    .slice(from, to)
    .split("\n")
    .map((line) => {
      const { at, remove, insert } = rewrite(line)
      const position = offset + at
      const shift = (point: number, isStart: boolean) => {
        if (point < position) return 0
        // The start of a selection stays at the start of what it selects.
        if (point === position && isStart && selection.end > selection.start) {
          return 0
        }
        return insert.length - Math.min(remove, point - position)
      }
      next.start += shift(selection.start, true)
      next.end += shift(selection.end, false)
      offset += line.length + 1
      return line.slice(0, at) + insert + line.slice(at + remove)
    })
    .join("\n")
  if (lines === text.slice(from, to)) return null
  return { start: from, end: to, text: lines, selection: next }
}

/** Tab, and Shift+Tab with `isOutdent`. */
function getIndentEdit(
  text: string,
  selection: CodeSelection,
  unit: string,
  isOutdent = false
): CodeEdit | null {
  const { start, end } = selection
  if (isOutdent) {
    return getLinesEdit(text, selection, (line) => {
      const space = getLeadingSpace(line)
      const remove = space.startsWith("\t")
        ? 1
        : Math.min(unit === "\t" ? 4 : unit.length, space.length)
      return { at: 0, remove, insert: "" }
    })
  }
  if (!text.slice(start, end).includes("\n")) {
    const column = start - (text.lastIndexOf("\n", start - 1) + 1)
    const insert =
      unit === "\t" ? unit : " ".repeat(unit.length - (column % unit.length))
    const caret = start + insert.length
    return { start, end, text: insert, selection: { start: caret, end: caret } }
  }
  return getLinesEdit(text, selection, (line) => ({
    at: 0,
    remove: 0,
    insert: line.trim() === "" ? "" : unit,
  }))
}

const CLOSERS: Record<string, string> = { "{": "}", "(": ")", "[": "]" }

/** Enter: the line's indent, one step more after an opening bracket. */
function getNewlineEdit(
  text: string,
  { start, end }: CodeSelection,
  unit: string
): CodeEdit {
  const line = text.slice(text.lastIndexOf("\n", start - 1) + 1, start)
  const indent = getLeadingSpace(line)
  const opener = line.trimEnd().at(-1) ?? ""
  const closer = CLOSERS[opener]
  const inner = `\n${indent}${closer ? unit : ""}`
  const isPair = closer !== undefined && text[end] === closer
  const caret = start + inner.length
  return {
    start,
    end,
    text: isPair ? `${inner}\n${indent}` : inner,
    selection: { start: caret, end: caret },
  }
}

// MARK: Comments

type CommentSyntax = { open: string; close?: string }

const SLASHES: CommentSyntax = { open: "//" }
const HASH: CommentSyntax = { open: "#" }
const MARKUP: CommentSyntax = { open: "<!--", close: "-->" }

const COMMENTS: Record<string, CommentSyntax> = {
  c: SLASHES,
  cpp: SLASHES,
  csharp: SLASHES,
  css: { open: "/*", close: "*/" },
  dart: SLASHES,
  dockerfile: HASH,
  bash: HASH,
  docker: HASH,
  go: SLASHES,
  graphql: HASH,
  java: SLASHES,
  javascript: SLASHES,
  js: SLASHES,
  jsonc: SLASHES,
  jsx: SLASHES,
  kotlin: SLASHES,
  less: SLASHES,
  lua: { open: "--" },
  markdown: MARKUP,
  markup: MARKUP,
  html: MARKUP,
  xml: MARKUP,
  svg: MARKUP,
  makefile: HASH,
  objectivec: SLASHES,
  php: SLASHES,
  python: HASH,
  r: HASH,
  ruby: HASH,
  rust: SLASHES,
  sass: SLASHES,
  scala: SLASHES,
  scss: SLASHES,
  shell: HASH,
  sql: { open: "--" },
  swift: SLASHES,
  toml: HASH,
  ts: SLASHES,
  tsx: SLASHES,
  typescript: SLASHES,
  yaml: HASH,
  yml: HASH,
}

/** Comments the selected lines, or uncomments them when they all are. */
function getToggleCommentEdit(
  text: string,
  selection: CodeSelection,
  language: string | null
): CodeEdit | null {
  const syntax =
    COMMENTS[resolveLanguage(language) ?? ""] ?? COMMENTS[language ?? ""]
  if (!syntax) return null
  const { from, to } = getLineRange(text, selection)
  const block = text.slice(from, to)

  if (syntax.close) {
    const { open, close } = syntax
    const indent = getLeadingSpace(block)
    const body = block.slice(indent.length)
    if (body.trim() === "") return null
    const isOn = body.startsWith(open) && body.trimEnd().endsWith(close)
    const result = isOn
      ? body.trimEnd().slice(open.length, -close.length).trim()
      : `${open} ${body} ${close}`
    const start = from + indent.length
    const caret = start + result.length
    const isCollapsed = selection.start === selection.end
    return {
      start,
      end: to,
      text: result,
      selection: { start: isCollapsed ? caret : start, end: caret },
    }
  }

  const written = block.split("\n").filter((line) => line.trim() !== "")
  if (written.length === 0) return null
  const { open } = syntax
  const isOn = written.every((line) => line.trimStart().startsWith(open))
  const column = Math.min(
    ...written.map((line) => getLeadingSpace(line).length)
  )
  return getLinesEdit(text, selection, (line) => {
    if (line.trim() === "") return { at: 0, remove: 0, insert: "" }
    if (!isOn) return { at: column, remove: 0, insert: `${open} ` }
    const at = getLeadingSpace(line).length
    const hasSpace = line[at + open.length] === " "
    return { at, remove: open.length + (hasSpace ? 1 : 0), insert: "" }
  })
}

// MARK: Measuring

function getCodeCaret(text: string, selection: CodeSelection): CodeCaret {
  const before = text.slice(0, selection.end)
  return {
    line: before.split("\n").length,
    column: before.length - before.lastIndexOf("\n"),
    selected: selection.end - selection.start,
  }
}

/** East Asian and emoji characters take two columns in a monospace font. */
function isWide(code: number) {
  return (
    code >= 0x1100 &&
    (code <= 0x115f ||
      (code >= 0x2e80 && code <= 0xa4cf) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe30 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      code >= 0x1f300)
  )
}

/** A line's width in columns. */
function getCodeColumns(line: string, tabSize: number) {
  let columns = 0
  for (const character of line) {
    if (character === "\t") columns += tabSize - (columns % tabSize)
    else columns += isWide(character.codePointAt(0) ?? 0) ? 2 : 1
  }
  return columns
}

// MARK: Finding

/** More than anyone steps through, and what keeps a one-letter query quick. */
const MATCH_LIMIT = 2000

function findCodeMatches(
  text: string,
  query: string,
  { matchCase = false }: { matchCase?: boolean } = {}
): CodeSelection[] {
  if (query === "") return []
  // A pattern, not lowercase copies, whose length can differ from the text's.
  const pattern = new RegExp(
    query.replace(/[$()*+.?[\\\]^{|}]/g, "\\$&"),
    matchCase ? "gu" : "giu"
  )
  const matches: CodeSelection[] = []
  for (const match of text.matchAll(pattern)) {
    matches.push({ start: match.index, end: match.index + match[0].length })
    if (matches.length === MATCH_LIMIT) break
  }
  return matches
}

/** The match after an offset (or before it, with -1), going round the ends. */
function getNextMatch(
  matches: readonly CodeSelection[],
  offset: number,
  step: 1 | -1
): number | null {
  if (matches.length === 0) return null
  if (step === 1) {
    const next = matches.findIndex((match) => match.start >= offset)
    return next === -1 ? 0 : next
  }
  const previous = matches.findLastIndex((match) => match.end <= offset)
  return previous === -1 ? matches.length - 1 : previous
}

// MARK: Comparing

/** Lines compared pair by pair before settling for "all of it changed". */
const COMPARE_LIMIT = 400_000

/** The ends two lists share. */
function getSharedEnds(before: readonly string[], after: readonly string[]) {
  const limit = Math.min(before.length, after.length)
  let start = 0
  while (start < limit && before[start] === after[start]) start += 1
  let end = 0
  while (
    end < limit - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end += 1
  }
  return { start, end }
}

/** Which lines, from 0, differ from the original. */
function getCodeLineChanges(
  original: string,
  text: string
): Map<number, CodeLineChange> {
  const changes = new Map<number, CodeLineChange>()
  if (original === text) return changes
  const before = original.split("\n")
  const after = text.split("\n")
  const { start, end } = getSharedEnds(before, after)
  const left = before.slice(start, before.length - end)
  const right = after.slice(start, after.length - end)

  /** A run of replaced lines: `removed` of them became `added`. */
  const mark = (line: number, removed: number, added: number) => {
    for (let index = 0; index < added; index += 1) {
      changes.set(line + index, index < removed ? "changed" : "added")
    }
    const at = Math.min(line, after.length - 1)
    if (added === 0 && removed > 0 && !changes.has(at)) {
      changes.set(at, "removed")
    }
  }

  if (left.length * right.length > COMPARE_LIMIT) {
    mark(start, left.length, right.length)
    return changes
  }
  // The longest common run of lines, from the end, then read forwards.
  const width = right.length + 1
  const lengths = new Uint32Array((left.length + 1) * width)
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      lengths[i * width + j] =
        left[i] === right[j]
          ? (lengths[(i + 1) * width + j + 1] ?? 0) + 1
          : Math.max(
              lengths[(i + 1) * width + j] ?? 0,
              lengths[i * width + j + 1] ?? 0
            )
    }
  }
  let i = 0
  let j = 0
  let removed = 0
  let added = 0
  const flush = () => {
    mark(start + j - added, removed, added)
    removed = 0
    added = 0
  }
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      flush()
      i += 1
      j += 1
      continue
    }
    const down = i < left.length ? (lengths[(i + 1) * width + j] ?? 0) : -1
    const across = j < right.length ? (lengths[i * width + j + 1] ?? 0) : -1
    if (down >= across) {
      i += 1
      removed += 1
    } else {
      j += 1
      added += 1
    }
  }
  flush()
  return changes
}

// MARK: Colours while typing

/** A file's lines in colour, one per line of text, also a last blank one. */
function highlightCodeLines(
  text: string,
  language: string | null
): SyntaxLine[] {
  const count = text.split("\n").length
  const lines =
    count > CODE_HIGHLIGHT_LIMIT
      ? highlightCode(text, null)
      : highlightCode(text, language)
  while (lines.length < count) lines.push({ tokens: [], diff: null })
  return lines
}

/**
 * The new text in the old colours until its own are ready: untouched lines
 * keep their tokens, changed ones are coloured on their own.
 */
function reuseCodeTokens(
  previousText: string,
  previousLines: readonly SyntaxLine[],
  text: string,
  language: string | null
): readonly SyntaxLine[] {
  if (previousText === text) return previousLines
  const before = previousText.split("\n")
  const after = text.split("\n")
  const { start, end } = getSharedEnds(before, after)
  const changed = after.slice(start, after.length - end)
  return [
    ...previousLines.slice(0, start),
    // A paste shows plain for a moment rather than being coloured twice.
    ...highlightCodeLines(
      changed.join("\n"),
      changed.length > 50 ? null : language
    ).slice(0, changed.length),
    ...previousLines.slice(before.length - end, before.length),
  ]
}

export {
  applyCodeEdit,
  CODE_HIGHLIGHT_LIMIT,
  findCodeMatches,
  getCodeCaret,
  getCodeColumns,
  getCodeLineChanges,
  getIndentEdit,
  getIndentUnit,
  getLineEnding,
  getNewlineEdit,
  getNextMatch,
  getToggleCommentEdit,
  highlightCodeLines,
  reuseCodeTokens,
  toEditedText,
  toFileText,
}
export type {
  CodeCaret,
  CodeEdit,
  CodeLineChange,
  CodeLineEnding,
  CodeSelection,
}
