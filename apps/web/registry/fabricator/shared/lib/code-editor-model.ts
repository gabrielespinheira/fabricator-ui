// The Code Editor's rules as pure functions over text: a file's line endings
// and indent, the smallest edits between two texts, which lines differ from
// the saved file, merge conflicts, what each setting means and where the
// minimap sits. No engine, DOM or React, so the server, the web and the React
// Native page share them.

import type { CodeLanguage } from "./code-editor-types"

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

/** The text as it is edited, whose lines only ever end in `\n`. */
function toEditedText(text: string) {
  return text.includes("\r") ? text.replace(/\r\n?/g, "\n") : text
}

/** Edited text as its file has it. */
function toFileText(text: string, ending: CodeLineEnding) {
  return ending === "\n" ? text : text.replaceAll("\n", ending)
}

/** A text's lines, without a list of them. */
function countLines(text: string) {
  let count = 1
  for (
    let at = text.indexOf("\n");
    at !== -1;
    at = text.indexOf("\n", at + 1)
  ) {
    count += 1
  }
  return count
}

// MARK: Indenting

/** What one step in is in a file, or null when nothing in it is indented. */
function findIndentUnit(text: string): string | null {
  let smallest = Number.POSITIVE_INFINITY
  // The first lines decide; a long file is indented the same way throughout.
  for (const line of text.split("\n", 200)) {
    if (line.startsWith("\t")) return "\t"
    const { length } = getLeadingSpace(line)
    if (length > 1 && length < line.length)
      smallest = Math.min(smallest, length)
  }
  return Number.isFinite(smallest) ? " ".repeat(smallest) : null
}

// MARK: Measuring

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

// MARK: Positions

/** From 1, as people count. A column counts characters; a tab is one. */
type CodePosition = { line: number; column?: number }

type CodeCaret = {
  /** From 1. */
  line: number
  /** From 1, in characters. */
  column: number
  /** Selected characters. */
  selected: number
  /** Carets on the page, 1 unless there are several. */
  count: number
}

/** The first and last of `line`, `[first, last]` or a range's lines. */
function getMarkedLines(lines: number | readonly [number, number]) {
  const [first, last] = typeof lines === "number" ? [lines, lines] : lines
  return first <= last ? { first, last } : { first: last, last: first }
}

/** What "12", "12:4" or ":12" typed in Go to line means, inside the file. */
function parseLineQuery(query: string, count: number): CodePosition | null {
  const match = /^\s*:?(-?\d+)(?:[:,](\d+))?\s*$/.exec(query)
  if (!match) return null
  const asked = Number(match[1])
  // As in VS Code, -1 is the last line.
  const line = asked < 0 ? count + asked + 1 : asked
  return {
    line: Math.min(count, Math.max(1, line)),
    column: match[2] ? Math.max(1, Number(match[2])) : undefined,
  }
}

// MARK: Comparing

/** Lines compared pair by pair before looking for lines both sides have once. */
const COMPARE_LIMIT = 40_000

/** A run of lines that differs: `[beforeFrom, beforeTo)` became `[afterFrom, afterTo)`. */
type CodeHunk = {
  beforeFrom: number
  beforeTo: number
  afterFrom: number
  afterTo: number
}

/** Which lines, from 0, differ between two texts, in order. */
function getCodeHunks(
  before: readonly string[],
  after: readonly string[]
): CodeHunk[] {
  const hunks: CodeHunk[] = []
  const add = (
    beforeFrom: number,
    beforeTo: number,
    afterFrom: number,
    afterTo: number
  ) => {
    if (beforeFrom === beforeTo && afterFrom === afterTo) return
    const last = hunks.at(-1)
    if (last && last.beforeTo === beforeFrom && last.afterTo === afterFrom) {
      last.beforeTo = beforeTo
      last.afterTo = afterTo
    } else {
      hunks.push({ beforeFrom, beforeTo, afterFrom, afterTo })
    }
  }

  const compare = (
    beforeStart: number,
    beforeEnd: number,
    afterStart: number,
    afterEnd: number
  ) => {
    while (
      beforeStart < beforeEnd &&
      afterStart < afterEnd &&
      before[beforeStart] === after[afterStart]
    ) {
      beforeStart += 1
      afterStart += 1
    }
    while (
      beforeEnd > beforeStart &&
      afterEnd > afterStart &&
      before[beforeEnd - 1] === after[afterEnd - 1]
    ) {
      beforeEnd -= 1
      afterEnd -= 1
    }
    const removed = beforeEnd - beforeStart
    const added = afterEnd - afterStart
    if (removed === 0 || added === 0) {
      add(beforeStart, beforeEnd, afterStart, afterEnd)
    } else if (removed * added <= COMPARE_LIMIT) {
      compareLines(beforeStart, beforeEnd, afterStart, afterEnd)
    } else {
      // Too many to compare with each other: lines that each side has once
      // split the text into smaller parts.
      const anchors = getAnchors(beforeStart, beforeEnd, afterStart, afterEnd)
      if (anchors.length === 0) {
        add(beforeStart, beforeEnd, afterStart, afterEnd)
        return
      }
      for (const [beforeLine, afterLine] of anchors) {
        // One the last part already ran past.
        if (beforeLine < beforeStart || afterLine < afterStart) continue
        compare(beforeStart, beforeLine, afterStart, afterLine)
        beforeStart = beforeLine + 1
        afterStart = afterLine + 1
      }
      compare(beforeStart, beforeEnd, afterStart, afterEnd)
    }
  }

  /** The longest common run of lines, from the end, then read forwards. */
  const compareLines = (
    beforeStart: number,
    beforeEnd: number,
    afterStart: number,
    afterEnd: number
  ) => {
    const rows = beforeEnd - beforeStart
    const width = afterEnd - afterStart + 1
    const lengths = new Uint32Array((rows + 1) * width)
    for (let i = rows - 1; i >= 0; i -= 1) {
      for (let j = width - 2; j >= 0; j -= 1) {
        lengths[i * width + j] =
          before[beforeStart + i] === after[afterStart + j]
            ? (lengths[(i + 1) * width + j + 1] ?? 0) + 1
            : Math.max(
                lengths[(i + 1) * width + j] ?? 0,
                lengths[i * width + j + 1] ?? 0
              )
      }
    }
    let i = beforeStart
    let j = afterStart
    let fromI = i
    let fromJ = j
    while (i < beforeEnd || j < afterEnd) {
      if (i < beforeEnd && j < afterEnd && before[i] === after[j]) {
        add(fromI, i, fromJ, j)
        i += 1
        j += 1
        fromI = i
        fromJ = j
        continue
      }
      const at = (row: number, column: number) =>
        lengths[(row - beforeStart) * width + column - afterStart] ?? 0
      const down = i < beforeEnd ? at(i + 1, j) : -1
      const across = j < afterEnd ? at(i, j + 1) : -1
      if (down >= across) i += 1
      else j += 1
    }
    add(fromI, i, fromJ, j)
  }

  /** Lines each side has exactly once, in the order both have them. */
  const getAnchors = (
    beforeStart: number,
    beforeEnd: number,
    afterStart: number,
    afterEnd: number
  ) => {
    const seen = new Map<string, { before: number; after: number }>()
    const count = (
      lines: readonly string[],
      start: number,
      end: number,
      side: "before" | "after"
    ) => {
      for (let index = start; index < end; index += 1) {
        const line = lines[index] ?? ""
        const places = seen.get(line) ?? { before: -1, after: -1 }
        // -1 is none, -2 is several.
        places[side] = places[side] === -1 ? index : -2
        seen.set(line, places)
      }
    }
    count(before, beforeStart, beforeEnd, "before")
    count(after, afterStart, afterEnd, "after")
    const pairs = [...seen.values()]
      .filter((places) => places.before >= 0 && places.after >= 0)
      .sort((a, b) => a.before - b.before)
    // The longest run that also ascends on the other side.
    const tails: number[] = []
    const previous = new Array<number>(pairs.length).fill(-1)
    pairs.forEach((pair, index) => {
      let low = 0
      let high = tails.length
      while (low < high) {
        const middle = (low + high) >> 1
        const tail = pairs[tails[middle] ?? 0]
        if (tail && tail.after < pair.after) low = middle + 1
        else high = middle
      }
      previous[index] = tails[low - 1] ?? -1
      tails[low] = index
    })
    const anchors: [number, number][] = []
    for (let at = tails.at(-1) ?? -1; at !== -1; at = previous[at] ?? -1) {
      const pair = pairs[at]
      if (pair) anchors.push([pair.before, pair.after])
    }
    return anchors.reverse()
  }

  compare(0, before.length, 0, after.length)
  return hunks
}

/** `removed` marks the line the missing ones came before, or the last one. */
type CodeLineChange = "added" | "changed" | "removed"

/** Which lines, from 0, differ from the original. */
function getCodeLineChanges(
  original: string | readonly string[],
  text: string | readonly string[]
): Map<number, CodeLineChange> {
  const changes = new Map<number, CodeLineChange>()
  if (original === text) return changes
  const before = typeof original === "string" ? original.split("\n") : original
  const after = typeof text === "string" ? text.split("\n") : text
  for (const hunk of getCodeHunks(before, after)) {
    const removed = hunk.beforeTo - hunk.beforeFrom
    const added = hunk.afterTo - hunk.afterFrom
    for (let index = 0; index < added; index += 1) {
      changes.set(hunk.afterFrom + index, index < removed ? "changed" : "added")
    }
    const at = Math.min(hunk.afterFrom, after.length - 1)
    if (added === 0 && !changes.has(at)) changes.set(at, "removed")
  }
  return changes
}

/** A replacement, at offsets into the text before any of them. */
type CodeTextEdit = { from: number; to?: number; insert?: string }

/** What is left of a replacement once the ends both texts share are off. */
function trimEdit(from: number, before: string, after: string): CodeTextEdit[] {
  if (before === after) return []
  const limit = Math.min(before.length, after.length)
  let start = 0
  while (start < limit && before[start] === after[start]) start += 1
  // Never between the halves of an emoji.
  if (/[\uD800-\uDBFF]/.test(before[start - 1] ?? "")) start -= 1
  let end = 0
  while (
    end < limit - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end += 1
  }
  if (/[\uDC00-\uDFFF]/.test(before[before.length - end] ?? "")) end -= 1
  return [
    {
      from: from + start,
      to: from + before.length - end,
      insert: after.slice(start, after.length - end),
    },
  ]
}

/**
 * The smallest edits that turn one text into the other, so formatting a file
 * or an agent's rewrite moves no caret that it didn't have to.
 */
function getTextEdits(before: string, after: string): CodeTextEdit[] {
  if (before === after) return []
  const left = before.split("\n")
  const right = after.split("\n")
  const edits: CodeTextEdit[] = []
  let line = 0
  let offset = 0
  for (const hunk of getCodeHunks(left, right)) {
    for (; line < hunk.beforeFrom; line += 1) {
      offset += (left[line]?.length ?? 0) + 1
    }
    const removed = left.slice(hunk.beforeFrom, hunk.beforeTo)
    const added = right.slice(hunk.afterFrom, hunk.afterTo)
    if (removed.length === added.length) {
      // Line by line: a new indent touches only the space before the words.
      let at = offset
      removed.forEach((text, index) => {
        edits.push(...trimEdit(at, text, added[index] ?? ""))
        at += text.length + 1
      })
    } else {
      // Whole lines, with the break that comes and goes with them.
      const isAtEnd = hunk.beforeTo === left.length
      const lead = isAtEnd && hunk.beforeFrom > 0 ? "\n" : ""
      const tail = isAtEnd ? "" : "\n"
      const join = (lines: readonly string[]) =>
        lines.length === 0 ? "" : lead + lines.join("\n") + tail
      edits.push(...trimEdit(offset - lead.length, join(removed), join(added)))
    }
  }
  return edits
}

/** Columns of space a line starts with, or null when it has nothing else. */
function getIndentColumns(text: string, tabSize: number) {
  let columns = 0
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (character === " ") columns += 1
    else if (character === "\t") columns += tabSize - (columns % tabSize)
    else return columns
  }
  return null
}

/** Past this a wrapped line would be too narrow to read. */
const HANG_LIMIT = 40

/** How far in a line's wrapped rows start: as far as the line does. */
const getHang = (text: string, tabSize: number) =>
  Math.min(HANG_LIMIT, getIndentColumns(text, tabSize) ?? 0)

// MARK: Conflicts

/** One side of a merge conflict: its lines, from 1, without the markers. */
type CodeConflictSide = {
  label: string
  from: number
  to: number
  text: string
}

type CodeConflict = {
  /** The first marker's line and the last one's, from 1. */
  from: number
  to: number
  current: CodeConflictSide
  /** What both sides started from, when Git wrote it (`diff3`). */
  base: CodeConflictSide | null
  incoming: CodeConflictSide
}

type CodeConflictChoice = "current" | "incoming" | "both"

/** A line Git wrote between a conflict's sides. */
type CodeConflictMarker = {
  /** From 1. */
  line: number
  /** What the marker is made of: `<`, `|`, `=` or `>`. */
  sign: string
  label: string
}

const CONFLICT_MARKER = /^(?:<{7}|\|{7}|={7}|>{7})(?: (.*))?$/

/** The marker a line is, or null. Most lines are told by their first letter. */
function readConflictMarker(text: string, line: number) {
  const sign = text.charAt(0)
  if (!"<|=>".includes(sign)) return null
  const marker = CONFLICT_MARKER.exec(text)
  return marker && { line, sign, label: marker[1] ?? "" }
}

/** The conflicts between the markers of a file, in order. A broken one is left out. */
function pairConflictMarkers(
  markers: readonly CodeConflictMarker[],
  /** The text of the lines from the first to the last. */
  read: (from: number, to: number) => string
): CodeConflict[] {
  const conflicts: CodeConflict[] = []
  let sides: CodeConflictMarker[] = []
  const readSide = (from: CodeConflictMarker, end: CodeConflictMarker) => {
    const side = { from: from.line + 1, to: end.line - 1 }
    const hasLines = side.to >= side.from
    return {
      label: from.label,
      ...side,
      text: hasLines ? `${read(side.from, side.to)}\n` : "",
    }
  }
  for (const marker of markers) {
    const { sign } = marker
    const signs = sides.map((side) => side.sign).join("")
    if (sign === "<") sides = [marker]
    else if (sign === "|" && signs === "<") sides.push(marker)
    else if (sign === "=" && (signs === "<" || signs === "<|")) {
      sides.push(marker)
    } else if (sign === ">" && signs.endsWith("=")) {
      const [current, second, third = second] = sides
      sides = []
      if (!current || !second || !third) continue
      conflicts.push({
        from: current.line,
        to: marker.line,
        current: readSide(current, second),
        base: third === second ? null : readSide(second, third),
        incoming: { ...readSide(third, marker), label: marker.label },
      })
    }
  }
  return conflicts
}

/** A file's merge conflicts, in order. A broken one is left out. */
function findCodeConflicts(given: Iterable<string>): CodeConflict[] {
  const lines = [...given]
  return pairConflictMarkers(
    lines.flatMap((text, index) => readConflictMarker(text, index + 1) ?? []),
    (from, to) => lines.slice(from - 1, to).join("\n")
  )
}

/** The lines that stay when a side is taken, each ending in a line break. */
function resolveCodeConflict(
  conflict: CodeConflict,
  choice: CodeConflictChoice
) {
  if (choice === "both") return conflict.current.text + conflict.incoming.text
  return conflict[choice].text
}

// MARK: Settings

/**
 * How the code is shown and typed, each key with its VS Code meaning. What is
 * left out follows the theme, or the default named here.
 */
type CodeEditorSettings = {
  /** A font family, or a list. Default: the theme's code font. */
  fontFamily?: string
  /** In pixels. Default: the density's code size. */
  fontSize?: number
  fontWeight?: number | string
  /** `false` turns them off; a string is `font-feature-settings`. */
  fontLigatures?: boolean | string
  /** `true` follows the weight; a string is `font-variation-settings`. */
  fontVariations?: boolean | string
  /** 0 works it out from the size, under 8 multiplies it, else pixels. */
  lineHeight?: number
  /** In pixels. */
  letterSpacing?: number
  /** Columns a tab takes, and spaces for one step in. Default: 2. */
  tabSize?: number
  /** Whether Tab writes spaces. Default: true. */
  insertSpaces?: boolean
  /** Whether the file's own indent wins over the two above. Default: true. */
  detectIndentation?: boolean
  /** Columns to draw a line at. */
  rulers?: readonly number[]
  /** Default: `"line"`. */
  lineHighlight?: "none" | "gutter" | "line" | "all"
  /** Default: `"on"`. */
  lineNumbers?: "on" | "off" | "relative" | "interval"
  /** Default: `"off"`. `"bounded"` wraps at the column or the edge, whichever is first. */
  wordWrap?: "off" | "on" | "wordWrapColumn" | "bounded"
  /** Default: 80. */
  wordWrapColumn?: number
  /** `"on"` drops what gets in a screen reader's way: folding, wrapping, suggestions, the sticky lines. */
  accessibilitySupport?: "auto" | "on" | "off"
  /** Keeps the lines that open the code on screen at the top. Default: false. */
  stickyScroll?: boolean
  /** Default: true. */
  indentGuides?: boolean
  /** Colours brackets by how deep they are. Default: false. */
  bracketPairColors?: boolean
  /** Draws spaces and tabs. Default: `"selection"`. */
  whitespace?: "none" | "boundary" | "selection" | "trailing" | "all"
  /** Lets the last line scroll to the top. Default: false. */
  scrollPastEnd?: boolean
  /** Arrows that fold a block away. Default: true. */
  folding?: boolean
  /** Types the closing bracket or quote. Default: true. */
  closeBrackets?: boolean
  /** Offers words as you type. Default: true. */
  suggestions?: boolean
  /** Marks changes, matches and problems along the scrollbar. Default: true. */
  overviewMarks?: boolean
  /** The whole file in miniature beside the code. A diff has none. Default: false. */
  minimap?: boolean
}

const DEFAULT_SETTINGS = {
  tabSize: 2,
  insertSpaces: true,
  detectIndentation: true,
  rulers: [] as readonly number[],
  lineHighlight: "line",
  lineNumbers: "on",
  wordWrap: "off",
  wordWrapColumn: 80,
  accessibilitySupport: "auto",
  stickyScroll: false,
  indentGuides: true,
  bracketPairColors: false,
  whitespace: "selection",
  scrollPastEnd: false,
  folding: true,
  closeBrackets: true,
  suggestions: true,
  overviewMarks: true,
  minimap: false,
} satisfies CodeEditorSettings

type ResolvedCodeEditorSettings = CodeEditorSettings &
  Required<Pick<CodeEditorSettings, keyof typeof DEFAULT_SETTINGS>>

/** Every key with its value, and what a screen reader's mode turns off. */
function resolveCodeEditorSettings(
  settings: CodeEditorSettings = {}
): ResolvedCodeEditorSettings {
  const given = Object.fromEntries(
    Object.entries(settings).filter(([, value]) => value !== undefined)
  )
  const resolved: ResolvedCodeEditorSettings = { ...DEFAULT_SETTINGS, ...given }
  if (resolved.accessibilitySupport !== "on") return resolved
  return {
    ...resolved,
    wordWrap: "off",
    folding: false,
    stickyScroll: false,
    suggestions: false,
    whitespace: "none",
  }
}

/** The smallest line VS Code draws, and what it multiplies below it. */
const LINE_HEIGHT_FLOOR = 8
const AUTO_LINE_HEIGHT = 1.5

/** The settings that are type, as CSS. Empty when the theme decides. */
function getCodeEditorFont(
  settings: CodeEditorSettings
): Record<string, string> {
  const style: Record<string, string> = {}
  const { fontFamily, fontSize, lineHeight, letterSpacing } = settings
  if (fontFamily) {
    const list = /["',]/.test(fontFamily) ? fontFamily : `"${fontFamily}"`
    style.fontFamily = `${list}, ui-monospace, monospace`
  }
  if (fontSize) style.fontSize = `${fontSize}px`
  if (settings.fontWeight !== undefined) {
    style.fontWeight = String(settings.fontWeight)
  }
  if (typeof settings.fontLigatures === "string") {
    style.fontFeatureSettings = settings.fontLigatures
  } else if (settings.fontLigatures === false) {
    style.fontVariantLigatures = "none"
    style.fontFeatureSettings = '"liga" 0, "calt" 0'
  }
  if (typeof settings.fontVariations === "string") {
    style.fontVariationSettings = settings.fontVariations
  } else if (settings.fontVariations === false) {
    style.fontVariationSettings = "normal"
  }
  if (letterSpacing !== undefined) style.letterSpacing = `${letterSpacing}px`
  if (lineHeight !== undefined) {
    if (lineHeight >= LINE_HEIGHT_FLOOR) {
      style.lineHeight = `${lineHeight}px`
    } else {
      // A whole number of pixels, so rows never drift from their numbers.
      style.lineHeight = `max(${LINE_HEIGHT_FLOOR}px, round(${
        lineHeight === 0 ? AUTO_LINE_HEIGHT : lineHeight
      }em, 1px))`
    }
  } else if (fontSize) {
    // The theme's proportion, for a size of the app's own.
    style.lineHeight = `round(calc(var(--type-code-leading) * 1em), 1px)`
  }
  return style
}

/** What Tab writes: the file's own indent when it has one, else the settings'. */
function resolveIndent(
  text: string,
  settings: Pick<
    ResolvedCodeEditorSettings,
    "tabSize" | "insertSpaces" | "detectIndentation"
  >
) {
  const { tabSize, insertSpaces, detectIndentation } = settings
  const own = insertSpaces ? " ".repeat(tabSize) : "\t"
  return detectIndentation ? (findIndentUnit(text) ?? own) : own
}

// MARK: Languages

/** The languages an app offers, by name or alias, or all of them. */
function pickLanguages(
  languages: readonly CodeLanguage[],
  names: readonly string[] | undefined
) {
  if (!names) return languages
  return languages.filter(({ name, keywords }) =>
    names.some((given) => given === name || keywords.includes(given))
  )
}

/** How well a language answers a search, 0 the best, or null when it doesn't. */
function getLanguageRank(
  { name, label, keywords }: CodeLanguage,
  query: string
) {
  const title = label.toLowerCase()
  if (title === query || name === query) return 0
  if (keywords.some((keyword) => keyword.toLowerCase() === query)) return 0
  if (title.startsWith(query)) return 1
  if (keywords.some((keyword) => keyword.toLowerCase().startsWith(query))) {
    return 2
  }
  return title.includes(query) ? 3 : null
}

/** The languages a search means, the best first: "ts" and ".ts" are TypeScript. */
function findLanguages(
  languages: readonly CodeLanguage[],
  search: string
): readonly CodeLanguage[] {
  const query = search.trim().toLowerCase().replace(/^\./, "")
  if (query === "") return languages
  return languages
    .flatMap((language) => {
      const rank = getLanguageRank(language, query)
      return rank === null ? [] : [{ language, rank }]
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ language }) => language)
}

// MARK: Minimap

/** A line's height and a character's width in the minimap, in pixels. */
const MAP_LINE = 3
const MAP_CHARACTER = 1
const MAP_INSET = 6

type CodeScroll = {
  /** How far down the code is, its whole height and the part on screen. */
  top: number
  height: number
  visible: number
}

/** Where the minimap starts, and where the part on screen sits in it. */
function getMinimapLayout(
  scroll: CodeScroll,
  mapHeight: number,
  count: number
) {
  const total = count * MAP_LINE + MAP_INSET * 2
  const range = scroll.height - scroll.visible
  const progress = range > 0 ? Math.min(1, scroll.top / range) : 0
  const offset = Math.max(0, total - mapHeight) * progress
  // By the code's height, so wrapped and folded lines keep the two together.
  const perPixel = (count * MAP_LINE) / Math.max(1, scroll.height)
  return {
    offset,
    top: scroll.top * perPixel + MAP_INSET - offset,
    size: Math.min(mapHeight, scroll.visible * perPixel),
    perPixel,
  }
}

// MARK: First paint

/** Lines drawn before the engine is there, as on the server: a tall screen's worth. */
const PREVIEW_LINES = 80

/** A file's first lines, also a last blank one. The rest of it isn't read. */
function getPreviewLines(text: string): string[] {
  const lines: string[] = []
  let from = 0
  while (lines.length < PREVIEW_LINES) {
    const end = text.indexOf("\n", from)
    if (end === -1) return [...lines, text.slice(from)]
    lines.push(text.slice(from, end))
    from = end + 1
  }
  return lines
}

export {
  countLines,
  findCodeConflicts,
  findIndentUnit,
  findLanguages,
  getCodeColumns,
  getCodeEditorFont,
  getCodeHunks,
  getCodeLineChanges,
  getHang,
  getIndentColumns,
  getLineEnding,
  getMarkedLines,
  getMinimapLayout,
  getPreviewLines,
  getTextEdits,
  MAP_CHARACTER,
  MAP_INSET,
  MAP_LINE,
  pairConflictMarkers,
  parseLineQuery,
  pickLanguages,
  PREVIEW_LINES,
  readConflictMarker,
  resolveCodeConflict,
  resolveCodeEditorSettings,
  resolveIndent,
  toEditedText,
  toFileText,
}
export type {
  CodeCaret,
  CodeConflict,
  CodeConflictChoice,
  CodeConflictMarker,
  CodeConflictSide,
  CodeEditorSettings,
  CodeHunk,
  CodeLineChange,
  CodeLineEnding,
  CodePosition,
  CodeScroll,
  CodeTextEdit,
  ResolvedCodeEditorSettings,
}
